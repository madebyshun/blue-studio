import {cookies} from 'next/headers';
import {OAuthError} from '../../../../../../../packages/platform/accounts';
import {letIn,letInInput,look,lookInput} from '../../../../../../../packages/platform/people';
import {SESSION_COOKIE,accounts,allow,mailReady,operates,publicOrigin,sendReady,siteOrigin} from '../../../../../../../packages/platform/site';
import {store} from '../../../../../../../packages/storage/db';
export const runtime='nodejs';
export const maxDuration=120;
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
/** The operator's own calls: see who would be let in, then let exactly those people in. To anyone else this address does not exist. */
export async function POST(req:Request,ctx:{params:Promise<{action:string}>}){
  const host=req.headers.get('host'),base=siteOrigin(host),{action}=await ctx.params;
  if(!base||req.headers.get('origin')!==base)return reply({error:'This request came from another site.'},403);
  if(Number(req.headers.get('content-length')||Infinity)>8192)return reply({error:'Request too large.'},413);
  try{
    const db=accounts(),me=await db.session((await cookies()).get(SESSION_COOKIE)?.value);
    if(!operates(me,host)||action!=='look'&&action!=='let-in')return reply({error:'Not found.'},404);
    if(!allow('people',60))return reply({error:'Too many requests. Try again in a minute.'},429);
    const body=await req.json().catch(()=>undefined);
    if(action==='look'){
      const q=lookInput.safeParse(body);
      return q.success?reply(await look(db,store(),q.data)):reply({error:'Check the email or the number of people, and 1 to 500 credits.'},400);
    }
    const q=letInInput.safeParse(body),origin=publicOrigin();
    if(!q.success)return reply({error:'Look at the list again first.'},400);
    if(q.data.notify&&(!mailReady()||!origin))return reply({error:'This server can’t send email yet. Nobody was let in.'},400);
    return reply(await letIn(db,q.data,origin?(email,credits)=>sendReady(email,credits,origin):undefined));
  }catch(e){
    if(e instanceof OAuthError)return reply({error:e.message},e.status);
    console.error('people',action,e instanceof Error?e.name:'error');
    return reply({error:'Something went wrong. Pressing again is safe: nobody gets credits twice.'},500);
  }
}
