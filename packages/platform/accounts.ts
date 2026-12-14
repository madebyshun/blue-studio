import {createHash,randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import {createApiKey} from './auth';

// Accounts, sign-in codes, OAuth 2.1 (public clients, PKCE, rotating refresh tokens) and personal keys.
// Every secret is stored as a SHA-256 hash. Account ids never match the Studio cookie format,
// so a cookie value can't name an account.
const HOUR=3_600_000,DAY=24*HOUR;
export const SCOPES=['design','generate'] as const;
export const CREDIT_MICROS=10_000; // one credit is one US cent of reserved generation cost
export const trialCredits=()=>{const n=Number(process.env.BLUE_STUDIO_TRIAL_CREDITS??100);return Number.isInteger(n)&&n>=0&&n<=500?n:100;};

export class OAuthError extends Error{constructor(public code:string,message:string,public status=400){super(message);}}
export type Account={id:string;email:string;created:number;creditMicros:number};
export type Grant={account:Account;scopes:string[];client:string};
export type Client={id:string;name:string;redirects:string[]};

const hash=(s:string)=>createHash('sha256').update(s,'utf8').digest('hex');
const secret=(prefix:string)=>prefix+randomBytes(32).toString('base64url');
const same=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};

const LOOPBACK=/^(localhost|127\.0\.0\.1|\[::1\])$/;
// Desktop clients that register a private URL scheme instead of a loopback port.
const APP_SCHEMES=new Set(['cursor:','vscode:','vscode-insiders:','windsurf:']);
/** True when a client_id is the https address of a metadata document: a path, no fragment, no login, no dot segments. */
export function isMetadataClient(id:string){
  if(typeof id!=='string'||id.length>300||!id.startsWith('https://')||/[\s#]|\/\.{1,2}(\/|$)/.test(id))return false;
  try{const u=new URL(id);return u.href===id&&u.pathname.length>1&&!u.username&&!u.password;}catch{return false;}
}
export function checkRedirect(raw:string){
  let u:URL;try{u=new URL(raw);}catch{return null;}
  if(raw.length>500||u.hash||u.username||u.password)return null;
  if(u.protocol==='https:'||APP_SCHEMES.has(u.protocol)||u.protocol==='http:'&&LOOPBACK.test(u.hostname))return u;
  return null;
}
/** Exact match, except that a loopback redirect may use any port (RFC 8252 section 7.3). */
export function redirectMatches(registered:string[],asked:string){
  if(registered.includes(asked))return !!checkRedirect(asked);
  const u=checkRedirect(asked);
  if(!u||u.protocol!=='http:')return false;
  return registered.some(r=>{const k=checkRedirect(r);return !!k&&k.protocol==='http:'&&k.hostname===u.hostname&&k.pathname===u.pathname&&k.search===u.search;});
}

export class Accounts{
  constructor(private db:DatabaseSync,private clock:()=>number=Date.now){
    db.exec(`CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,created INTEGER NOT NULL,credit INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS account_history(email_hash TEXT PRIMARY KEY,credit INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS login_codes(id TEXT PRIMARY KEY,email TEXT NOT NULL,code TEXT NOT NULL,expires INTEGER NOT NULL,tries INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,account TEXT NOT NULL,expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS oauth_clients(id TEXT PRIMARY KEY,name TEXT NOT NULL,redirects TEXT NOT NULL,created INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS oauth_codes(hash TEXT PRIMARY KEY,client TEXT NOT NULL,account TEXT NOT NULL,redirect TEXT NOT NULL,challenge TEXT NOT NULL,resource TEXT NOT NULL,scope TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS oauth_tokens(hash TEXT PRIMARY KEY,kind TEXT NOT NULL,family TEXT NOT NULL,client TEXT NOT NULL,account TEXT NOT NULL,resource TEXT NOT NULL,scope TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS token_family ON oauth_tokens(family);
      CREATE TABLE IF NOT EXISTS api_keys(hash TEXT PRIMARY KEY,account TEXT NOT NULL,preview TEXT NOT NULL,name TEXT NOT NULL,created INTEGER NOT NULL);`);
  }
  private tx<T>(work:()=>T):T{
    this.db.exec('BEGIN IMMEDIATE');
    try{const v=work();this.db.exec('COMMIT');return v;}catch(e){this.db.exec('ROLLBACK');throw e;}
  }
  private count(sql:string,...args:(string|number)[]){return Number((this.db.prepare(sql).get(...args) as {n:number}).n);}

  // Sign-in
  startLogin(rawEmail:string){
    const email=rawEmail.trim().toLowerCase(),now=this.clock();
    if(email.length>200||!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(email))throw new OAuthError('invalid_email','Enter a full email address.');
    this.db.prepare('DELETE FROM login_codes WHERE created<?').run(now-HOUR);
    if(this.count('SELECT COUNT(*) n FROM login_codes WHERE email=?',email)>=5||this.count('SELECT COUNT(*) n FROM login_codes')>=300)throw new OAuthError('slow_down','Too many codes requested. Try again in an hour.',429);
    const id=secret('lc_'),code=String(randomInt(1_000_000)).padStart(6,'0');
    this.db.prepare('INSERT INTO login_codes(id,email,code,expires,created) VALUES(?,?,?,?,?)').run(id,email,hash(id+code),now+10*60_000,now);
    return {id,code,email};
  }
  finishLogin(id:string,code:string){
    const row=this.db.prepare('SELECT * FROM login_codes WHERE id=?').get(id) as {email:string;code:string;expires:number;tries:number}|undefined;
    const expired=new OAuthError('expired_code','That code has expired. Request a new one.');
    if(!row||row.expires<this.clock()||row.tries>=5)throw expired;
    if(!same(row.code,hash(id+code.replace(/\s/g,'')))){
      this.db.prepare('UPDATE login_codes SET tries=tries+1 WHERE id=?').run(id);
      throw new OAuthError('wrong_code',row.tries>=4?'That code has expired. Request a new one.':'That code doesn’t match. Check the email and try again.');
    }
    return this.tx(()=>{
      if(!this.db.prepare('DELETE FROM login_codes WHERE id=?').run(id).changes)throw expired;
      let account=this.byEmail(row.email);
      if(!account){
        // A deleted account leaves only a hash of its email, so the trial can't be claimed twice.
        const past=this.db.prepare('SELECT credit FROM account_history WHERE email_hash=?').get(hash(row.email)) as {credit:number}|undefined;
        account={id:'acct_'+randomBytes(16).toString('hex'),email:row.email,created:this.clock(),creditMicros:past?past.credit:trialCredits()*CREDIT_MICROS};
        this.db.prepare('INSERT INTO accounts VALUES(?,?,?,?)').run(account.id,account.email,account.created,account.creditMicros);
      }
      const session=secret('ss_');
      this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(session),account.id,this.clock()+30*DAY);
      return {session,account};
    });
  }
  private row(r:unknown):Account|undefined{const a=r as {id:string;email:string;created:number;credit:number}|undefined;return a&&{id:a.id,email:a.email,created:a.created,creditMicros:a.credit};}
  private byEmail(email:string){return this.row(this.db.prepare('SELECT * FROM accounts WHERE email=?').get(email));}
  account(id:string){return this.row(this.db.prepare('SELECT * FROM accounts WHERE id=?').get(id));}
  session(token:string|undefined){
    if(!token)return;
    const r=this.db.prepare('SELECT account FROM sessions WHERE hash=? AND expires>?').get(hash(token),this.clock()) as {account:string}|undefined;
    return r&&this.account(r.account);
  }
  endSession(token:string){this.db.prepare('DELETE FROM sessions WHERE hash=?').run(hash(token));}

  // OAuth clients
  register(input:unknown):Client{
    const b=(input&&typeof input==='object'?input:{}) as Record<string,unknown>,now=this.clock();
    const redirects=Array.isArray(b.redirect_uris)?b.redirect_uris:[];
    if(!redirects.length||redirects.length>8||!redirects.every(r=>typeof r==='string'&&checkRedirect(r)))throw new OAuthError('invalid_redirect_uri','Use https or a loopback redirect address.');
    if(b.token_endpoint_auth_method!==undefined&&b.token_endpoint_auth_method!=='none')throw new OAuthError('invalid_client_metadata','Only public clients are supported. Use token_endpoint_auth_method "none".');
    this.db.prepare('DELETE FROM oauth_clients WHERE used=0 AND created<?').run(now-7*DAY);
    if(this.count('SELECT COUNT(*) n FROM oauth_clients WHERE created>?',now-HOUR)>=500)throw new OAuthError('slow_down','Too many registrations. Try again later.',429);
    const name=(typeof b.client_name==='string'?b.client_name:'').replace(/[\p{C}]/gu,'').trim().slice(0,60)||'Unnamed app';
    const client={id:'bsc_'+randomBytes(16).toString('hex'),name,redirects:redirects as string[]};
    this.db.prepare('INSERT INTO oauth_clients(id,name,redirects,created) VALUES(?,?,?,?)').run(client.id,name,JSON.stringify(redirects),now);
    return client;
  }
  /**
   * An app that names itself by the https address of its own metadata document needs no registration.
   * The caller fetches the document; this checks it and keeps a copy so the rest of sign-in works as for a registered app.
   */
  adopt(id:string,doc:unknown):Client{
    const b=(doc&&typeof doc==='object'&&!Array.isArray(doc)?doc:{}) as Record<string,unknown>,now=this.clock();
    if(!isMetadataClient(id)||b.client_id!==id)throw new OAuthError('invalid_client','The app’s document does not name this address as its client_id.');
    const redirects=Array.isArray(b.redirect_uris)?b.redirect_uris:[];
    if(!redirects.length||redirects.length>16||!redirects.every(r=>typeof r==='string'&&r.length<=400&&checkRedirect(r)))throw new OAuthError('invalid_redirect_uri','Use https or a loopback redirect address.');
    if(b.token_endpoint_auth_method!==undefined&&b.token_endpoint_auth_method!=='none'||'client_secret' in b)throw new OAuthError('invalid_client_metadata','Only public clients are supported. Use token_endpoint_auth_method "none".');
    if(!this.metadataClient(id)&&this.count("SELECT COUNT(*) n FROM oauth_clients WHERE id LIKE 'https://%' AND created>?",now-HOUR)>=200)throw new OAuthError('slow_down','Too many new apps. Try again later.',429);
    const name=(typeof b.client_name==='string'?b.client_name:'').replace(/[\p{C}]/gu,'').trim().slice(0,60)||new URL(id).hostname;
    this.db.prepare('INSERT INTO oauth_clients(id,name,redirects,created) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,redirects=excluded.redirects,created=excluded.created').run(id,name,JSON.stringify(redirects),now);
    return {id,name,redirects:redirects as string[]};
  }
  /** The kept copy of such an app, and whether it was read within the last hour. */
  metadataClient(id:string):{client:Client;fresh:boolean}|undefined{
    const r=this.db.prepare('SELECT * FROM oauth_clients WHERE id=?').get(id) as {id:string;name:string;redirects:string;created:number}|undefined;
    return r&&isMetadataClient(id)?{client:{id:r.id,name:r.name,redirects:JSON.parse(r.redirects)},fresh:r.created>this.clock()-HOUR}:undefined;
  }
  client(id:string):Client|undefined{
    const r=this.db.prepare('SELECT * FROM oauth_clients WHERE id=?').get(id) as {id:string;name:string;redirects:string}|undefined;
    return r&&{id:r.id,name:r.name,redirects:JSON.parse(r.redirects)};
  }

  // Authorization codes and tokens
  authorize(account:string,q:{client:string;redirect:string;challenge:string;resource:string;scopes:string[]}){
    const client=this.client(q.client);
    if(!client||!redirectMatches(client.redirects,q.redirect)||!/^[\w-]{43}$/.test(q.challenge)||!this.account(account))throw new OAuthError('invalid_request','This request can’t be approved.');
    const code=secret('ac_');
    this.db.prepare('DELETE FROM oauth_codes WHERE expires<?').run(this.clock()-DAY);
    this.db.prepare('INSERT INTO oauth_codes(hash,client,account,redirect,challenge,resource,scope,expires) VALUES(?,?,?,?,?,?,?,?)').run(hash(code),q.client,account,q.redirect,q.challenge,q.resource,q.scopes.filter(s=>(SCOPES as readonly string[]).includes(s)).join(' '),this.clock()+60_000);
    this.db.prepare('UPDATE oauth_clients SET used=1 WHERE id=?').run(q.client);
    return code;
  }
  private issue(t:{family:string;client:string;account:string;resource:string;scope:string}){
    const now=this.clock(),access=secret('bsa_'),refresh=secret('bsr_');
    const add=this.db.prepare('INSERT INTO oauth_tokens(hash,kind,family,client,account,resource,scope,expires,created) VALUES(?,?,?,?,?,?,?,?,?)');
    add.run(hash(access),'access',t.family,t.client,t.account,t.resource,t.scope,now+HOUR,now);
    add.run(hash(refresh),'refresh',t.family,t.client,t.account,t.resource,t.scope,now+60*DAY,now);
    this.db.prepare('DELETE FROM oauth_tokens WHERE expires<?').run(now-DAY);
    return {access_token:access,token_type:'Bearer',expires_in:HOUR/1000,refresh_token:refresh,scope:t.scope};
  }
  private revokeFamily(family:string){this.db.prepare('DELETE FROM oauth_tokens WHERE family=?').run(family);}
  exchange(q:{code:string;client:string;redirect:string;verifier:string;resource?:string}){
    const bad=new OAuthError('invalid_grant','The authorization code is invalid or expired.'),h=hash(q.code);
    const result=this.tx(()=>{
      const c=this.db.prepare('SELECT * FROM oauth_codes WHERE hash=?').get(h) as {client:string;account:string;redirect:string;challenge:string;resource:string;scope:string;expires:number;used:number}|undefined;
      if(!c||c.client!==q.client)return null;
      // A replayed code ends every token that came from it.
      if(c.used){this.revokeFamily(h);return null;}
      if(c.expires<this.clock()||c.redirect!==q.redirect||q.resource&&q.resource!==c.resource)return null;
      if(!/^[\w.~-]{43,128}$/.test(q.verifier)||!same(createHash('sha256').update(q.verifier).digest('base64url'),c.challenge))return null;
      this.db.prepare('UPDATE oauth_codes SET used=1 WHERE hash=?').run(h);
      return this.issue({family:h,client:c.client,account:c.account,resource:c.resource,scope:c.scope});
    });
    if(!result)throw bad;
    return result;
  }
  refresh(token:string,client:string){
    const h=hash(token),result=this.tx(()=>{
      const t=this.db.prepare("SELECT * FROM oauth_tokens WHERE hash=? AND kind='refresh'").get(h) as {family:string;client:string;account:string;resource:string;scope:string;expires:number;used:number}|undefined;
      if(!t||t.client!==client)return null;
      if(t.used){this.revokeFamily(t.family);return null;}
      if(t.expires<this.clock())return null;
      this.db.prepare('UPDATE oauth_tokens SET used=1 WHERE hash=?').run(h);
      this.db.prepare("DELETE FROM oauth_tokens WHERE family=? AND kind='access'").run(t.family);
      return this.issue(t);
    });
    if(!result)throw new OAuthError('invalid_grant','The refresh token is invalid or expired.');
    return result;
  }
  revoke(token:string){const t=this.db.prepare('SELECT family FROM oauth_tokens WHERE hash=?').get(hash(token)) as {family:string}|undefined;if(t)this.revokeFamily(t.family);}
  verify(token:string,resource:string):Grant|undefined{
    const h=hash(token);
    if(token.startsWith('bsk_')){
      const k=this.db.prepare('SELECT account,name FROM api_keys WHERE hash=?').get(h) as {account:string;name:string}|undefined,account=k&&this.account(k.account);
      return account&&{account,scopes:[...SCOPES],client:k!.name};
    }
    const t=this.db.prepare("SELECT client,account,scope,resource FROM oauth_tokens WHERE hash=? AND kind='access' AND expires>?").get(h,this.clock()) as {client:string;account:string;scope:string;resource:string}|undefined;
    if(!t||t.resource!==resource)return;
    const account=this.account(t.account);
    return account&&{account,scopes:t.scope.split(' ').filter(Boolean),client:t.client};
  }

  // Connections and keys shown on the account page
  connections(account:string){
    return (this.db.prepare("SELECT t.family,MAX(c.name) name,MAX(t.created) last,MAX(t.scope) scope FROM oauth_tokens t JOIN oauth_clients c ON c.id=t.client WHERE t.account=? AND t.kind='refresh' AND t.expires>? GROUP BY t.family ORDER BY last DESC").all(account,this.clock()) as {family:string;name:string;last:number;scope:string}[]).map(r=>({id:r.family,name:r.name,last:r.last,scopes:r.scope.split(' ')}));
  }
  disconnect(account:string,family:string){this.db.prepare('DELETE FROM oauth_tokens WHERE account=? AND family=?').run(account,family);}
  addKey(account:string,rawName:string){
    if(this.count('SELECT COUNT(*) n FROM api_keys WHERE account=?',account)>=10)throw new OAuthError('too_many_keys','You can keep ten keys. Remove one first.');
    const name=rawName.replace(/\p{C}/gu,'').trim().slice(0,40)||'Personal key',{token,hash:h,preview}=createApiKey();
    this.db.prepare('INSERT INTO api_keys VALUES(?,?,?,?,?)').run(h,account,preview,name,this.clock());
    return {token,preview,name};
  }
  keys(account:string){return (this.db.prepare('SELECT hash id,preview,name,created FROM api_keys WHERE account=? ORDER BY created DESC').all(account) as {id:string;preview:string;name:string;created:number}[]).map(k=>({...k}));}
  removeKey(account:string,id:string){this.db.prepare('DELETE FROM api_keys WHERE account=? AND hash=?').run(account,id);}

  /** Removes the person. Their projects and files must be deleted first. */
  forget(account:Account,remainingMicros:number){
    this.tx(()=>{
      this.db.prepare('INSERT INTO account_history VALUES(?,?) ON CONFLICT(email_hash) DO UPDATE SET credit=excluded.credit').run(hash(account.email),Math.max(0,remainingMicros));
      for(const table of ['sessions','oauth_codes','oauth_tokens','api_keys'])this.db.prepare(`DELETE FROM ${table} WHERE account=?`).run(account.id);
      this.db.prepare('DELETE FROM login_codes WHERE email=?').run(account.email);
      this.db.prepare('DELETE FROM accounts WHERE id=?').run(account.id);
    });
  }
}
