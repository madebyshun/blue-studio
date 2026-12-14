import {createHash} from 'node:crypto';
import {z} from 'zod';
import {WRITER_SAYS,WriterOff,draftInput,draftPost} from '../../../../../../../packages/agents/writer';
import {allow} from '../../../../../../../packages/platform/site';
import {store} from '../../../../../../../packages/storage/db';
import {countStep} from '../../../../../../../packages/storage/funnel';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=90;
const reply=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const input=draftInput.omit({sizes:true});

/** The page asks Venice to write a post from one sentence of news. Only this site's own pages may call it. */
export async function POST(req:Request){
  const host=req.headers.get('host')??'',origin=req.headers.get('origin');
  if(!origin||new URL(origin).host!==host||req.headers.get('sec-fetch-site')==='cross-site')return reply(403,{error:'This address only answers Blew’s own pages.'});
  // Visitors are told apart by a short hash of their address, which is never stored with the request.
  const who=createHash('sha256').update(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'local').digest('hex').slice(0,24);
  if(!allow('draft:'+who,4))return reply(429,{error:'That was quick. Wait a minute and try again.'});
  let data:z.output<typeof input>;
  try{
    if(Number(req.headers.get('content-length')??0)>4000)throw new Error();
    data=input.parse(await req.json());
  }catch{return reply(400,{error:'Write one or two sentences of news, and check the brand name.'});}
  try{
    const {post,by}=await draftPost(data,'web:'+who);
    await countStep(store(),'draft');
    return reply(200,{post,written_by:by});
  }catch(e){
    if(e instanceof WriterOff)return reply(e.why==='answer'?422:503,{error:WRITER_SAYS[e.why].replace(/ ?Use create_post[^.]*\.| ?Write the words yourself and call create_post\./g,'').trim()});
    return reply(500,{error:'Something went wrong. Nothing was drawn.'});
  }
}
