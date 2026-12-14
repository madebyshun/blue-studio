import {OAuthError} from '../../../../../../../packages/platform/accounts';
import {accounts} from '../../../../../../../packages/platform/site';
export const runtime='nodejs';
export async function POST(req:Request){
  const headers={'Cache-Control':'no-store',Pragma:'no-cache'};
  try{
    if(Number(req.headers.get('content-length'))>8192||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))throw new OAuthError('invalid_request','Send a form under 8 KB.');
    const f=new URLSearchParams((await req.text()).slice(0,8192)),get=(k:string)=>f.get(k)??'';
    if(get('grant_type')==='authorization_code')return Response.json(await accounts().exchange({code:get('code'),client:get('client_id'),redirect:get('redirect_uri'),verifier:get('code_verifier'),resource:f.get('resource')??undefined}),{headers});
    if(get('grant_type')==='refresh_token')return Response.json(await accounts().refresh(get('refresh_token'),get('client_id')),{headers});
    throw new OAuthError('unsupported_grant_type','Use authorization_code or refresh_token.');
  }catch(e){
    if(!(e instanceof OAuthError))throw e;
    return Response.json({error:e.code,error_description:e.message},{status:e.status,headers});
  }
}
