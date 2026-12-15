// Contact sheet of every post kind and style, for visual review:
// tsx scripts/post-sheet.ts out.png square|wide|landscape|portrait|story
import sharp from 'sharp';
import {FRAMES,KINDS,STYLES,SAMPLES,render,type Size} from '../packages/agents/posts';
async function main(){
  const out=process.argv[2]||'output/post-sheet.png',size=(process.argv[3]||'square') as Size;
  const colors={signal:'#0d47ff',paper:'#ff6a3d',night:'#8fd14f',grid:'#e0312d'};
  const [w,h]=FRAMES[size].map(v=>Math.round(v*360/Math.max(...FRAMES[size])));
  const tiles=await Promise.all(STYLES.flatMap((style,row)=>KINDS.map(async(kind,col)=>{
    const [f]=render({...SAMPLES[kind],brand:{name:'Relay',color:colors[style],style,url:'relay.run'}},[size]);
    return {input:await sharp(Buffer.from(f.svg)).resize(w,h).png().toBuffer(),left:col*(w+10),top:row*(h+10)};
  })));
  await sharp({create:{width:KINDS.length*(w+10),height:STYLES.length*(h+10),channels:3,background:'#888'}}).composite(tiles).png().toFile(out);
}
void main();
