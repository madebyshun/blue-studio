import sharp from 'sharp';
export async function readPhoto(r:Response){
 const reader=r.body?.getReader();
 if(!reader||!r.ok)throw Error('Missing provider image');
 const chunks:Uint8Array[]=[];
 let size=0;
 while(true){
  const {value,done}=await reader.read();if(done)break;
  if((size+=value.length)>16000000){void reader.cancel();throw Error('Oversized response');}
  chunks.push(value);
 }
 let bytes=Buffer.concat(chunks);
 if(!r.headers.get('content-type')?.startsWith('image/')){
  const body=JSON.parse(bytes.toString());
  const raw=typeof body==='string'?body:body?.images?.[0]??body?.data?.[0]?.b64_json;
  if(typeof raw!=='string')throw Error('Missing image');
  bytes=Buffer.from(raw.replace(/^data:image\/\w+;base64,/,''),'base64');
 }
 const img=sharp(bytes,{limitInputPixels:16777216});
 if(!['png','jpeg','webp'].includes((await img.metadata()).format||''))throw Error('Unsupported media');
 return img;
}
