import JSZip from 'jszip';
import fs from 'node:fs/promises';
import path from 'node:path';
import {assetDir,type Store} from './db';
export async function exportPack(db:Store,id:string,owner:string){
 const p=await db.project(id,owner),assets=await db.assets(id,owner),zip=new JSZip();let bytes=0;
 zip.file('brief.md',`# ${p.title}\n\n${p.brief}\n\nAudience: ${p.audience}\nTone: ${p.tone}\nColors: ${p.colors}`);
 zip.file('storyboard.json',JSON.stringify(p.shots,null,2));zip.file('directions.json',JSON.stringify(p.directions,null,2));
 zip.file('copy.txt',p.messages.filter(m=>m.role==='assistant').map(m=>m.content).join('\n\n'));
 zip.file('assets.json',JSON.stringify(assets.map(({id,parentId,kind,label,sample,model,prompt})=>({id,parentId,kind,label,sample,model,prompt})),null,2));
 async function add(name:string,filename:string){const file=path.join(assetDir(),filename);bytes+=(await fs.stat(file)).size;if(bytes>128*1024*1024)throw new Error('Pack exceeds 128 MB; download assets individually');zip.file(name,await fs.readFile(file));}
 for(const a of assets)await add(`${a.sample?'sample-':''}${a.id}.${a.filename.split('.').pop()}`,a.filename);
 const renders=await db.db.all("SELECT result FROM jobs WHERE project_id=? AND owner=? AND kind='render' AND state='ready' ORDER BY created DESC LIMIT 4",id,owner) as {result:string}[];
 for(const r of renders)if(/^[a-f0-9]{32}\.mp4$/.test(r.result))await add('film-'+r.result,r.result);
 return zip.generateAsync({type:'nodebuffer'});
}
