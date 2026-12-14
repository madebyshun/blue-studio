import {createHash} from 'node:crypto';
import {z} from 'zod';
import {WRITER_SAYS,WriterOff,brandInput,draftBrand} from '../../../../../../../../packages/agents/writer';
import {allow} from '../../../../../../../../packages/platform/site';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=90;
const reply=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

/** The brand kit page asks Venice for a first identity. Only this site's own pages may call it. */
export async function POST(req:Request){
  const host=req.headers.get('host')??'',origin=req.headers.get('origin');
  if(!origin||new URL(origin).host!==host||req.headers.get('sec-fetch-site')==='cross-site')return reply(403,{error:'This address only answers Blew’s own pages.'});
  const who=createHash('sha256').update(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'local').digest('hex').slice(0,24);
  if(!allow('draft:'+who,4))return reply(429,{error:'That was quick. Wait a minute and try again.'});
  let data:z.output<typeof brandInput>;
  try{
    if(Number(req.headers.get('content-length')??0)>4000)throw new Error();
    data=brandInput.parse(await req.json());
  }catch{return reply(400,{error:'Type your name, and say what you do in a sentence or two.'});}
  try{
    const {identity,why,by}=await draftBrand(data,'web:'+who);
    return reply(200,{identity,why,written_by:by});
  }catch(e){
    if(e instanceof WriterOff)return reply(e.why==='answer'?422:503,{error:WRITER_SAYS[e.why].replace(/ ?Use create_post[^.]*\.| ?Write the words yourself and call create_post\./g,'').replace('Nothing was drawn.','Nothing was changed.').trim()});
    return reply(500,{error:'Something went wrong. Nothing was changed.'});
  }
}
