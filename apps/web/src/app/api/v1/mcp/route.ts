import {dispatch} from '../../../../../../../packages/agents/mcp';
import {MCP_PATH,accounts,allow,siteOrigin} from '../../../../../../../packages/platform/site';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Streamable HTTP endpoint. Every request needs an account: an OAuth access token or a personal key.
export async function POST(req:Request){
  const base=siteOrigin(req.headers.get('host')),origin=req.headers.get('origin');
  if(!base||origin&&origin!==base)return new Response(null,{status:403});
  const token=req.headers.get('authorization')?.match(/^Bearer\s+([\w.-]{10,200})$/i)?.[1];
  const grant=token?await accounts().verify(token,base+MCP_PATH):undefined;
  if(!grant)return Response.json({error:token?'invalid_token':'unauthorized',error_description:'Sign in to Blew to use this server.'},{status:401,headers:{'Cache-Control':'no-store',
    'WWW-Authenticate':`Bearer resource_metadata="${base}/.well-known/oauth-protected-resource${MCP_PATH}", scope="design generate"${token?', error="invalid_token"':''}`}});
  if(!allow('mcp:'+grant.account.id,90))return new Response(null,{status:429,headers:{'Retry-After':'60'}});
  return dispatch(req,{account:grant.account,scopes:grant.scopes,origin:base});
}
