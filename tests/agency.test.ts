import {test} from 'node:test';
import assert from 'node:assert/strict';
import {agencyPlan,critic,repair,reviewPacket,reviewSchema,demoResearch,evidence} from '../packages/agents/agency';
import {example} from '../packages/agents/editorial';
import {campaign} from '../packages/agents/deliverables';
import {Store} from '../packages/storage/db';
import {direct} from '../packages/agents/venice-director';
const b={...example('drink'),fact:'Sparkling yuzu sold in a six-pack.'};
const data={brief:b,...campaign('drink'),role:'Agency',rivals:demoResearch};
test('agency plan separates facts and observations, ranks all candidates without auto-approval',()=>{
 const r=agencyPlan(data);
 assert.equal(r.ranked.length,3);
 assert.equal(r.stage,'selection');
 assert.equal(r.recommended,r.ranked[0].index);
 assert.equal(r.review.status,'pending');
 assert.equal(r.research.suggested,null);
 assert.equal(agencyPlan({...data,brief:example('drink')}).stage,'brief');
 assert.equal(agencyPlan({...data,rivals:[]}).stage,'research');
 assert.ok(agencyPlan({...data,rivals:[{...demoResearch[0],color:'#ffffff'}]}).research.suggested);
});
test('reject unsafe competitor links and malformed review replies',()=>{
 for(const source of ['javascript:alert(1)','https://user:pass@invalid.com','file:///etc/passwd','https://'])assert.ok(!evidence.safeParse({...demoResearch[0],source}).success);
 assert.throws(()=>reviewPacket('f'.repeat(64),['" onclick="']));
 assert.throws(()=>reviewSchema.parse({version:1,proof:'a'.repeat(64),answers:['yes']}));
 const packet=reviewPacket('a'.repeat(64),Array(3).fill('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E'));
 assert.ok(!packet.includes(data.audience)&&!packet.includes(b.fact));
 assert.equal(packet.match(/<textarea/g)?.length,5);
});
test('automatic readability adjustment never drops the measured score or changes art instructions',()=>{
 const intent=campaign('drink');
 for(const c of agencyPlan(data).ranked){
  const repaired=repair(b,intent,c.idea);
  assert.equal(repaired.art,c.idea.art);
  assert.ok(critic(b,repaired,intent).rank>=c.rank);
 }
});
test('a second independent quote cannot retry an unresolved identical provider request',async()=>{
 const s=new Store(':memory:');let runs=0;
 const svc={enabled:()=>true,store:()=>s,prepare:async()=>({model:'test',privacy:'test',capMicros:1000,run:async()=>{runs++;throw Error();}})};
 const post=(approval?:string)=>direct(new Request('http://localhost/api/v1/director',{method:'POST',headers:{host:'localhost',origin:'http://localhost'},body:JSON.stringify({approval,operation:'concepts',brief:b,notes:'',audience:'',cta:'Buy',role:'Agency',rivals:demoResearch})}),svc);
 const q1=await (await post()).json(),q2=await (await post()).json();
 assert.equal((await post(q1.approval)).status,503);
 assert.equal((await post(q2.approval)).status,409);
 assert.equal(runs,1);assert.equal(await s.protectedMicros(),1000);
});

import {dispatch} from '../packages/agents/mcp';
async function call(name:string,args:unknown){
 const response=await dispatch(new Request('http://localhost/api/v1/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})}));
 const body=await response.json();
 return body.error||JSON.parse(body.result.content[0].text);
}
test('MCP screens ten layouts and preserves the selected brief through compact and full render',async()=>{
 const plan=await call('run_agency',data);
 assert.equal(plan.exploration.tested,10);
 assert.equal(plan.ranked.length,3);
 assert.equal(plan.recommended,plan.ranked[0].index);
 assert.equal(new Set(plan.ranked.map((v:any)=>v.idea.art)).size,3);
 const p=plan.ranked[0].preview;
 const small=await call(p.name,p.arguments);
 assert.equal(small.files.length,3);
 assert.ok(!JSON.stringify(small).includes('base64'));
 assert.equal(small.render.arguments.fact,b.fact);
 const full=await call(small.render.name,small.render.arguments);
 assert.ok(full.files.every((f:any)=>f.svg.includes('<svg')));
 assert.deepEqual(full.brand.composition,plan.ranked[0].idea);
});
test('MCP rejects missing lock source and collapses fully locked duplicates',async()=>{
 const composition=(await call('direct_campaign',{brief:b})).ideas[0].composition;
 const locks=['paper','font','edge','align','inset','scale','share','art'];
 for(const name of ['direct_campaign','run_agency']){
  const input=name==='direct_campaign'?{brief:b}:data;
  assert.equal((await call(name,{...input,locks})).code,-32602);
  const r=await call(name,{...input,brief:{...b,composition},locks});
  const list=r.ideas||r.ranked;
  assert.equal(list.length,1);
  const c=list[0].composition||list[0].idea;
  for(const k of locks)assert.equal(c[k],composition[k]);
 }
});

import {workspace} from '../packages/agents/handoff';
test('short agency prompt returns three proofs and a valid handoff',async()=>{
 const post=()=>dispatch(new Request('http://localhost:3206/api/v1/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'run_agency',arguments:{brand:'YUZU',prompt:'summer sparkling yuzu drink'}}})}));
 const data=await (await post()).json();
 const [content,...images]=data.result.content;
 assert.equal(images.length,3);
 for(const block of images){assert.equal(block.mimeType,'image/jpeg');assert.equal(Buffer.from(block.data,'base64')[0],255);}
 const r=JSON.parse(content.text);
 assert.ok(r.defaults.includes('headline'));
 assert.equal(data.result.structuredContent.brand,"YUZU");
 assert.ok(workspace.safeParse(r.handoff).success);
 r.handoff.input.brief.composition.art='Changed';
 assert.ok(!workspace.safeParse(r.handoff).success);
});
test('short prompt rejects unknown categories and preserves supplied brand claims',async()=>{
 assert.equal((await call('run_agency',{brand:'Y',prompt:'xyzzy'})).code,-32602);
 const r=await call('run_agency',{brand:'B',prompt:'quảng cáo tai nghe',fact:'Model A01',inline:false});
 assert.equal(r.handoff.input.brief.reference,'audio');
 assert.equal(r.handoff.input.brief.fact,'Model A01');
});
test('earlier tools stay callable but hidden, with a three-format visual handoff without motion or checkout',async()=>{
 const post=async(method:string,params={})=>(await (await dispatch(new Request('http://localhost/',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}))).json()).result;
 const {tools}=await post('tools/list');
 assert.ok(!tools.some((t:any)=>t.name==='run_agency'));
 const r=await call('run_agency',{brand:'YUZU',prompt:'sparkling beverage',inline:false});
 assert.equal(r.motion,undefined);
 const proof=r.ranked[1].proof;
 const result=await post('tools/call',proof);
 assert.deepEqual(result.structuredContent.placements.map((f:any)=>[f.width,f.height]),[[1200,630],[1080,1080],[1080,1920]]);
 assert.equal(result.content.length,4);
 const sharp=(await import('sharp')).default;
 for(const [i,view] of ['landscape','square','story'].entries()){
  const single=await post('tools/call',{...proof,arguments:{...proof.arguments,view}});
  assert.equal(single.content.length,2);
  assert.ok(single.content[1].data===result.content[i+1].data);
  const meta=await sharp(Buffer.from(single.content[1].data,'base64')).metadata();
  assert.deepEqual([meta.width,meta.height],[[800,420],[800,800],[450,800]][i]);
 }
});
test('identity interview without references, skips known answers and invalidates stale approval',async()=>{
 const run=(intake:object)=>call('run_agency',{intake});
 assert.equal((await run({})).field,'business');
 assert.equal((await run({language:'en',answers:{business:'Bakery',name:'skip'}})).field,'customer');
 const answers={business:'Tiệm bánh',name:'Mây & Mơ',customer:'Gia đình',difference:'skip',personality:'ấm áp',use:'Hộp bánh',constraints:'skip'};
 const review=await run({answers});
 assert.equal(review.stage,'confirm');
 const approved=review.afterConfirmation.arguments.intake;
 const draft=await run(approved);
 assert.equal(draft.boards.length,3);
 assert.ok((await run({...approved,choice:'A'})).boards[0].svg.includes('Mây &amp; Mơ'));
 assert.equal((await run({...approved,answers:{...answers,name:'Mưa'}})).stage,'confirm');
});

import {identity} from '../packages/agents/identity';
test('Bếp Mơ keeps the fermentation time and changes symbol and application across sectors',()=>{
 const b={business:'Tiệm bánh mì',difference:'Ủ bột 24 giờ',use:'Túi giấy',constraints:'Không dùng màu vàng',personality:'Ấm áp'};
 const food=identity(b,'Bếp Mơ',true);
 assert.equal(food[0].svg.match(/rotate\(/g)?.length,24);
 assert.equal(new Set(food.map(f=>f.svg)).size,3);
 const ledger=identity({...b,business:'Dịch vụ kế toán',use:'Ứng dụng',constraints:'Không dùng xanh'},'Bếp Mơ',true);
 food.forEach((f,i)=>{
  assert.notEqual(f.svg,ledger[i].svg);
  assert.notEqual(f.board,ledger[i].board);
  assert.doesNotMatch(f.board,/#ffdf90|#ffff00/i);
  assert.doesNotMatch(ledger[i].board,/#123f34|#1737ab/i);
 });
 assert.ok(identity({...b,constraints:'tránh màu đỏ'},'Bếp Mơ',true).every(f=>f.ink!=='#941e21'));
});
