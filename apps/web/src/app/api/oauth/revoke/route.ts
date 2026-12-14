import {accounts} from '../../../../../../../packages/platform/site';
export const runtime='nodejs';
export async function POST(req:Request){
  if(Number(req.headers.get('content-length'))>8192)return new Response(null,{status:400});
  const token=new URLSearchParams((await req.text()).slice(0,8192)).get('token');
  if(token)await accounts().revoke(token);
  return new Response(null,{status:200,headers:{'Cache-Control':'no-store'}});
}
