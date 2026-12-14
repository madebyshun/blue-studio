import {test} from 'node:test';
import assert from 'node:assert/strict';
import {explore,layout,proposals,tokens} from '../packages/agents/director';
import {example} from '../packages/agents/editorial';
import {direct} from '../packages/agents/venice-director';
import {Store} from '../packages/storage/db';
import {deliver,campaign} from '../packages/agents/deliverables';
const b=example('drink');
test('creative directions preserve margins, contrast and separation in 9000 layouts',()=>{
 for(let seed=0;seed<1000;seed++){
  const options=explore(b,'Design a summer picnic',seed);
  assert.equal(new Set(options.map(o=>o.edge)).size,3);
  for(const c of options)for(const [w,h] of [[1200,630],[1080,1080],[1080,1920]]){
   const {box:r,panel:p,contrastRatio}=layout(b,c,w,h);
   assert.ok(contrastRatio>=4.5);
   assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=w&&r.y+r.h<=h);
   assert.ok(r.x+r.w<=p.x||r.y+r.h<=p.y||p.x+p.w<=r.x||p.y+p.h<=r.y);
  }
 }
});
test('reject untrusted scene values, duplicate directions and HTML injection',()=>{
 const ideas=explore(b,'',2);
 assert.equal(proposals.safeParse(ideas.map(()=>ideas[0])).success,false);
 assert.equal(proposals.safeParse(ideas.map(c=>({...c,paper:'url(file)'}))).success,false);
 const r=deliver({...b,fact:'<img src=x>',composition:{...ideas[0],art:'<script>'}},campaign('drink'),'Agency');
 assert.doesNotMatch(r.docs['Client-presentation.html'],/<script>|<img src=x>/);
 assert.equal(tokens('#fce391','#ffffff').scale.length,10);
});
test('quote only, altered brief, simultaneous approvals, failure reconciliation',async()=>{
 const s=new Store(':memory:');let n=0;
 const svc={enabled:()=>true,store:()=>s,prepare:async()=>({model:'test',privacy:'test',capMicros:1000,run:async()=>{n++;throw Error();}})};
 const call=(fields={},origin='http://localhost')=>direct(new Request('http://localhost/api/v1/director',{method:'POST',headers:{host:'localhost',origin},body:JSON.stringify({operation:'concepts',brief:b,notes:'',audience:'',cta:'Shop',role:'Agency',...fields})}),svc);
 assert.equal((await call({},'https://fake.example')).status,403);
 const {approval}=await (await call()).json();assert.ok(approval);
 assert.equal((await call({approval,notes:'changed'})).status,409);
 assert.equal(n,0);
 const replies=await Promise.all(Array.from({length:10},()=>call({approval})));
 assert.equal(replies.filter(r=>r.status===503).length,1);
 assert.equal(n,1);assert.equal(await s.protectedMicros(),1000);
});
