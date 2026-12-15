import {createHash,randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import type {Db} from '../storage/sql';
import {createApiKey} from './auth';

// Accounts, sign-in codes, OAuth 2.1 (public clients, PKCE, rotating refresh tokens) and personal keys.
// Every secret is stored as a SHA-256 hash. Account ids never match the Studio cookie format,
// so a cookie value can't name an account.
const HOUR=3_600_000,DAY=24*HOUR;
export const SCOPES=['design','generate'] as const;
export const CREDIT_MICROS=10_000; // one credit is one US cent of reserved generation cost
export const trialCredits=()=>{const n=Number(process.env.BLUE_STUDIO_TRIAL_CREDITS??100);return Number.isInteger(n)&&n>=0&&n<=500?n:100;};
/** Register-first mode: a new account starts with no credits and waits on a list until the operator grants them. */
export const earlyAccess=(env:Record<string,string|undefined>=process.env)=>/^(1|on|true|yes)$/i.test(env.BLUE_STUDIO_EARLY_ACCESS??'');

export class OAuthError extends Error{constructor(public code:string,message:string,public status=400){super(message);}}
/** listed: joined while Blew was register-first. waiting: and has not been granted credits yet. */
export type Account={id:string;email:string;created:number;creditMicros:number;waiting?:boolean;listed?:boolean};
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
  // The tables are in packages/storage/schema.ts. Every method reads or writes Postgres, so every method is async.
  constructor(private db:Db,private clock:()=>number=Date.now){}
  private tx<T>(work:()=>Promise<T>){return this.db.tx(work);}
  private async count(sql:string,...args:(string|number)[]){return Number((await this.db.get(sql,...args) as {n:number}).n);}

  private address(raw:string){
    const email=raw.trim().toLowerCase();
    if(email.length>200||!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(email))throw new OAuthError('invalid_email','Enter a full email address.');
    return email;
  }
  /** Makes the account for an email that has none. Call it inside a transaction. */
  private async open(email:string):Promise<Account>{
    // A deleted account leaves only a hash of its email, so the trial can't be claimed twice.
    const past=await this.db.get('SELECT credit FROM account_history WHERE email_hash=?',hash(email)) as {credit:number}|undefined;
    // While Blew is register-first, a new person gets no credits yet and joins the list in the order they arrived.
    const waiting=!past&&earlyAccess();
    const account={id:'acct_'+randomBytes(16).toString('hex'),email,created:this.clock(),creditMicros:past?past.credit:waiting?0:trialCredits()*CREDIT_MICROS,waiting,listed:waiting};
    await this.db.run('INSERT INTO accounts VALUES(?,?,?,?)',account.id,account.email,account.created,account.creditMicros);
    if(waiting)await this.db.run('INSERT INTO waitlist(account,joined) VALUES(?,?)',account.id,account.created);
    return account;
  }
  /**
   * Puts an email on the list with no code, so the list works before this server can send mail.
   * It signs nobody in: using the account still takes a code sent to that address. Callers must give the same answer
   * whether or not the email was known, so the form cannot be used to look people up.
   */
  async joinList(rawEmail:string):Promise<{fresh:boolean}>{
    const email=this.address(rawEmail);
    if(!earlyAccess())throw new OAuthError('list_closed','There is no list any more. Sign in to start.',409);
    return this.tx(async()=>{
      if(await this.byEmail(email))return {fresh:false};
      if(await this.count('SELECT COUNT(*) n FROM waitlist WHERE joined>?',this.clock()-HOUR)>=300)throw new OAuthError('slow_down','Many people are joining right now. Try again in an hour.',429);
      await this.open(email);
      return {fresh:true};
    });
  }

  // Sign-in
  async startLogin(rawEmail:string){
    const email=this.address(rawEmail),now=this.clock();
    await this.db.run('DELETE FROM login_codes WHERE created<?',now-HOUR);
    if(await this.count('SELECT COUNT(*) n FROM login_codes WHERE email=?',email)>=5||await this.count('SELECT COUNT(*) n FROM login_codes')>=300)throw new OAuthError('slow_down','Too many codes requested. Try again in an hour.',429);
    const id=secret('lc_'),code=String(randomInt(1_000_000)).padStart(6,'0');
    await this.db.run('INSERT INTO login_codes(id,email,code,expires,created) VALUES(?,?,?,?,?)',id,email,hash(id+code),now+10*60_000,now);
    return {id,code,email};
  }
  async finishLogin(id:string,code:string){
    const row=await this.db.get('SELECT * FROM login_codes WHERE id=?',id) as {email:string;code:string;expires:number;tries:number}|undefined;
    const expired=new OAuthError('expired_code','That code has expired. Request a new one.');
    if(!row||row.expires<this.clock()||row.tries>=5)throw expired;
    if(!same(row.code,hash(id+code.replace(/\s/g,'')))){
      await this.db.run('UPDATE login_codes SET tries=tries+1 WHERE id=?',id);
      throw new OAuthError('wrong_code',row.tries>=4?'That code has expired. Request a new one.':'That code doesn’t match. Check the email and try again.');
    }
    return this.tx(async()=>{
      if(!(await this.db.run('DELETE FROM login_codes WHERE id=?',id)).changes)throw expired;
      let account=await this.byEmail(row.email),fresh=false;
      if(!account){
        account=await this.open(row.email);
        fresh=true;
      }
      const session=secret('ss_');
      await this.db.run('INSERT INTO sessions VALUES(?,?,?)',hash(session),account.id,this.clock()+30*DAY);
      return {session,account,fresh};
    });
  }
  private row(r:unknown):Account|undefined{const a=r as {id:string;email:string;created:number;credit:number;waiting:number|null;listed:number|null}|undefined;return a&&{id:a.id,email:a.email,created:a.created,creditMicros:a.credit,waiting:!!a.waiting,listed:!!a.listed};}
  private static FIND='SELECT a.*,(SELECT 1 FROM waitlist w WHERE w.account=a.id AND w.granted IS NULL) waiting,(SELECT 1 FROM waitlist w WHERE w.account=a.id) listed FROM accounts a WHERE ';
  private async byEmail(email:string){return this.row(await this.db.get(Accounts.FIND+'a.email=?',email));}
  async account(id:string){return this.row(await this.db.get(Accounts.FIND+'a.id=?',id));}

  // The list of people who registered before Blew opened
  /** How many are still waiting and how many have been let in. */
  async line(){return {waiting:await this.count('SELECT COUNT(*) n FROM waitlist WHERE granted IS NULL'),granted:await this.count('SELECT COUNT(*) n FROM waitlist WHERE granted IS NOT NULL')};}
  /** Gives credits to the people who have waited longest, each once. Returns who was let in, so they can be told. */
  async grant(credits:number,people:number):Promise<{id:string;email:string}[]>{
    if(!Number.isInteger(credits)||credits<1||credits>500)throw new Error('Credits must be a whole number from 1 to 500.');
    if(!Number.isInteger(people)||people<1||people>10_000)throw new Error('The number of people must be from 1 to 10000.');
    return this.tx(async()=>{
      return this.letIn((await this.next(people)).map(a=>a.id),credits);
    });
  }
  /** The people who have waited longest, in order. Reading this changes nothing. */
  async next(people:number):Promise<{id:string;email:string;joined:number}[]>{
    const rows=await this.db.all('SELECT a.id,a.email,w.joined FROM waitlist w JOIN accounts a ON a.id=w.account WHERE w.granted IS NULL ORDER BY w.joined,a.id LIMIT ?',people) as {id:string;email:string;joined:number}[];
    return rows.map(r=>({id:r.id,email:r.email,joined:Number(r.joined)}));
  }
  /** One person by email, for the operator only: a visitor is never told whether an email is known. */
  async find(rawEmail:string){return this.byEmail(this.address(rawEmail));}
  /** Gives credits to exactly these people. Anyone already let in is passed over, so sending the same list twice gives nothing twice. */
  async letIn(ids:string[],credits:number):Promise<{id:string;email:string}[]>{
    if(!Number.isInteger(credits)||credits<1||credits>500)throw new Error('Credits must be a whole number from 1 to 500.');
    return this.tx(async()=>{
      const done:{id:string;email:string}[]=[];
      for(const id of new Set(ids)){
        const a=await this.account(id);
        if(!a||!(await this.db.run('UPDATE waitlist SET granted=? WHERE account=? AND granted IS NULL',this.clock(),id)).changes)continue;
        await this.db.run('UPDATE accounts SET credit=credit+? WHERE id=?',credits*CREDIT_MICROS,id);
        done.push({id,email:a.email});
      }
      return done;
    });
  }
  /** Credit that people hold and have not used: what Venice could still be asked to do on this server's bill. */
  async unusedMicros(){
    const held=await this.db.get('SELECT COALESCE(SUM(GREATEST(a.credit-COALESCE(u.v,0),0)),0) n FROM accounts a LEFT JOIN (SELECT s.owner,SUM(l.reserved) v FROM ledger l JOIN spend s ON s.job_id=l.job_id WHERE l.state!=\'released\' GROUP BY s.owner) u ON u.owner=a.id') as {n:number};
    return Number(held.n);
  }
  async session(token:string|undefined){
    if(!token)return;
    const r=await this.db.get('SELECT account FROM sessions WHERE hash=? AND expires>?',hash(token),this.clock()) as {account:string}|undefined;
    return r&&await this.account(r.account);
  }
  async endSession(token:string){await this.db.run('DELETE FROM sessions WHERE hash=?',hash(token));}

  // OAuth clients
  async register(input:unknown):Promise<Client>{
    const b=(input&&typeof input==='object'?input:{}) as Record<string,unknown>,now=this.clock();
    const redirects=Array.isArray(b.redirect_uris)?b.redirect_uris:[];
    if(!redirects.length||redirects.length>8||!redirects.every(r=>typeof r==='string'&&checkRedirect(r)))throw new OAuthError('invalid_redirect_uri','Use https or a loopback redirect address.');
    if(b.token_endpoint_auth_method!==undefined&&b.token_endpoint_auth_method!=='none')throw new OAuthError('invalid_client_metadata','Only public clients are supported. Use token_endpoint_auth_method "none".');
    await this.db.run('DELETE FROM oauth_clients WHERE used=0 AND created<?',now-7*DAY);
    if(await this.count('SELECT COUNT(*) n FROM oauth_clients WHERE created>?',now-HOUR)>=500)throw new OAuthError('slow_down','Too many registrations. Try again later.',429);
    const name=(typeof b.client_name==='string'?b.client_name:'').replace(/[\p{C}]/gu,'').trim().slice(0,60)||'Unnamed app';
    const client={id:'bsc_'+randomBytes(16).toString('hex'),name,redirects:redirects as string[]};
    await this.db.run('INSERT INTO oauth_clients(id,name,redirects,created) VALUES(?,?,?,?)',client.id,name,JSON.stringify(redirects),now);
    return client;
  }
  /**
   * An app that names itself by the https address of its own metadata document needs no registration.
   * The caller fetches the document; this checks it and keeps a copy so the rest of sign-in works as for a registered app.
   */
  async adopt(id:string,doc:unknown):Promise<Client>{
    const b=(doc&&typeof doc==='object'&&!Array.isArray(doc)?doc:{}) as Record<string,unknown>,now=this.clock();
    if(!isMetadataClient(id)||b.client_id!==id)throw new OAuthError('invalid_client','The app’s document does not name this address as its client_id.');
    const redirects=Array.isArray(b.redirect_uris)?b.redirect_uris:[];
    if(!redirects.length||redirects.length>16||!redirects.every(r=>typeof r==='string'&&r.length<=400&&checkRedirect(r)))throw new OAuthError('invalid_redirect_uri','Use https or a loopback redirect address.');
    if(b.token_endpoint_auth_method!==undefined&&b.token_endpoint_auth_method!=='none'||'client_secret' in b)throw new OAuthError('invalid_client_metadata','Only public clients are supported. Use token_endpoint_auth_method "none".');
    if(!await this.metadataClient(id)&&await this.count("SELECT COUNT(*) n FROM oauth_clients WHERE id LIKE 'https://%' AND created>?",now-HOUR)>=200)throw new OAuthError('slow_down','Too many new apps. Try again later.',429);
    const name=(typeof b.client_name==='string'?b.client_name:'').replace(/[\p{C}]/gu,'').trim().slice(0,60)||new URL(id).hostname;
    await this.db.run('INSERT INTO oauth_clients(id,name,redirects,created) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,redirects=excluded.redirects,created=excluded.created',id,name,JSON.stringify(redirects),now);
    return {id,name,redirects:redirects as string[]};
  }
  /** The kept copy of such an app, and whether it was read within the last hour. */
  async metadataClient(id:string):Promise<{client:Client;fresh:boolean}|undefined>{
    const r=await this.db.get('SELECT * FROM oauth_clients WHERE id=?',id) as {id:string;name:string;redirects:string;created:number}|undefined;
    return r&&isMetadataClient(id)?{client:{id:r.id,name:r.name,redirects:JSON.parse(r.redirects)},fresh:r.created>this.clock()-HOUR}:undefined;
  }
  async client(id:string):Promise<Client|undefined>{
    const r=await this.db.get('SELECT * FROM oauth_clients WHERE id=?',id) as {id:string;name:string;redirects:string}|undefined;
    return r&&{id:r.id,name:r.name,redirects:JSON.parse(r.redirects)};
  }

  // Authorization codes and tokens
  async authorize(account:string,q:{client:string;redirect:string;challenge:string;resource:string;scopes:string[]}){
    const client=await this.client(q.client);
    if(!client||!redirectMatches(client.redirects,q.redirect)||!/^[\w-]{43}$/.test(q.challenge)||!await this.account(account))throw new OAuthError('invalid_request','This request can’t be approved.');
    const code=secret('ac_');
    await this.db.run('DELETE FROM oauth_codes WHERE expires<?',this.clock()-DAY);
    await this.db.run('INSERT INTO oauth_codes(hash,client,account,redirect,challenge,resource,scope,expires) VALUES(?,?,?,?,?,?,?,?)',hash(code),q.client,account,q.redirect,q.challenge,q.resource,q.scopes.filter(s=>(SCOPES as readonly string[]).includes(s)).join(' '),this.clock()+60_000);
    await this.db.run('UPDATE oauth_clients SET used=1 WHERE id=?',q.client);
    return code;
  }
  private async issue(t:{family:string;client:string;account:string;resource:string;scope:string}){
    const now=this.clock(),access=secret('bsa_'),refresh=secret('bsr_');
    const add='INSERT INTO oauth_tokens(hash,kind,family,client,account,resource,scope,expires,created) VALUES(?,?,?,?,?,?,?,?,?)';
    await this.db.run(add,hash(access),'access',t.family,t.client,t.account,t.resource,t.scope,now+HOUR,now);
    await this.db.run(add,hash(refresh),'refresh',t.family,t.client,t.account,t.resource,t.scope,now+60*DAY,now);
    await this.db.run('DELETE FROM oauth_tokens WHERE expires<?',now-DAY);
    return {access_token:access,token_type:'Bearer',expires_in:HOUR/1000,refresh_token:refresh,scope:t.scope};
  }
  private async revokeFamily(family:string){await this.db.run('DELETE FROM oauth_tokens WHERE family=?',family);}
  async exchange(q:{code:string;client:string;redirect:string;verifier:string;resource?:string}){
    const bad=new OAuthError('invalid_grant','The authorization code is invalid or expired.'),h=hash(q.code);
    const result=await this.tx(async()=>{
      const c=await this.db.get('SELECT * FROM oauth_codes WHERE hash=?',h) as {client:string;account:string;redirect:string;challenge:string;resource:string;scope:string;expires:number;used:number}|undefined;
      if(!c||c.client!==q.client)return null;
      // A replayed code ends every token that came from it.
      if(c.used){await this.revokeFamily(h);return null;}
      if(c.expires<this.clock()||c.redirect!==q.redirect||q.resource&&q.resource!==c.resource)return null;
      if(!/^[\w.~-]{43,128}$/.test(q.verifier)||!same(createHash('sha256').update(q.verifier).digest('base64url'),c.challenge))return null;
      await this.db.run('UPDATE oauth_codes SET used=1 WHERE hash=?',h);
      return await this.issue({family:h,client:c.client,account:c.account,resource:c.resource,scope:c.scope});
    });
    if(!result)throw bad;
    return result;
  }
  async refresh(token:string,client:string){
    const h=hash(token),result=await this.tx(async()=>{
      const t=await this.db.get("SELECT * FROM oauth_tokens WHERE hash=? AND kind='refresh'",h) as {family:string;client:string;account:string;resource:string;scope:string;expires:number;used:number}|undefined;
      if(!t||t.client!==client)return null;
      if(t.used){await this.revokeFamily(t.family);return null;}
      if(t.expires<this.clock())return null;
      await this.db.run('UPDATE oauth_tokens SET used=1 WHERE hash=?',h);
      await this.db.run("DELETE FROM oauth_tokens WHERE family=? AND kind='access'",t.family);
      return await this.issue(t);
    });
    if(!result)throw new OAuthError('invalid_grant','The refresh token is invalid or expired.');
    return result;
  }
  async revoke(token:string){const t=await this.db.get('SELECT family FROM oauth_tokens WHERE hash=?',hash(token)) as {family:string}|undefined;if(t)await this.revokeFamily(t.family);}
  async verify(token:string,resource:string):Promise<Grant|undefined>{
    const h=hash(token);
    if(token.startsWith('bsk_')){
      const k=await this.db.get('SELECT account,name FROM api_keys WHERE hash=?',h) as {account:string;name:string}|undefined,account=k&&await this.account(k.account);
      return account&&{account,scopes:[...SCOPES],client:k!.name};
    }
    const t=await this.db.get("SELECT client,account,scope,resource FROM oauth_tokens WHERE hash=? AND kind='access' AND expires>?",h,this.clock()) as {client:string;account:string;scope:string;resource:string}|undefined;
    if(!t||t.resource!==resource)return;
    const account=await this.account(t.account);
    return account&&{account,scopes:t.scope.split(' ').filter(Boolean),client:t.client};
  }

  // Connections and keys shown on the account page
  async connections(account:string){
    return (await this.db.all("SELECT t.family,MAX(c.name) name,MAX(t.created) last,MAX(t.scope) scope FROM oauth_tokens t JOIN oauth_clients c ON c.id=t.client WHERE t.account=? AND t.kind='refresh' AND t.expires>? GROUP BY t.family ORDER BY last DESC",account,this.clock()) as {family:string;name:string;last:number;scope:string}[]).map(r=>({id:r.family,name:r.name,last:r.last,scopes:r.scope.split(' ')}));
  }
  async disconnect(account:string,family:string){await this.db.run('DELETE FROM oauth_tokens WHERE account=? AND family=?',account,family);}
  async addKey(account:string,rawName:string){
    if(await this.count('SELECT COUNT(*) n FROM api_keys WHERE account=?',account)>=10)throw new OAuthError('too_many_keys','You can keep ten keys. Remove one first.');
    const name=rawName.replace(/\p{C}/gu,'').trim().slice(0,40)||'Personal key',{token,hash:h,preview}=createApiKey();
    await this.db.run('INSERT INTO api_keys VALUES(?,?,?,?,?)',h,account,preview,name,this.clock());
    return {token,preview,name};
  }
  async keys(account:string){return (await this.db.all('SELECT hash id,preview,name,created FROM api_keys WHERE account=? ORDER BY created DESC',account) as {id:string;preview:string;name:string;created:number}[]).map(k=>({...k}));}
  async removeKey(account:string,id:string){await this.db.run('DELETE FROM api_keys WHERE account=? AND hash=?',account,id);}

  /** Removes the person. Their projects and files must be deleted first. */
  async forget(account:Account,remainingMicros:number){
    await this.tx(async()=>{
      // Someone who leaves while still waiting has claimed nothing, so no record is kept and they may join again.
      const waiting=(await this.db.run('DELETE FROM waitlist WHERE account=? AND granted IS NULL',account.id)).changes>0;
      await this.db.run('DELETE FROM waitlist WHERE account=?',account.id);
      if(!waiting)await this.db.run('INSERT INTO account_history VALUES(?,?) ON CONFLICT(email_hash) DO UPDATE SET credit=excluded.credit',hash(account.email),Math.max(0,remainingMicros));
      for(const table of ['sessions','oauth_codes','oauth_tokens','api_keys'])await this.db.run(`DELETE FROM ${table} WHERE account=?`,account.id);
      await this.db.run('DELETE FROM login_codes WHERE email=?',account.email);
      await this.db.run('DELETE FROM accounts WHERE id=?',account.id);
    });
  }
}
