import {addPhoto,ToolError} from '../../../../../../../../packages/agents/creative';
import {verifyAssetAccess} from '../../../../../../../../packages/platform/storage';
import {accounts,allow,signingSecret,siteOrigin} from '../../../../../../../../packages/platform/site';
export const runtime='nodejs';
const reply=(status:number,body:object)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request,ctx:{params:Promise<{token:string}>}){
  const [id,exp,sig]=(await ctx.params).token.split('.'),origin=siteOrigin(req.headers.get('host'));
  const account=id&&sig&&verifyAssetAccess('upload',id,Number(exp),sig,signingSecret())?accounts().account(id):undefined;
  if(!origin||!account)return reply(404,{error:'This upload link has expired. Ask your assistant for a new one.'});
  if(!allow('upload:'+id,20))return reply(429,{error:'Too many uploads at once. Wait a minute.'});
  if(Number(req.headers.get('content-length')||Infinity)>9*1024*1024)return reply(413,{error:'Use an image under 8 MB.'});
  try{
    const file=(await req.formData()).get('file');
    if(!(file instanceof File))throw new ToolError('Attach an image as "file".');
    const a=await addPhoto({account,scopes:['design'],origin},Buffer.from(await file.arrayBuffer()),file.name);
    return reply(201,{image_id:a.id,label:a.label});
  }catch(e){return reply(400,{error:e instanceof ToolError?e.message:'The upload could not be read.'});}
}
