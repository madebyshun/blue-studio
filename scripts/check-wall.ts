// Measure the pictures on the wall against packages/agents/wall-standard.ts:
// npx tsx scripts/check-wall.ts            measures new posts and lists every post that misses the standard
// npx tsx scripts/check-wall.ts <address>  measures one picture before it is added
import fs from 'node:fs';
import sharp from 'sharp';
import {PICTURED} from '../packages/agents/references';
import {LIMITS,LOOK_FOR,NEVER,misses} from '../packages/agents/wall-standard';
import {measure} from './measure';
const FILE=new URL('../packages/agents/reference-measures.json',import.meta.url);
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
