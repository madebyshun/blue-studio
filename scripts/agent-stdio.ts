import {dispatch} from '../packages/agents/mcp';
import {once} from 'node:events';
let line='',overflow=false;
process.stdin.setEncoding('utf8');
for await(const chunk of process.stdin){
  const parts=chunk.split('\n');
  for(let i=0;i<parts.length;i++){
    if(!overflow)line+=parts[i];
    if(line.length>8192){overflow=true;line='';}
    if(i===parts.length-1)break;
    try{
      const response=await dispatch(new Request('http://localhost/api/v1/mcp',{method:'POST',body:line}));
      if(response.status!==202&&!process.stdout.write((await response.text())+'\n'))await once(process.stdout,'drain');
    }catch{process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"Internal error"}}\n');}
    line='';overflow=false;
  }
}
