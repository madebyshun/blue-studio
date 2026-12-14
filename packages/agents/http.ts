export async function readBody(req:Request){
  const reader=req.body?.getReader();
  if(!reader)throw Error();
  const chunks:Uint8Array[]=[];
  let size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if((size+=value.length)>8192){void reader.cancel();throw Error();}
    chunks.push(value);
  }
  const body=JSON.parse(Buffer.concat(chunks).toString());
  if(Array.isArray(body))throw Error('batch');
  if(!body||typeof body!=='object')throw Error();
  return body;
}
