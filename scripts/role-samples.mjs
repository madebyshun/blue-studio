import {deliver,campaign,services} from '../packages/agents/deliverables.ts';
import {example} from '../packages/agents/editorial.ts';
import {pack} from '../packages/agents/pack.ts';
import JSZip from 'jszip';
import sharp from 'sharp';
import fs from 'node:fs';
const b=example('drink'),intent=campaign('drink'),files=pack(b).files;
for(const role of Object.keys(services)){
 const {docs,ads}=deliver(b,intent,role);
 const zip=new JSZip();
 for(const [name,data] of Object.entries(docs))zip.file(name,data);
 for(const f of [...files,...ads]){
   zip.file(f.name,f.svg);zip.file(f.name.replace('.svg','.png'),await sharp(Buffer.from(f.svg)).png().toBuffer());
 }
 zip.file('brief.json',JSON.stringify({brief:b,intent,role,source:'AI study'},null,2));
 fs.writeFileSync('output/YUZU-'+role+'.zip',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
}
