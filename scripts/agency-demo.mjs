import {agencyPlan,demoResearch,reviewPacket} from '../packages/agents/agency.ts';
import {example,editorial} from '../packages/agents/editorial.ts';
import {deliver,campaign} from '../packages/agents/deliverables.ts';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import JSZip from 'jszip';
import fs from 'node:fs';
const b={...example('drink'),fact:'Sparkling yuzu sold in a six-pack.'},intent=campaign('drink'),role='Agency';
const report=agencyPlan({brief:b,...intent,rivals:demoResearch,role});
const draft={...b,composition:report.ranked[0].idea};
const files=editorial(draft,'drink');
const zip=new JSZip();
const extra=deliver(draft,intent,role);
const signature=JSON.stringify([draft,intent,role,demoResearch,'',false]);
const proof=createHash('sha256').update(signature+files.map(f=>f.svg).join('')).digest('hex');
const packet=reviewPacket(proof,files.map(f=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(f.svg)));
fs.writeFileSync('output/First-impressions.html',packet);
zip.file('First-impressions.html',packet);
zip.file('Strategy.json',JSON.stringify({...report,proof},null,2));
zip.file('brief.json',JSON.stringify({brief:draft,intent,role},null,2));
for(const [name,value] of Object.entries(extra.docs))zip.file(name,value);
const tiles=[];
for(const [idx,candidate] of report.ranked.entries()){
 const variants=editorial({...b,composition:candidate.idea},'drink');
 for(const [j,f] of variants.entries()){
 const png=await sharp(Buffer.from(f.svg)).png().toBuffer();
 const folder=idx?zip.folder('Other-direction-'+(idx+1)):zip;
 folder.file(f.name,f.svg);folder.file(f.name.replace('.svg','.png'),png);
 tiles.push({input:await sharp(png).resize([510,268,151][j]).png().toBuffer(),left:[18,544,828][j],top:18+286*idx});
 }
}
await sharp({create:{width:997,height:878,channels:3,background:'#e3e3e1'}}).composite(tiles).jpeg({quality:93}).toFile('output/Agency-proof.jpg');
fs.writeFileSync('output/Yuzu-Agency-Draft.zip',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
console.log(report.ranked.map(r=>[r.idea.name,r.issues]));
