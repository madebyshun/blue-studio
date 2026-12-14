import {proposals} from '../packages/agents/director.ts';
import {example,editorial} from '../packages/agents/editorial.ts';
import {critic,demoResearch,strategy} from '../packages/agents/agency.ts';
import {deliver} from '../packages/agents/deliverables.ts';
import sharp from 'sharp';
import JSZip from 'jszip';
import fs from 'node:fs';
const dir='output/yuzu-live/';
const ideas=proposals.parse(JSON.parse(fs.readFileSync(dir+'ideas.json')));
const zip=new JSZip(),photos=[],tiles=[];
const intent={audience:'Urban picnic hosts',cta:'Shop the six-pack',alternative:'Meet your picnic plus-one'};
const edits=[' Strong diagonal graphic white court line on saturated cobalt. No citrus props.',' The clear ice block stands alone on a frozen mirror. No fruit or warm tones.',''];
for(const [i,c] of ideas.entries()){
 c.art+=edits[i];
 const photo=fs.readFileSync(dir+(i+1)+'.jpg');
 photos.push(photo.toString('base64'));
 const folder=zip.folder(c.name.replaceAll(' ','-'));
 const draft={...example('drink'),fact:'Sparkling yuzu sold in a six-pack.',composition:c};
 folder.file('Venice.jpg',photo);
 folder.file('Direction.json',JSON.stringify({draft,intent,review:'pending',critique:critic(draft,c,intent),strategy:strategy(draft,intent,demoResearch)},null,2));
 for(const [k,v] of Object.entries(deliver(draft,intent,'Agency',photos[i]).docs))folder.file(k,v);
 for(const file of editorial(draft,'drink',photos[i])){
  folder.file(file.name,file.svg);
  folder.file(file.name.replace('.svg','.png'),await sharp(Buffer.from(file.svg)).png().toBuffer());
 }
 tiles.push({input:await sharp(photo).resize(720,480).png().toBuffer(),top:i*488,left:0});
}
fs.writeFileSync('packages/agents/yuzu.json',JSON.stringify({ideas,photos,intent}));
await sharp({create:{width:720,height:1456,channels:3,background:'#fff'}}).composite(tiles).jpeg({quality:94}).toFile('output/Yuzu-Venice.jpg');
fs.writeFileSync('output/Yuzu-Venice.zip',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
