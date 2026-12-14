import {siteOrigin} from '../../../../../../../packages/platform/site';
import {SCOPES} from '../../../../../../../packages/platform/accounts';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  const origin=siteOrigin(req.headers.get('host'));
  if(!origin)return new Response(null,{status:404});
  return Response.json({issuer:origin,authorization_endpoint:origin+'/oauth/authorize',token_endpoint:origin+'/api/oauth/token',registration_endpoint:origin+'/api/oauth/register',revocation_endpoint:origin+'/api/oauth/revoke',
    response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none'],revocation_endpoint_auth_methods_supported:['none'],
    scopes_supported:SCOPES,authorization_response_iss_parameter_supported:true,client_id_metadata_document_supported:true},{headers:{'Access-Control-Allow-Origin':'*'}});
}
