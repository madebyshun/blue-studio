import {store,uid,now} from '../packages/storage/db';
import {catalog,estimate,promptFor,typeFor} from '../packages/venice/client';
import {briefSchema,type Kind} from '../packages/domain/types';
import fs from 'node:fs/promises';
import path from 'node:path';
import {exportPack} from '../packages/storage/export';
import {DATA} from '../packages/storage/config';
const db=store(),owner='bluebloom-launch-demo',marker=path.join(DATA,'workflow-demo.json');
let pid:string;
try{pid=JSON.parse(await fs.readFile(marker,'utf8')).projectId;}catch{const at=now();const p=await db.save({...briefSchema.parse({title:'BlueBloom — Ideas bloom here',brief:'Launch a Venice-powered creative workspace for founders and creators. A sculptural electric-blue flower on a pale blue studio background, refined geometry and generous negative space. No fabricated claims.',audience:'Independent founders and creators',tone:'Optimistic, thoughtful, premium',format:'1:1'}),id:uid(),owner,createdAt:at,updatedAt:at,directions:[],shots:[],messages:[],sample:false});pid=p.id;await fs.writeFile(marker,JSON.stringify({projectId:pid}));}
const models=await catalog();
async function action(kind:Kind,modelId:string,prompt:string,assetId?:string){
 const version=kind==='render'?(await db.project(pid,owner)).shots.map(s=>s.assetId+':'+s.caption).join('|'):undefined;const previous=(await db.jobs(owner)).find(j=>j.projectId===pid&&j.kind===kind&&(kind!=='video'||j.model===modelId)&&(kind!=='render'||j.params.sourceVersion===version));
 if(previous&&!(previous.state==='failed'&&process.argv.includes('--retry-rejected'))){if(previous.state==='ready'){console.log(kind+': already verified');return previous;}throw new Error(kind+': existing '+previous.state+' job; reconcile, do not resubmit');}
 const p=await db.project(pid,owner),model=kind==='render'?{id:'local',type:'local'}:models.find(m=>m.id===modelId&&m.type===typeFor(kind));if(!model)throw new Error('Model unavailable: '+modelId);
 const params={prompt:promptFor(kind,p,prompt),format:p.format,assetId,sourceVersion:version,label:'BlueBloom launch visual'};
 const price=await estimate(kind,model,params);const q=await db.quote(owner,pid,kind,model.id,params,price.capMicros);const job=await db.approve(q.id,owner);console.log(kind+': queued; reserve $'+price.capMicros/1e6);
 const start=Date.now();let state='';while(Date.now()-start<15*60_000){const j=await db.job(job.id);if(j.state!==state){state=j.state;console.log(kind+': '+state);}if(j.state==='ready')return j;if(['failed','unknown'].includes(j.state))throw new Error(j.error||j.state);await new Promise(r=>setTimeout(r,1000));}throw new Error('Wait limit reached; provider job is preserved, do not resubmit');
}
await action('chat','zai-org-glm-5-2','Suggest a concise launch headline and a one-sentence value proposition, without invented users or endorsements.');
await action('directions','zai-org-glm-5-2','Explore three directions.');
await action('storyboard','zai-org-glm-5-2','Plan a short film.');
const image=await action('image','flux-2-pro','A polished sculptural cobalt-blue flower made of soft translucent glass, elegant folded petals, pale icy-blue background, diffused studio lighting, restrained editorial composition, subtle shadow, large breathing room. No letters, words, typography or watermark.');
const edit=await action('edit','firered-image-edit','Preserve the flower shape and composition. Change only the material to luminous satin blue with subtle silver reflections. Keep a pale blue background. No text.',image.result!);
const video=await action('video','kling-v3-turbo-standard-image-to-video','A nearly still shot: very gentle, slow camera push-in. The metal flower remains rigid and unchanged. No opening or reshaping. No cuts. Keep the entire original subject in frame. No typography anywhere.',edit.result!);
const p=await db.project(pid,owner);p.shots=p.shots.map((s,i)=>({...s,assetId:i===1?video.result!:i===2?edit.result!:image.result!,caption:['An idea is a beginning.','Make room for your next idea.','Ideas bloom here.'][i]}));await db.save(p);
const film=await action('render','local','');
console.log(JSON.stringify({projectId:pid,film:film.result,protectedUSD:await db.protectedMicros()/1e6}));

await fs.mkdir(path.join(DATA,'exports'),{recursive:true});await fs.writeFile(path.join(DATA,'exports','bluebloom-launch-pack.zip'),await exportPack(db,pid,owner));
