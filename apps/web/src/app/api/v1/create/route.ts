import {cookies} from 'next/headers';
import {callTool} from '../../../../../../../packages/agents/tools';
import {SESSION_COOKIE,accounts,allow,siteOrigin} from '../../../../../../../packages/platform/site';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const reply=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
// The Create page uses the same tools an assistant does, so the price check and the credit rules are the same in both places.
const OPEN=['find_models','get_guide'],SIGNED=['create_image','edit_image','upscale_image','remove_background','create_video','approve_quote','check_creation','cancel_creation','list_creations','get_account','add_photo'];

export async function POST(req:Request){
  const origin=siteOrigin(req.headers.get('host'));
  if(!origin||req.headers.get('origin')!==origin)return reply(403,{error:'This request came from another site.'});
  if(Number(req.headers.get('content-length')||Infinity)>8192)return reply(413,{error:'Request too large.'});
  const body=await req.json().catch(()=>null) as {tool?:unknown;args?:unknown}|null,tool=typeof body?.tool==='string'?body.tool:'';
  const args=body?.args&&typeof body.args==='object'&&!Array.isArray(body.args)?body.args:{};
  if(!OPEN.includes(tool)&&!SIGNED.includes(tool))return reply(404,{error:'Not found'});
  const account=await accounts().session((await cookies()).get(SESSION_COOKIE)?.value);
  if(SIGNED.includes(tool)&&!account)return reply(401,{error:'Sign in first.'});
  if(!allow('create:'+(account?.id??'open'),60))return reply(429,{error:'Too many requests. Wait a minute.'});
  const result=await callTool(tool,args,account?{account,scopes:['design','generate'],origin}:undefined);
  const first=result?.content[0];
  if(!result||!first||!('text' in first))return reply(500,{error:'Something went wrong.'});
  if(result.isError)return reply(400,{error:first.text});
  return reply(200,JSON.parse(first.text));
}
