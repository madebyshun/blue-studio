import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {DATA,exposed,localOnly} from '../storage/config';
import {store} from '../storage/db';
import {Accounts,type Account} from './accounts';
import {Payments} from './payments';

let shared:Accounts|undefined;
export const accounts=()=>shared??=new Accounts(store().db);
let paid:Payments|undefined;
export const payments=()=>paid??=new Payments(store().db);

const LOCAL_HOST=/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
/** The https origin this server is published at, or undefined while it only runs on this computer. */
export function publicOrigin(env:NodeJS.ProcessEnv=process.env){
  try{const u=new URL(env.BLUE_STUDIO_SITE_URL||'');return u.protocol==='https:'?u.origin:undefined;}catch{return undefined;}
}
/** Origin for links and token audiences. A forwarded or forged Host header never decides it in public. */
export function siteOrigin(host:string|null|undefined){
  const pub=publicOrigin();
  if(pub)return pub;
  // A server that answers other machines has no local address: a Host header saying localhost proves nothing there.
  return host&&!exposed()&&LOCAL_HOST.test(host)?'http://'+host:undefined;
}
/**
 * Whether a form post came from our own pages. The list takes an email from any address that serves this site, so it keeps
 * working while a new address is being set up: a browser never lets another site send our Host as its Origin. Everything else needs the main address.
 */
export function fromOurPages(action:string,origin:string|null,host:string|null,base:string|undefined){
  if(!base||!origin)return false;
  return origin===base||(action==='join'||action==='me')&&!!host&&origin==='https://'+host;
}
/** The operator's address from the settings. Quotes, spaces or a name around it are ignored, because a dashboard or a terminal can leave them in. */
export const operatorEmail=(env:NodeJS.ProcessEnv=process.env)=>/[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+/.exec(env.BLUE_STUDIO_OPERATOR_EMAIL??'')?.[0].toLowerCase()??'';
/** The person who runs this server: in public, only the signed-in account whose email the server names. On this computer, whoever sits at it. */
export function operates(account:Account|undefined,host:string|null|undefined,env:NodeJS.ProcessEnv=process.env){
  if(!publicOrigin(env))return localOnly(host,env);
  const owner=operatorEmail(env);
  return !!owner&&account?.email===owner;
}
export const MCP_PATH='/api/v1/mcp';
export const SESSION_COOKIE='bs_session';

let key:string|undefined;
/** Signs short-lived media and upload links. Set BLUE_STUDIO_AUTH_SECRET when several servers share traffic. */
export function signingSecret(){
  if(key)return key;
  const given=process.env.BLUE_STUDIO_AUTH_SECRET;
  if(given){if(given.length<32)throw new Error('BLUE_STUDIO_AUTH_SECRET must have at least 32 characters');return key=given;}
  // A server without a disk of its own cannot keep a key file, and each copy would make a different one.
  if(process.env.VERCEL)throw new Error('Set BLUE_STUDIO_AUTH_SECRET (32 characters or more) on Vercel');
  const file=path.join(DATA,'signing.key');
  fs.mkdirSync(DATA,{recursive:true,mode:0o700});
  try{fs.writeFileSync(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}
  return key=fs.readFileSync(file,'utf8').trim();
}

export const mailReady=()=>Boolean(process.env.BLUE_STUDIO_RESEND_KEY&&process.env.BLUE_STUDIO_MAIL_FROM);
type Send=(url:string,init:RequestInit)=>Promise<{ok:boolean}>;
async function sendMail(to:string,subject:string,text:string,send:Send=fetch){
  const r=await send('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10_000),headers:{Authorization:'Bearer '+process.env.BLUE_STUDIO_RESEND_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:process.env.BLUE_STUDIO_MAIL_FROM,to:[to],subject,text})}).catch(()=>null);
  if(!r?.ok)throw new Error('The email could not be sent. Try again in a minute.');
}
export const sendCode=(email:string,code:string,send?:Send)=>sendMail(email,`${code} is your Blew code`,`Your sign-in code is ${code}\n\nIt works for ten minutes. If you didn’t ask for it, ignore this email.`,send);
/** The one email someone on the list gets: their credits are ready. Sent only when the operator runs the grant with --notify. */
export const sendReady=(email:string,credits:number,origin:string,send?:Send)=>sendMail(email,'Your Blew credits are ready',
  `You asked to be told when Blew opened for you. It has: ${credits} credits are on your account.\n\nSign in with this email at ${origin}/create\n\nOne credit covers one US cent of a picture’s price, and you see the price before anything runs. This is the only email we send about the list.`,send);

const buckets=new Map<string,{n:number;until:number}>();
/** Per-process limit for calls that cost CPU but no credits. */
export function allow(id:string,max:number,windowMs=60_000){
  const now=Date.now(),b=buckets.get(id);
  if(buckets.size>20_000)for(const [k,v] of buckets)if(v.until<now)buckets.delete(k);
  if(!b||b.until<now){buckets.set(id,{n:1,until:now+windowMs});return true;}
  return ++b.n<=max;
}
