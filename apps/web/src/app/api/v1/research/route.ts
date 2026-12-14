import {research} from '../../../../../../../packages/agents/research';
import {readBody} from '../../../../../../../packages/agents/http';
import {localOnly} from '../../../../../../../packages/storage/config';
export async function POST(req:Request){
 const h=req.headers.get('host')||'';
 if(!localOnly(h)||req.headers.get('origin')!=='http://'+h)return new Response(null,{status:403});
 try{return Response.json(await research((await readBody(req)).ref),{headers:{'Cache-Control':'no-store'}});}
 catch{return new Response(null,{status:400});}
}
