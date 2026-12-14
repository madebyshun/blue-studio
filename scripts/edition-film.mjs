import sharp from 'sharp';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
const tmp=fs.mkdtempSync('/tmp/blue-volume-');
const blue='#103fee',paper='#faf9f4';
const images=['machine','field','press'];
const names=['Soft hardware','Out of office','In print'];
const cues=['retro','mountain','foil'];
const text=(x,y,size,label,fill=blue,italic=false)=>`<text x="${x}" y="${y}" font-size="${size}" font-family="${italic?'Georgia':'Helvetica'}" font-weight="${italic?400:700}" font-style="${italic?'italic':'normal'}" letter-spacing="${-size*.044}" fill="${fill}">${label}</text>`;
const page=(body,bg=paper)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><rect width="1080" height="1080" fill="${bg}"/>${body}</svg>`);
const timeline=[];
async function frame(base,seconds,over=[]){
 const file=tmp+'/'+timeline.length+'.png';
 await sharp(base).composite(over).png().toFile(file);
 timeline.push({file,seconds});
}
const source=i=>'apps/web/public/editions/'+images[i]+'.webp';
const photo=async(i,w,h,left,top)=>({input:await sharp(source(i)).resize(w,h).png().toBuffer(),left,top});
for(let i=0;i<3;i++){
 await frame(page(''),.36,[await photo(i,1080,1080,0,0)]);
}
await frame(page(text(50,152,50,'blue studio   /   01',paper)+text(44,572,151,'One mark.',paper)+text(43,744,134,'Three worlds.',paper,true),blue),1.4);
for(let i=0;i<3;i++){
 const entry=page(text(52,100,52,'blue studio')+text(814,98,34,'0'+(i+1)+'   /   03')+text(47,989,91,names[i],blue,true)+text(742,987,32,'MCP   /   '+cues[i]));
 await frame(entry,1.96,[await photo(i,1080,720,0,156)]);
 await frame(page(''),.4,[await photo(i,1080,1080,0,0)]);
}
const result=spawnSync(process.execPath,['output/blue-studio-mcp.mjs'],{input:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_art_directions',arguments:{}}})+'\n',encoding:'utf8'});
const content=JSON.parse(result.stdout).result.content;
await frame(page(text(56,122,43,'Blew MCP')+text(54,370,80,'search_art_directions')+text(54,445,46,'3 previews + 3 prompts',blue,true)+text(56,978,32,'01   /   Curated AI studies')),2.08,images.map((_,i)=>({input:Buffer.from(content[2*i+1].data,'base64'),left:56+334*i,top:555})));
await frame(page(text(42,564,180,'blue',paper)+text(410,564,180,'studio',paper,true)+text(56,667,42,'Art direction for agents',paper),blue),1.84);
fs.writeFileSync(tmp+'/cuts',timeline.map(({file,seconds})=>"file '"+file+"'\nduration "+seconds).join('\n')+"\nfile '"+timeline.at(-1).file+"'\n");
const samples=Buffer.alloc(48000*15*2);
let start=0;
for(const [i,{seconds}] of timeline.entries()){
 for(let j=0;j<48000*seconds;j++){
  const t=j/48000;
  const freq=[392,494,587,294,392,784,494,988,587,1174,494,392][i];
  const s=(Math.sin(t*freq*6.283)+.35*Math.sin(t*freq*12.58))*.15*Math.exp(-t*5)*Math.min(1,t*125)+.12*Math.sin(6.28*98*t)*Math.exp(-t*8);
  samples.writeInt16LE(Math.round(32000*s*Math.min(1,(seconds-t)*100)),2*(start+j));
 }
 start+=Math.round(48000*seconds);
}
fs.writeFileSync(tmp+'/sound',samples);
const r=spawnSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',tmp+'/cuts','-f','s16le','-ar','48000','-ac','1','-i',tmp+'/sound','-vf','fps=25','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-c:a','aac','-shortest','-movflags','+faststart','output/Blue-Studio-Vol-01.mp4'],{stdio:'inherit'});
if(r.status)throw Error('Video export failed');
fs.rmSync(tmp,{recursive:true});
