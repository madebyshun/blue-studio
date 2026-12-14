import {OAuthError} from '../../../../../../../packages/platform/accounts';
import {accounts} from '../../../../../../../packages/platform/site';
import {readBody} from '../../../../../../../packages/agents/http';
export const runtime='nodejs';
export async function POST(req:Request){
  try{
    const c=await accounts().register(await readBody(req).catch(()=>{throw new OAuthError('invalid_client_metadata','Send a JSON object under 8 KB.');}));
    return Response.json({client_id:c.id,client_name:c.name,redirect_uris:c.redirects,token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']},{status:201,headers:{'Cache-Control':'no-store'}});
  }catch(e){
    if(!(e instanceof OAuthError))throw e;
    return Response.json({error:e.code,error_description:e.message},{status:e.status,headers:{'Cache-Control':'no-store'}});
  }
}
