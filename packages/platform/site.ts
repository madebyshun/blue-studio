import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {DATA} from '../storage/config';
import {store} from '../storage/db';
import {Accounts} from './accounts';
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
  return host&&LOCAL_HOST.test(host)?'http://'+host:undefined;
}
export const MCP_PATH='/api/v1/mcp';
export const SESSION_COOKIE='bs_session';

let key:string|undefined;
/** Signs short-lived media and upload links. Set BLUE_STUDIO_AUTH_SECRET when several servers share traffic. */
export function signingSecret(){
  if(key)return key;
  const given=process.env.BLUE_STUDIO_AUTH_SECRET;
  if(given){if(given.length<32)throw new Error('BLUE_STUDIO_AUTH_SECRET must have at least 32 characters');return key=given;}
  const file=path.join(DATA,'signing.key');
  fs.mkdirSync(DATA,{recursive:true,mode:0o700});
  try{fs.writeFileSync(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}
  return key=fs.readFileSync(file,'utf8').trim();
}

export const mailReady=()=>Boolean(process.env.BLUE_STUDIO_RESEND_KEY&&process.env.BLUE_STUDIO_MAIL_FROM);
export async function sendCode(email:string,code:string){
  const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10_000),headers:{Authorization:'Bearer '+process.env.BLUE_STUDIO_RESEND_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:process.env.BLUE_STUDIO_MAIL_FROM,to:[email],subject:`${code} is your Blew code`,text:`Your sign-in code is ${code}\n\nIt works for ten minutes. If you didn’t ask for it, ignore this email.`})}).catch(()=>null);
  if(!r?.ok)throw new Error('The email could not be sent. Try again in a minute.');
}

const buckets=new Map<string,{n:number;until:number}>();
/** Per-process limit for calls that cost CPU but no credits. */
export function allow(id:string,max:number,windowMs=60_000){
  const now=Date.now(),b=buckets.get(id);
  if(buckets.size>20_000)for(const [k,v] of buckets)if(v.until<now)buckets.delete(k);
  if(!b||b.until<now){buckets.set(id,{n:1,until:now+windowMs});return true;}
  return ++b.n<=max;
}
