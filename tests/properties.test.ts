import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import {Store,uid,now} from '../packages/storage/db';
import {imageBody,estimate} from '../packages/venice/client';
import type {Project} from '../packages/domain/types';
const seed=20261204;
function setup(){const db=new Store(':memory:');const p:Project={id:uid(),owner:'alice',title:'Property project',brief:'test',audience:'creators',tone:'fresh',colors:'#2463EB',format:'1:1',createdAt:now(),updatedAt:now(),directions:[],shots:[],messages:[],sample:false};db.save(p);return {db,p};}
test('property: arbitrary approvals never exceed the ceiling; duplicates never charge twice',()=>{
 fc.assert(fc.property(fc.array(fc.integer({min:0,max:6_000_000}),{maxLength:60}),caps=>{const {db,p}=setup();try{let total=0;for(const cap of caps){const q=db.quote('alice',p.id,'image','m',{},cap);if(total+cap<=5e6){const j=db.approve(q.id,'alice',5e6);assert.equal(db.approve(q.id,'alice',5e6).id,j.id);total+=cap;}else assert.throws(()=>db.approve(q.id,'alice',5e6));assert.equal(db.protectedMicros(),total);assert.ok(total<=5e6);}}finally{db.db.close();}}),{seed,numRuns:300});
});
test('property: arbitrary job transitions cannot restart terminal jobs or free uncertain charges',()=>{
 fc.assert(fc.property(fc.array(fc.constantFrom('claim','unknown','ready','failed','release','recover','restart'),{maxLength:70}),actions=>{const {db,p}=setup();try{const q=db.quote('alice',p.id,'chat','m',{},1234),j=db.approve(q.id,'alice');let terminal:string|null=null;for(const a of actions){try{if(a==='claim')db.claim();else if(a==='recover')db.recoverInterrupted();else if(a==='release')db.release(j.id);else db.updateJob(j.id,a==='restart'?'queued':a);}catch{}const current=db.job(j.id);if(terminal)assert.equal(current.state,terminal);if(['ready','failed'].includes(current.state))terminal=current.state;if(current.state!=='failed')assert.equal(db.protectedMicros(),1234);assert.ok(db.protectedMicros()===1234||db.protectedMicros()===0);}}finally{db.db.close();}}),{seed,numRuns:500});
});
test('property: owner substitutions cannot read, overwrite or approve another workspace',()=>{
 fc.assert(fc.property(fc.string({minLength:1,maxLength:40}).filter(s=>s!=='alice'),owner=>{const {db,p}=setup();try{const q=db.quote('alice',p.id,'chat','m',{},1);assert.throws(()=>db.project(p.id,owner));assert.throws(()=>db.save({...p,owner,title:'stolen'}));assert.throws(()=>db.approve(q.id,owner));assert.equal(db.project(p.id,'alice').title,p.title);assert.equal(db.protectedMicros(),0);}finally{db.db.close();}}),{seed,numRuns:300});
});
test('property: crash recovery preserves every reserved charge and never requeues submission',()=>{
 fc.assert(fc.property(fc.integer({min:0,max:5_000_000}),cap=>{const {db,p}=setup();try{const q=db.quote('alice',p.id,'image','m',{},cap),j=db.approve(q.id,'alice');db.claim();db.recoverInterrupted();db.recoverInterrupted();assert.equal(db.job(j.id).state,'unknown');assert.equal(db.claim(),null);assert.equal(db.protectedMicros(),cap);assert.throws(()=>db.release(j.id));assert.throws(()=>db.deleteProject(p.id,'alice'));}finally{db.db.close();}}),{seed,numRuns:300});
});
test('property: generated image dimensions, variants and metadata are bounded for all prompts',()=>{
 fc.assert(fc.property(fc.string({maxLength:200}),fc.constantFrom('1:1','9:16','16:9'),(prompt,ratio)=>{const body=imageBody({id:'m',type:'image'},prompt,ratio);assert.equal(body.variants,1);assert.equal(body.embed_exif_metadata,false);assert.equal(body.enhance_prompt,false);assert.ok(body.width!*body.height!<=2_000_000&&Math.max(body.width!,body.height!)<=1280);assert.equal(body.format,'png');}),{seed,numRuns:500});
});
test('property: image price reserves are rounded up and monotonic',async()=>{
 await fc.assert(fc.asyncProperty(fc.integer({min:1,max:450_000}),async price=>{const usd=price/1e6;const q=await estimate('image',{id:'m',type:'image',model_spec:{pricing:{generation:{usd}}}},{});assert.ok(q.capMicros>=price);assert.equal(q.capMicros,Math.ceil(usd*1.05*1e6));}),{seed,numRuns:500});
});

test('exhaustive state-edge check: all 36 state pairs follow the declared transition contract',()=>{
 const states=['queued','submitting','processing','unknown','ready','failed'] as const;
 const allowed:Record<string,string[]>={queued:['submitting','failed'],submitting:['processing','ready','failed','unknown'],processing:['ready','failed','unknown'],unknown:['processing','ready','failed'],ready:[],failed:[]};
 for(const from of states)for(const to of states){const {db,p}=setup();try{const q=db.quote('alice',p.id,'video','m',{},1),j=db.approve(q.id,'alice');db.db.prepare('UPDATE jobs SET state=?,provider_id=? WHERE id=?').run(from,'provider-1',j.id);if(from===to||allowed[from].includes(to)){db.updateJob(j.id,to);assert.equal(db.job(j.id).state,to);}else{assert.throws(()=>db.updateJob(j.id,to));assert.equal(db.job(j.id).state,from);}}finally{db.db.close();}}
});
