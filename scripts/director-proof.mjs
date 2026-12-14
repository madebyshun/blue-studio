import {explore} from '../packages/agents/director.ts';
import {example,editorial} from '../packages/agents/editorial.ts';
import sharp from 'sharp';
import JSZip from 'jszip';
import fs from 'node:fs';
const zip=new JSZip(),tiles=[];
const b=example('drink');
for(const [i,c] of explore(b,'Bold citrus launch for a summer picnic',12).entries()){
 const folder=zip.folder('direction-'+(i+1));
 folder.file('brief.json',JSON.stringify({...b,composition:c},null,2));
 for(const [j,f] of editorial({...b,composition:c},b.reference).entries()){
  const png=await sharp(Buffer.from(f.svg)).png().toBuffer();
  folder.file(f.name,f.svg);folder.file(f.name.replace('.svg','.png'),png);
  tiles.push({input:await sharp(png).resize([510,268,151][j]).png().toBuffer(),left:[18,544,828][j],top:18+286*i});
 }
}
await sharp({create:{width:997,height:878,channels:3,background:'#e3e3e1'}}).composite(tiles).jpeg({quality:94}).toFile('output/Directions.jpg');
fs.writeFileSync('output/Directions.zip',await zip.generateAsync({type:'nodebuffer'}));
