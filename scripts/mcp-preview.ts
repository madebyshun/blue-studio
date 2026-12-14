// Local MCP-only listener for assistant clients or a separately authorized tunnel.
import {createServer} from 'node:http';
import {dispatch} from '../packages/agents/mcp';
const port=Number(process.env.BLUE_MCP_PORT||3210);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid BLUE_MCP_PORT');
const allowed=new Set(['http://127.0.0.1:'+port,'http://localhost:'+port]);
if(process.env.BLUE_MCP_ORIGIN){
 const url=new URL(process.env.BLUE_MCP_ORIGIN);
 if(url.protocol!=='https:'||url.origin!==process.env.BLUE_MCP_ORIGIN)throw Error('Expected an HTTPS origin');
 allowed.add(url.origin);
}
const server=createServer(async(req,res)=>{
 const end=(status:number)=>{res.writeHead(status);res.end();};
 if(req.url!=='/api/v1/mcp')return end(404);
 if(req.headers.origin&&!allowed.has(req.headers.origin))return end(403);
 if(req.method!=='POST'){res.setHeader('Allow','POST');return end(405);}
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return end(415);
 try{
  const chunks:Buffer[]=[];
  let size=0;
  for await(const chunk of req){
   if((size+=chunk.length)>8192)return end(413);
   chunks.push(chunk);
  }
  const r=await dispatch(new Request('http://127.0.0.1:'+port+'/api/v1/mcp',{method:'POST',body:new Uint8Array(Buffer.concat(chunks))}));
  res.writeHead(r.status,Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
 }catch{if(!res.headersSent)end(500);else res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log('Blew MCP at http://127.0.0.1:'+port+'/api/v1/mcp'));
