import {MCP_PATH,siteOrigin} from '../../../../../../../packages/platform/site';
import {SCOPES} from '../../../../../../../packages/platform/accounts';
export const dynamic='force-dynamic';
export async function GET(req:Request,ctx:{params:Promise<{path?:string[]}>}){
  const origin=siteOrigin(req.headers.get('host')),asked='/'+((await ctx.params).path??[]).join('/');
  if(!origin||asked!=='/'&&asked!==MCP_PATH)return new Response(null,{status:404});
  return Response.json({resource:origin+MCP_PATH,authorization_servers:[origin],scopes_supported:SCOPES,bearer_methods_supported:['header'],resource_name:'Blew',resource_documentation:origin+'/mcp'},{headers:{'Access-Control-Allow-Origin':'*'}});
}
