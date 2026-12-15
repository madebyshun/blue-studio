// Measure the pictures on the wall against packages/agents/wall-standard.ts:
// npx tsx scripts/check-wall.ts            measures new posts and lists every post that misses the standard
// npx tsx scripts/check-wall.ts <address>  measures one picture before it is added
import fs from 'node:fs';
import sharp from 'sharp';
import {PICTURED} from '../packages/agents/references';
import {LIMITS,LOOK_FOR,NEVER,misses,type Measure} from '../packages/agents/wall-standard';
const FILE=new URL('../packages/agents/reference-measures.json',import.meta.url);
/** Edges and color families of a picture, read at 320 pixels wide. Nothing of the picture is kept. */
export async function measure(bytes:Buffer):Promise<Omit<Measure,'w'|'h'>>{
  const small=await sharp(bytes).resize(320).median(3).png().toBuffer();
  const {data,info:{width:W,height:H}}=await sharp(small).flatten({background:'#fff'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const N=W*H,light=new Float32Array(N),slices=new Array<number>(12).fill(0);
  for(let i=0;i<N;i++){
    const [r,g,b]=[data[i*3],data[i*3+1],data[i*3+2]],hi=Math.max(r,g,b),d=hi-Math.min(r,g,b);light[i]=.2126*r+.7152*g+.0722*b;
    if(hi>60&&d/hi>.35)slices[Math.floor((hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4)*2)%12]++;
  }
  let edges=0;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(Math.abs(light[i+1]-light[i-1])+Math.abs(light[i+W]-light[i-W])>48)edges++;}
  // Neighbouring slices of the color wheel are one family; under 2% of the picture does not count.
  const on=slices.map(n=>n/N>.02),hues=on.every(Boolean)?4:on.filter((v,i)=>v&&!on[(i+11)%12]).length;
  return {hues,clutter:Math.round(edges/N*1000)/10};
}
const get=async(src:string)=>{const r=await fetch(src,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error('picture not served: '+r.status);return Buffer.from(await r.arrayBuffer());};
async function main(){
  const one=process.argv[2];
  if(one){
    const bytes=await get(one),{width:w=0,height:h=0}=await sharp(bytes).metadata(),m={w,h,...await measure(bytes)},bad=misses(m);
    console.log(m,bad.length?'\nMisses: '+bad.join('; '):'\nPasses what can be measured.');
    console.log('\nNow look at it 170 pixels wide:\n'+LOOK_FOR.map(([n,s])=>`- ${n}. ${s}`).join('\n')+'\nNever: '+NEVER.join('; ')+'.');return;
  }
  const had:Record<string,[number,number]>=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):{},now:typeof had={};let gone=0;
  for(const r of PICTURED){
    if(had[r.id]){now[r.id]=had[r.id];continue;}
    try{const m=await measure(await get(r.shot!.src));now[r.id]=[m.hues,m.clutter];}catch(e){gone++;console.log(`${r.name} ${r.id}: ${(e as Error).message}`);}
  }
  fs.writeFileSync(FILE,'{\n'+Object.entries(now).map(([id,v])=>` "${id}": ${JSON.stringify(v)}`).join(',\n')+'\n}\n');
  let bad=0;
  for(const r of PICTURED){const v=now[r.id];if(!v)continue;const why=misses({w:r.shot!.w,h:r.shot!.h,hues:v[0],clutter:v[1]},r.frame);if(why.length){bad++;console.log(`${r.name} ${r.id}: ${why.join('; ')}`);}}
  const brands=new Map<string,number>();for(const r of PICTURED)brands.set(r.name,(brands.get(r.name)??0)+1);
  for(const [n,k] of brands)if(k>LIMITS.perBrand){bad++;console.log(`${n}: ${k} posts, the limit is ${LIMITS.perBrand}`);}
  console.log(`${PICTURED.length} posts, ${brands.size} brands. ${bad} miss the standard, ${gone} pictures no longer load.`);
}
main().catch(e=>{console.error(e.message);process.exit(1);});
