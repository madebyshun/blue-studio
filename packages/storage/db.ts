import { randomBytes } from 'node:crypto';import fs from 'node:fs';import path from 'node:path';
import type { Project,Asset,Job,Kind } from '../domain/types';import { DATA,budgetMicros } from './config';import { memoryDb,openDb,type Db,type Row } from './sql';
export const uid=()=>randomBytes(16).toString('hex');export const now=()=>new Date().toISOString();
const toJob=(r:Row):Job=>({id:String(r.id),owner:String(r.owner),projectId:String(r.project_id),kind:r.kind as Kind,model:String(r.model),state:r.state as Job['state'],params:JSON.parse(String(r.params)),capMicros:Number(r.cap),providerId:r.provider_id as string|null,result:r.result as string|null,error:r.error as string|null,createdAt:String(r.created),updatedAt:String(r.updated)});
/** Projects, files, quotes, jobs and the ledger. Every method talks to Postgres, so every method is async. */
export class Store {
 readonly db:Db;
 /** Pass a database, or ':memory:' for a fresh one that lives only in memory (tests). With nothing, the database of this process. */
 constructor(db:Db|':memory:'=openDb()){this.db=db===':memory:'?memoryDb():db;}
 async projects(owner:string):Promise<Project[]>{return (await this.db.all<{payload:string}>('SELECT payload FROM projects WHERE owner=?',owner)).map(r=>JSON.parse(r.payload) as Project).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
 async project(id:string,owner:string):Promise<Project>{const r=await this.db.get<{payload:string}>('SELECT payload FROM projects WHERE id=? AND owner=?',id,owner);if(!r)throw new Error('Project not found');return JSON.parse(r.payload);}
 async save(p:Project){const existing=await this.db.get<{owner:string}>('SELECT owner FROM projects WHERE id=?',p.id);if(existing&&existing.owner!==p.owner)throw new Error('Project not found');p.updatedAt=now();await this.db.run('INSERT INTO projects VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload WHERE projects.owner=excluded.owner',p.id,p.owner,JSON.stringify(p));return p;}
 async assets(projectId:string,owner:string):Promise<Asset[]>{await this.project(projectId,owner);return (await this.db.all<{payload:string}>('SELECT payload FROM assets WHERE project_id=? AND owner=?',projectId,owner)).map(r=>JSON.parse(r.payload) as Asset).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
 async asset(id:string,owner:string):Promise<Asset>{const r=await this.db.get<{payload:string}>('SELECT payload FROM assets WHERE id=? AND owner=?',id,owner);if(!r)throw new Error('Asset not found');return JSON.parse(r.payload);}
 async assetOwner(id:string){return (await this.db.get<{owner:string}>('SELECT owner FROM assets WHERE id=?',id))?.owner;}
 async removeAsset(id:string,owner:string){const a=await this.asset(id,owner);if((await this.jobs(owner)).some(j=>['queued','submitting','processing'].includes(j.state)&&j.params.assetId===id))throw new Error('A running creation still uses this file.');await this.db.run('DELETE FROM assets WHERE id=? AND owner=?',id,owner);return a;}
 async addAsset(a:Asset){await this.project(a.projectId,a.owner);await this.db.run('INSERT INTO assets VALUES(?,?,?,?)',a.id,a.owner,a.projectId,JSON.stringify(a));return a;}
 async quote(owner:string,pid:string,kind:Kind,model:string,params:Record<string,unknown>,cap:number){await this.project(pid,owner);if(!Number.isSafeInteger(cap)||cap<0)throw new Error('Invalid cost');const id=uid(),expires=Date.now()+5*60_000;await this.db.run('INSERT INTO quotes VALUES(?,?,?,?,?,?,?,?,NULL)',id,owner,pid,kind,model,JSON.stringify(params),cap,expires);return {id,capMicros:cap,expiresAt:new Date(expires).toISOString(),kind,model};}
 /**
  * Reserved spend that no purchase covers: what the operator's own trial budget is carrying.
  * An account's paid credit is counted as used first, so a paying customer is not stopped by the trial cap.
  * Pass an owner and an amount to ask what it would be after that owner reserves that much more.
  */
 async exposureMicros(owner?:string,extra=0){
  const paid=new Map((await this.db.all<{account:string;v:number}>('SELECT account,SUM(micros) v FROM purchases GROUP BY account')).map(r=>[r.account,Number(r.v)]));
  if(!paid.size)return await this.protectedMicros()+extra;
  const spent=await this.db.all<{owner:string;v:number}>("SELECT s.owner AS owner,SUM(l.reserved) v FROM ledger l JOIN spend s ON s.job_id=l.job_id WHERE l.state!='released' GROUP BY s.owner");
  let covered=0,seen=false;
  for(const r of spent){const more=r.owner===owner?extra:0;if(r.owner===owner)seen=true;covered+=Math.min(Number(r.v)+more,paid.get(r.owner)??0);}
  if(owner&&!seen)covered+=Math.min(extra,paid.get(owner)??0);
  return await this.protectedMicros()+extra-covered;
 }
 async protectedMicros(){return Number((await this.db.get<{value:number}>("SELECT COALESCE(SUM(reserved),0) AS value FROM ledger WHERE state!='released'"))!.value);}
 // Kept apart from jobs, so deleting a project never hands back credit already used.
 async spentMicros(owner:string){return Number((await this.db.get<{value:number}>("SELECT COALESCE(SUM(l.reserved),0) AS value FROM ledger l JOIN spend s ON s.job_id=l.job_id WHERE s.owner=? AND l.state!='released'",owner))!.value);}
 /** Turns a quote into a queued job and reserves its cost. The budget and the owner's credits are checked inside the same transaction that reserves. */
 async approve(quoteId:string,owner:string,limit=budgetMicros(),ownerLimit?:number):Promise<Job>{
  if(!Number.isSafeInteger(limit)||limit<0)throw new Error('Invalid budget limit');limit=Math.min(limit,budgetMicros());
  return this.db.tx(async()=>{
   const q=await this.db.get<{project_id:string;kind:Kind;model:string;params:string;cap:number;expires:number;used_job:string|null}>('SELECT * FROM quotes WHERE id=? AND owner=?',quoteId,owner);
   if(!q)throw new Error('Quote not found');
   if(q.used_job)return this.job(q.used_job,owner);
   if(Number(q.expires)<Date.now())throw new Error('Quote expired; review a new estimate');
   await this.project(q.project_id,owner);const cap=Number(q.cap);
   if(await this.exposureMicros(owner,cap)>limit)throw new Error('The trial budget limit would be exceeded');
   if(ownerLimit!==undefined&&await this.spentMicros(owner)+cap>ownerLimit)throw new Error('Not enough credits left for this');
   const id=uid(),at=now();
   await this.db.run('INSERT INTO jobs VALUES(?,?,?,?,?,?,?,?,NULL,NULL,NULL,?,?)',id,owner,q.project_id,q.kind,q.model,'queued',q.params,cap,at,at);
   await this.db.run('INSERT INTO ledger VALUES(?,?,?)',id,cap,'reserved');
   await this.db.run('INSERT INTO spend VALUES(?,?)',id,owner);
   await this.db.run('UPDATE quotes SET used_job=? WHERE id=?',id,quoteId);
   return this.job(id,owner);
  });
 }
 async job(id:string,owner?:string):Promise<Job>{const r=owner?await this.db.get('SELECT * FROM jobs WHERE id=? AND owner=?',id,owner):await this.db.get('SELECT * FROM jobs WHERE id=?',id);if(!r)throw new Error('Job not found');return toJob(r);}
 async jobs(owner:string):Promise<Job[]>{return (await this.db.all('SELECT * FROM jobs WHERE owner=? ORDER BY created DESC LIMIT 80',owner)).map(toJob);}
 /** Hands the oldest queued job to one worker. Two workers asking at once never get the same job. */
 async claim():Promise<Job|null>{return this.db.tx(async()=>{const r=await this.db.get<{id:string}>("SELECT id FROM jobs WHERE state='queued' ORDER BY created LIMIT 1");if(!r)return null;await this.db.run("UPDATE jobs SET state='submitting',updated=? WHERE id=? AND state='queued'",now(),r.id);return this.job(r.id);});}
 async updateJob(id:string,state:Job['state'],patch:{providerId?:string;result?:string;error?:string}={}){const current=await this.job(id);const allowed:Record<Job['state'],Job['state'][]>= {queued:['submitting','failed'],submitting:['processing','ready','failed','unknown'],processing:['ready','failed','unknown'],unknown:['processing','ready','failed'],ready:[],failed:[]};if(current.state!==state&&!allowed[current.state].includes(state))throw new Error('Invalid job transition');if(state==='processing'&&!(patch.providerId||current.providerId))throw new Error('Provider ID required for processing');const changed=await this.db.run('UPDATE jobs SET state=?,provider_id=COALESCE(?,provider_id),result=COALESCE(?,result),error=?,updated=? WHERE id=? AND state=?',state,patch.providerId??null,patch.result??null,patch.error??null,now(),id,current.state);if(changed.changes!==1)throw new Error('Job changed concurrently; reload before updating');if(state==='ready')await this.db.run("UPDATE ledger SET state='protected' WHERE job_id=?",id);}
 async release(id:string){if((await this.job(id)).state!=='failed')throw new Error('Only confirmed failed jobs can release budget');await this.db.run("UPDATE ledger SET state='released' WHERE job_id=?",id);}
 /** Stops a job that no worker has picked up yet and returns its reserve. Anything already sent to the provider is left alone. */
 async cancel(id:string,owner:string):Promise<Job>{return this.db.tx(async()=>{const job=await this.job(id,owner);if(job.state!=='queued')throw new Error('Too late to cancel');await this.db.run("UPDATE jobs SET state='failed',error=?,updated=? WHERE id=? AND state='queued'",'Cancelled before it started.',now(),id);await this.db.run("UPDATE ledger SET state='released' WHERE job_id=?",id);return this.job(id,owner);});}
 async processing():Promise<Job[]>{return (await this.db.all("SELECT * FROM jobs WHERE state='processing'")).map(toJob);}
 /** Marks submissions that never came back as unknown, so they are checked before any retry. olderThanMs leaves alone what another worker may still be sending. */
 async recoverInterrupted(olderThanMs=0){await this.db.run("UPDATE jobs SET state='unknown',error='The worker stopped after submission began. Reconcile before trying again.',updated=? WHERE state='submitting' AND updated<=?",now(),new Date(Date.now()-olderThanMs).toISOString());}
 async deleteProject(id:string,owner:string){return this.db.tx(async()=>{await this.project(id,owner);const active=Number((await this.db.get<{n:number}>("SELECT COUNT(*) n FROM jobs WHERE project_id=? AND owner=? AND state IN ('queued','submitting','processing','unknown')",id,owner))!.n)>0;if(active)throw new Error('Resolve active or uncertain jobs before deleting this project');const assets=await this.assets(id,owner);const renders=(await this.db.all<{result:string}>("SELECT result FROM jobs WHERE project_id=? AND owner=? AND kind='render' AND state='ready'",id,owner)).map(r=>r.result).filter(r=>/^[a-f0-9]{32}\.mp4$/.test(r));await this.db.run('DELETE FROM assets WHERE project_id=? AND owner=?',id,owner);await this.db.run('DELETE FROM projects WHERE id=? AND owner=?',id,owner);await this.db.run('DELETE FROM quotes WHERE project_id=? AND owner=?',id,owner);await this.db.run('DELETE FROM jobs WHERE project_id=? AND owner=?',id,owner);return {assets,renders};});}
}
// One per process, also across the reloads of a development server, so a local database is never opened twice.
const shared=globalThis as {blewStore?:Store};
export function store(){return shared.blewStore??=new Store();}
export function assetDir(){const d=path.join(DATA,'media');fs.mkdirSync(d,{recursive:true,mode:0o700});return d;}
