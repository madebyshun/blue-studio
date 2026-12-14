import {example} from '../packages/agents/editorial.ts';
import {pack} from '../packages/agents/pack.ts';
import {collection,styleDNA} from '../packages/agents/directions.ts';
import JSZip from 'jszip';
import sharp from 'sharp';
import fs from 'node:fs';
const zip=new JSZip(),tiles=[];
for(const [i,{id}] of collection.entries()){
 const b=example(id),result=pack(b),folder=zip.folder(id);
 folder.file('campaign.json',JSON.stringify({brief:b,style:styleDNA(id),caption:result.caption},null,2));
 for(const [j,f] of result.files.entries()){
  const png=await sharp(Buffer.from(f.svg)).png().toBuffer();
  folder.file(f.name,f.svg);folder.file(f.name.replace('.svg','.png'),png);
  const width=[360,200,112][j];
  tiles.push({input:await sharp(png).resize(width).png().toBuffer(),left:15+(i%2)*720+[0,374,588][j],top:20+Math.floor(i/2)*220});
 }
}
await sharp({create:{width:1440,height:680,channels:3,background:'#dddcd7'}}).composite(tiles).jpeg({quality:96}).toFile('output/Proof.jpg');
fs.writeFileSync('output/Campaigns.zip',await zip.generateAsync({type:'nodebuffer'}));
