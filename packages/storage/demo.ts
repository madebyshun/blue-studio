import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import {store,uid,now,assetDir} from './db';
import {rootDir,DATA} from './config';
import type {Asset,Project} from '../domain/types';

// Only this reviewed, synthetic BlueBloom fixture is importable; never an arbitrary owner/project.
export async function demoAvailable(){try{await fs.access(path.join(rootDir(),'output/bluebloom-launch-pack.zip'));return true;}catch{return false;}}
export async function importDemo(owner:string){
 const db=store();
 const marker=JSON.parse(await fs.readFile(path.join(DATA,'workflow-demo.json'),'utf8'));
 const source=db.project(marker.projectId,'bluebloom-launch-demo');
 const zip=await JSZip.loadAsync(await fs.readFile(path.join(rootDir(),'output/bluebloom-launch-pack.zip')));
 const meta=JSON.parse(await zip.file('assets.json')!.async('string')) as Asset[];
 const ids=new Map(meta.map(a=>[a.id,uid()]));
 const p:Project={...source,id:uid(),owner,title:'Blue Studio · Venice launch demo',createdAt:now(),updatedAt:now(),sample:false,directions:source.directions.map(d=>({...d,id:uid()})),shots:source.shots.map(s=>({...s,id:uid(),assetId:s.assetId?ids.get(s.assetId):undefined})),messages:source.messages.map(m=>({...m,id:uid()}))};
 const assets:Asset[]=[];const created:string[]=[];
 try{
  for(const a of meta){const original=db.asset(a.id,source.owner);if(original.projectId!==source.id)throw new Error('Invalid demo source');const id=ids.get(a.id)!;const ext=original.kind==='image'?'png':'mp4',filename=id+'.'+ext;const bytes=await zip.file(a.id+'.'+ext)?.async('nodebuffer');if(!bytes)throw new Error('Demo media missing');await fs.writeFile(path.join(/* turbopackIgnore: true */ assetDir(),filename),bytes,{mode:0o600});created.push(filename);assets.push({...original,id,owner,projectId:p.id,filename,parentId:a.parentId?ids.get(a.parentId)||null:null,createdAt:now(),label:a.kind==='video'?'Flower motion · Venice':a.parentId?'Satin blue · edited version':'Sculptural blue · original'});}
  const film=await zip.file('bluebloom-launch-demo.mp4')?.async('nodebuffer');if(!film)throw new Error('Demo film missing');const filmId=uid(),filename=filmId+'.mp4';await fs.writeFile(path.join(/* turbopackIgnore: true */ assetDir(),filename),film,{mode:0o600});created.push(filename);assets.push({id:filmId,owner,projectId:p.id,parentId:null,kind:'video',filename,mime:'video/mp4',label:'Launch film · 15 seconds',createdAt:now(),sample:false,prompt:'Reviewed three-scene launch film',model:'Local render · Venice source media'});
  db.db.exec('BEGIN IMMEDIATE');try{db.save(p);for(const asset of assets)db.addAsset(asset);db.db.exec('COMMIT');}catch(e){db.db.exec('ROLLBACK');throw e;}
  return p;
 }catch(e){for(const file of created)await fs.unlink(path.join(/* turbopackIgnore: true */ assetDir(),file)).catch(()=>{});throw e;}
}
