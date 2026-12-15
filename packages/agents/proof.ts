import {pack,type Brief} from './pack';
import {drawable} from './letters';

export async function imageBlocks(briefs:Brief[]){
 return renderProofs(briefs.map(b=>pack(b).files[1].svg));
}

export async function renderProofs(images:string[]){
 try{
  const {default:sharp}=await import('sharp');
  return await Promise.all(images.map(async svg=>({
   type:'image',mimeType:'image/jpeg',data:(await sharp(await drawable(svg)).resize({width:800,height:800,fit:"inside",withoutEnlargement:true}).jpeg({quality:85}).toBuffer()).toString('base64')
  })));
 }catch{
  return images.map(svg=>({type:'image',mimeType:'image/svg+xml',data:Buffer.from(svg).toString('base64')}));
 }
}
