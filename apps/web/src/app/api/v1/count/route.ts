import {PAGE_STEPS,countStep,type Step} from '../../../../../../../packages/storage/funnel';
import {store} from '../../../../../../../packages/storage/db';
import {allow} from '../../../../../../../packages/platform/site';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const done=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});

/**
 * A page reports that a step happened. Only the step's name is read: no cookie, no address, no page.
 * Only Blew's own pages may call it, and one shared limit keeps a script from inflating the numbers.
 */
export async function POST(req:Request){
  const host=req.headers.get('host')??'',origin=req.headers.get('origin');
  let same=false;try{same=!!origin&&new URL(origin).host===host;}catch{}
  if(!same||req.headers.get('sec-fetch-site')==='cross-site')return done(403);
  if(Number(req.headers.get('content-length')??0)>200)return done(413);
  const step=(await req.json().catch(()=>({})) as {step?:unknown}).step;
  if(typeof step!=='string'||!PAGE_STEPS.includes(step as Step))return done(400);
  if(allow('count',1200))await countStep(store(),step as Step);
  return done(204);
}
