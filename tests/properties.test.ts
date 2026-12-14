import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import {Store,uid,now} from '../packages/storage/db';
import {imageBody,estimate} from '../packages/venice/client';
import type {Project} from '../packages/domain/types';
const seed=20261204;
async function setup(){const db=new Store(':memory:');const p:Project={id:uid(),owner:'alice',title:'Property project',brief:'test',audience:'creators',tone:'fresh',colors:'#2463EB',format:'1:1',createdAt:now(),updatedAt:now(),directions:[],shots:[],messages:[],sample:false};await db.save(p);return {db,p};}
test('property: arbitrary approvals never exceed the ceiling; duplicates never charge twice',async()=>{
 await fc.assert(fc.asyncProperty(fc.array(fc.integer({min:0,max:6_000_000}),{maxLength:60}),async caps=>{const {db,p}=await setup();try{let total=0;for(const cap of caps){const q=await db.quote('alice',p.id,'image','m',{},cap);if(total+cap<=5e6){const j=await db.approve(q.id,'alice',5e6);assert.equal((await db.approve(q.id,'alice',5e6)).id,j.id);total+=cap;}else await assert.rejects(()=>db.approve(q.id,'alice',5e6));assert.equal(await db.protectedMicros(),total);assert.ok(total<=5e6);}}finally{await db.db.close();}}),{seed,numRuns:300});
});
test('property: arbitrary job transitions cannot restart terminal jobs or free uncertain charges',async()=>{
 await fc.assert(fc.asyncProperty(fc.array(fc.constantFrom('claim','unknown','ready','failed','release','recover','restart'),{maxLength:70}),async actions=>{const {db,p}=await setup();try{const q=await db.quote('alice',p.id,'chat','m',{},1234),j=await db.approve(q.id,'alice');let terminal:string|null=null;for(const a of actions){try{if(a==='claim')await db.claim();else if(a==='recover')await db.recoverInterrupted();else if(a==='release')await db.release(j.id);else await db.updateJob(j.id,a==='restart'?'queued':a);}catch{}const current=await db.job(j.id);if(terminal)assert.equal(current.state,terminal);if(['ready','failed'].includes(current.state))terminal=current.state;if(current.state!=='failed')assert.equal(await db.protectedMicros(),1234);assert.ok(await db.protectedMicros()===1234||await db.protectedMicros()===0);}}finally{await db.db.close();}}),{seed,numRuns:500});
});
test('property: owner substitutions cannot read, overwrite or approve another workspace',async()=>{
 await fc.assert(fc.asyncProperty(fc.string({minLength:1,maxLength:40}).filter(s=>s!=='alice'),async owner=>{const {db,p}=await setup();try{const q=await db.quote('alice',p.id,'chat','m',{},1);await assert.rejects(()=>db.project(p.id,owner));await assert.rejects(()=>db.save({...p,owner,title:'stolen'}));await assert.rejects(()=>db.approve(q.id,owner));assert.equal((await db.project(p.id,'alice')).title,p.title);assert.equal(await db.protectedMicros(),0);}finally{await db.db.close();}}),{seed,numRuns:300});
});
test('property: crash recovery preserves every reserved charge and never requeues submission',async()=>{
 await fc.assert(fc.asyncProperty(fc.integer({min:0,max:5_000_000}),async cap=>{const {db,p}=await setup();try{const q=await db.quote('alice',p.id,'image','m',{},cap),j=await db.approve(q.id,'alice');await db.claim();await db.recoverInterrupted();await db.recoverInterrupted();assert.equal((await db.job(j.id)).state,'unknown');assert.equal(await db.claim(),null);assert.equal(await db.protectedMicros(),cap);await assert.rejects(()=>db.release(j.id));await assert.rejects(()=>db.deleteProject(p.id,'alice'));}finally{await db.db.close();}}),{seed,numRuns:300});
});
test('property: generated image dimensions, variants and metadata are bounded for all prompts',async()=>{
 await fc.assert(fc.asyncProperty(fc.string({maxLength:200}),fc.constantFrom('1:1','9:16','16:9'),(prompt,ratio)=>{const body=imageBody({id:'m',type:'image'},prompt,ratio);assert.equal(body.variants,1);assert.equal(body.embed_exif_metadata,false);assert.equal(body.enhance_prompt,false);assert.ok(body.width!*body.height!<=2_000_000&&Math.max(body.width!,body.height!)<=1280);assert.equal(body.format,'png');}),{seed,numRuns:500});
});
test('property: image price reserves are rounded up and monotonic',async()=>{
 await fc.assert(fc.asyncProperty(fc.integer({min:1,max:450_000}),async price=>{const usd=price/1e6;const q=await estimate('image',{id:'m',type:'image',model_spec:{pricing:{generation:{usd}}}},{});assert.ok(q.capMicros>=price);assert.equal(q.capMicros,Math.ceil(usd*1.05*1e6));}),{seed,numRuns:500});
});

test('exhaustive state-edge check: all 36 state pairs follow the declared transition contract',async ()=>{
 const states=['queued','submitting','processing','unknown','ready','failed'] as const;
 const allowed:Record<string,string[]>={queued:['submitting','failed'],submitting:['processing','ready','failed','unknown'],processing:['ready','failed','unknown'],unknown:['processing','ready','failed'],ready:[],failed:[]};
 for(const from of states)for(const to of states){const {db,p}=await setup();try{const q=await db.quote('alice',p.id,'video','m',{},1),j=await db.approve(q.id,'alice');await db.db.run('UPDATE jobs SET state=?,provider_id=? WHERE id=?',from,'provider-1',j.id);if(from===to||allowed[from].includes(to)){await db.updateJob(j.id,to);assert.equal((await db.job(j.id)).state,to);}else{await assert.rejects(()=>db.updateJob(j.id,to));assert.equal((await db.job(j.id)).state,from);}}finally{await db.db.close();}}
});
