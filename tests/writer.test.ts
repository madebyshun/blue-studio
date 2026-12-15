import test from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../packages/storage/db';
import {recordUsage,usageByDay,usageByModel,usageTotals} from '../packages/storage/usage';
import {WriterOff,brandInput,draftBrand,draftInput,draftPost,pickReferences} from '../packages/agents/writer';

const env={...process.env};
Object.assign(process.env,{VENICE_API_KEY:'mock',VENICE_TEXT_MODEL:'txt',BLUE_STUDIO_BUDGET_USD:'5',BLUE_STUDIO_WRITER_DAILY_USD:'0.25',BLUE_STUDIO_WRITER_PER_DAY:'40'});
test.after(()=>{process.env=env;});
const news='We just raised $4M to build the calm inbox. Led by Northwind.';
const input=(extra:object={})=>draftInput.parse({news,brand:{name:'Kite',color:'#0f3d2e'},...extra});
const reserved=async(db:Store)=>(await db.db.all('SELECT reserved,state FROM ledger') as {reserved:number;state:string}[]).map(r=>({reserved:Number(r.reserved),state:String(r.state)}));
/** Venice, mocked: a text model at $1 and $4 per million tokens, and whatever reply the test wants. */
function venice(t:test.TestContext,reply:()=>Response){
  const sent:any[]=[];
  t.mock.method(globalThis,'fetch',async(input:string,init?:RequestInit)=>{
    const u=new URL(input);assert.equal(u.hostname,'api.venice.ai');
    if(u.searchParams.get('type'))return Response.json({data:u.searchParams.get('type')==='text'?[{id:'txt',type:'text',model_spec:{name:'Text One',privacy:'private',pricing:{input:{usd:1},output:{usd:4}}}}]:[]});
    sent.push(JSON.parse(String(init!.body)));return reply();
  });
  return sent;
}
const says=(content:object|string,usage:object|null={prompt_tokens:500,completion_tokens:100})=>()=>Response.json({choices:[{message:{content:typeof content==='string'?content:JSON.stringify(content)}}],...(usage?{usage}:{})});

test('Venice writes a post from the news, and the call is reserved, settled and counted',async t=>{
  const db=new Store(':memory:'),sent=venice(t,says({kind:'funding',layout:'ledger',style:'night',headline:'Kite raises $4M for the calm inbox',figure:'$4M',points:['Led by Northwind']}));
  const {post,by}=await draftPost(input(),'acct-1',db);
  assert.equal(post.headline,'Kite raises $4M for the calm inbox');assert.equal(post.figure,'$4M');assert.equal(post.brand.name,'Kite');assert.equal(post.brand.style,'night');assert.equal(post.layout,'ledger');
  assert.deepEqual(by,{provider:'Venice',model:'Text One',privacy:'private',input_tokens:500,output_tokens:100});
  // The request carries the news as data, asks for no web search, and is not stored by Venice.
  assert.equal(sent.length,1);assert.equal(sent[0].model,'txt');assert.equal(sent[0].store,false);assert.equal(sent[0].venice_parameters.enable_web_search,'off');
  assert.match(sent[0].messages[0].content,/Use only facts found in the news/);assert.ok(sent[0].messages[1].content.includes(news));
  // 500 tokens in at $1 and 100 out at $4 per million is $0.0009: the reservation is lowered to that.
  assert.deepEqual(await reserved(db),[{reserved:900,state:'settled'}]);
  const total=await usageTotals(db);
  assert.equal(total.calls,1);assert.equal(total.tokens,600);assert.equal(total.inputTokens,500);assert.equal(total.images,0);assert.equal(total.models,1);
  // Nothing of the sentence itself is kept in the count.
  assert.ok(!JSON.stringify(await db.db.all('SELECT * FROM venice_usage')).includes('Northwind'));
});

test('a draft with a number the user never gave is refused, and still counted as spent',async t=>{
  const db=new Store(':memory:');
  venice(t,says({kind:'funding',headline:'Kite raises $40M',figure:'$40M'}));
  await assert.rejects(draftPost(input(),'acct-1',db),(e:unknown)=>e instanceof WriterOff&&e.why==='answer');
  // The model gets one chance to correct itself, so two calls were made and both are counted.
  assert.equal((await usageTotals(db)).calls,2);assert.equal((await reserved(db))[0].state,'settled');
});

test('a reply that is not the asked-for JSON is refused',async t=>{
  const db=new Store(':memory:');
  venice(t,says('Sure! Here is your post: Kite raises money'));
  await assert.rejects(draftPost(input(),'acct-1',db),(e:unknown)=>e instanceof WriterOff&&e.why==='answer');
});

test('when Venice says no, the reservation is given back and nothing is counted',async t=>{
  const db=new Store(':memory:');
  venice(t,()=>new Response(null,{status:400}));
  await assert.rejects(draftPost(input(),'acct-1',db),(e:unknown)=>e instanceof WriterOff&&e.why==='provider');
  assert.equal((await reserved(db))[0].state,'released');assert.equal((await usageTotals(db)).calls,0);assert.equal(await db.protectedMicros(),0);
});

test('an unclear outcome keeps its reservation, and missing token counts settle at the full reserve',async t=>{
  const db=new Store(':memory:');
  venice(t,()=>new Response(null,{status:503}));
  await assert.rejects(draftPost(input(),'acct-1',db),(e:unknown)=>e instanceof WriterOff&&e.why==='provider');
  assert.equal((await reserved(db))[0].state,'protected');assert.ok(await db.protectedMicros()>0);
  const other=new Store(':memory:');
  t.mock.restoreAll();venice(t,says({kind:'launch',headline:'The calm inbox is here'},null));
  await draftPost(input(),'acct-1',other);
  assert.ok((await reserved(other))[0].reserved>900);assert.equal((await usageTotals(other)).tokens,0);
});

test('a reference fixes the structure, and limits stop the writer before Venice is called',async t=>{
  const db=new Store(':memory:'),sent=venice(t,says({kind:'update',layout:'giant',style:'paper',headline:'The calm inbox, built with $4M'}));
  const {REFERENCES}=await import('../packages/agents/references');
  const ref=REFERENCES[0],{post}=await draftPost(input({reference_id:ref.id}),'acct-2',db);
  assert.equal(post.layout,ref.start.layout);assert.equal(post.brand.style,ref.start.style);
  assert.match(sent[0].messages[1].content,/Keep the kind, layout and style/);
  // One account may only draft so many times a day.
  process.env.BLUE_STUDIO_WRITER_PER_DAY='1';
  await assert.rejects(draftPost(input(),'acct-2',db),(e:unknown)=>e instanceof WriterOff&&e.why==='busy');
  process.env.BLUE_STUDIO_WRITER_PER_DAY='40';
  // The day's allowance for all drafts together.
  process.env.BLUE_STUDIO_WRITER_DAILY_USD='0';
  await assert.rejects(draftPost(input(),'acct-3',db),(e:unknown)=>e instanceof WriterOff&&e.why==='daily');
  process.env.BLUE_STUDIO_WRITER_DAILY_USD='0.25';
  // The shared budget.
  process.env.BLUE_STUDIO_BUDGET_USD='0';
  await assert.rejects(draftPost(input(),'acct-3',db),(e:unknown)=>e instanceof WriterOff&&e.why==='budget');
  process.env.BLUE_STUDIO_BUDGET_USD='5';
  assert.equal(sent.length,1);
  delete process.env.VENICE_API_KEY;
  await assert.rejects(draftPost(input(),'acct-3',db),(e:unknown)=>e instanceof WriterOff&&e.why==='off');
  process.env.VENICE_API_KEY='mock';
});

test('the usage count holds numbers and model names, never a prompt',async ()=>{
  const db=new Store(':memory:');
  assert.deepEqual([(await usageTotals(db)).calls,(await usageTotals(db)).since],[0,null]);
  await recordUsage(db,{kind:'image',purpose:'image',model:'img',units:3,micros:90000});
  await recordUsage(db,{kind:'edit',purpose:'edit',model:'ed',units:1,micros:42000});await recordUsage(db,{kind:'video',purpose:'video',model:'vid',units:1,micros:600000});
  await recordUsage(db,{kind:'text',purpose:'chat',model:'txt',units:1,micros:9000});
  const total=await usageTotals(db);
  assert.deepEqual([total.calls,total.images,total.edits,total.videos,total.tokens,total.models],[4,3,1,1,0,4]);
  assert.match(total.since!,/^\d{4}-\d\d-\d\dT/);
  assert.deepEqual(Object.keys((await db.db.all('SELECT * FROM venice_usage'))[0]).sort(),['at','id','input_tokens','kind','micros','model','output_tokens','owner','purpose','units']);
  await recordUsage(db,{kind:'image',purpose:'image',model:'img',units:2});
  assert.equal((await usageTotals(db)).images,5);assert.equal((await usageTotals(db)).calls,5);
});

test('Venice drafts a brand identity, keeps the user’s color, and may not invent numbers',async t=>{
  const db=new Store(':memory:'),about='We deliver fresh pasta kits to home cooks in Lisbon, every Friday.';
  const sent=venice(t,says({line:'Fresh pasta for Lisbon, every Friday',mark:'sunset',face:'round',cover:'arcs',back:'paper',color:'#aa3311',why:'Warm and local.'}));
  const kept=await draftBrand(brandInput.parse({name:'Massa',about,color:'#0F3D2E',competitor_colors:['#ff0000']}),'acct-9',db);
  assert.deepEqual([kept.identity.name,kept.identity.color,kept.identity.mark,kept.identity.face,kept.identity.cover,kept.identity.back,kept.identity.line],['Massa','#0f3d2e','sunset','round','arcs','paper','Fresh pasta for Lisbon, every Friday']);
  assert.equal(kept.why,'Warm and local.');assert.equal(kept.by.provider,'Venice');
  assert.ok(sent[0].messages[1].content.includes('competitor_colors'));
  // With no color from the user, the model's proposal is used.
  assert.equal((await draftBrand(brandInput.parse({name:'Massa',about}),'acct-9',db)).identity.color,'#aa3311');
  t.mock.restoreAll();venice(t,says({line:'Pasta for 10,000 homes',mark:'sunset',face:'round',cover:'arcs'}));
  await assert.rejects(draftBrand(brandInput.parse({name:'Massa',about}),'acct-9',db),(e:unknown)=>e instanceof WriterOff&&e.why==='answer');
  t.mock.restoreAll();venice(t,says({line:'Fresh pasta',mark:'not-a-mark',face:'round',cover:'arcs'}));
  await assert.rejects(draftBrand(brandInput.parse({name:'Massa',about}),'acct-9',db),(e:unknown)=>e instanceof WriterOff&&e.why==='answer');
  assert.equal((await usageTotals(db)).calls,6);
});

test('a draft that breaks a limit is sent back once with the reason, and the corrected one is used',async t=>{
  const db=new Store(':memory:'),about='We deliver fresh pasta kits to home cooks in Lisbon, every Friday.';
  const replies=[{line:'Fresh pasta kits for Lisbon home cooks, delivered every Friday, with love.',mark:'slices',face:'round',cover:'weave'},{line:'Fresh pasta for Lisbon, every Friday',mark:'slices',face:'round',cover:'weave'}];
  const sent=venice(t,()=>says(replies[Math.min(sent.length-1,1)])());
  const made=await draftBrand(brandInput.parse({name:'Massa',about}),'acct-4',db);
  assert.equal(made.identity.line,'Fresh pasta for Lisbon, every Friday');
  assert.equal(sent.length,2);assert.match(sent[1].messages[1].content,/It was not accepted: line: /);
  // Tokens of both calls are reported.
  assert.deepEqual([made.by.input_tokens,made.by.output_tokens],[1000,200]);assert.equal((await usageTotals(db)).calls,2);
});

test('Venice orders references for a brief, and ids it invents are dropped',async t=>{
  const db=new Store(':memory:'),{PICTURED}=await import('../packages/agents/references'),pool=PICTURED.slice(0,6);
  const sent=venice(t,says({picks:[{id:pool[3].id,why:'Same single number.'},{id:'99999999999999',why:'Made up.'},{id:pool[0].id,why:'Same calm layout.'},{id:pool[3].id,why:'Again.'}]}));
  const {picks,by}=await pickReferences('A funding post with one big number',pool,'acct-7',db);
  assert.deepEqual(picks.map(p=>[p.r.id,p.why]),[[pool[3].id,'Same single number.'],[pool[0].id,'Same calm layout.']]);
  assert.equal(by.model,'Text One');
  // Only notes about the candidates are sent, never pictures.
  assert.ok(!sent[0].messages[1].content.includes('pbs.twimg.com'));
  t.mock.restoreAll();venice(t,says({picks:[{id:'99999999999999',why:'Made up.'}]}));
  await assert.rejects(pickReferences('A funding post',pool,'acct-7',db),(e:unknown)=>e instanceof WriterOff&&e.why==='answer');
});

test('usage is reported by day with empty days filled in, and by model',async ()=>{
  const db=new Store(':memory:');
  await recordUsage(db,{kind:'image',purpose:'image',model:'img',units:1});
  // Counted on the day it happened; the report fills in the days with nothing.
  await db.db.run("UPDATE venice_usage SET at='2026-12-10T08:01:00.000Z'");
  const days=await usageByDay(db,5,new Date('2026-12-12T20:00:00Z'));
  assert.deepEqual(days.map(d=>[d.day,d.images,d.upscales]),[['2026-12-08',0,0],['2026-12-09',0,0],['2026-12-10',1,0],['2026-12-11',0,0],['2026-12-12',0,0]]);
  await recordUsage(db,{kind:'upscale',purpose:'upscale',model:'up',units:1});await recordUsage(db,{kind:'text',purpose:'draft_post',model:'txt',inputTokens:300,outputTokens:50,units:1});
  assert.equal((await usageTotals(db)).upscales,1);
  const by=await usageByModel(db);
  assert.deepEqual(by.map(m=>[m.model,m.kind,m.calls,m.units,m.tokens]).sort(),[['img','image',1,1,0],['txt','text',1,1,350],['up','upscale',1,1,0]]);
});
test('a style the user chose is kept, and the brand name is not printed twice',async t=>{
  const db=new Store(':memory:');venice(t,says({kind:'launch',layout:'quiet',style:'night',headline:'The calm inbox is here',label:'kite'}));
  const given=(await draftPost(draftInput.parse({news,brand:{name:'Kite',style:'grid'}}),undefined,db)).post,open=(await draftPost(input(),undefined,db)).post;
  assert.equal(given.brand.style,'grid');assert.equal(open.brand.style,'night');assert.equal(given.label,undefined);
});
test('a number is only set beside the label when it is a version',async t=>{
  const db=new Store(':memory:'),make=async(figure:string,kind='launch')=>{t.mock.restoreAll();venice(t,says({kind,layout:'card',headline:'The calm inbox is here',label:'Beta',figure}));return (await draftPost(draftInput.parse({news:'Kite v2.4 is in beta for 200 teams.',brand:{name:'Kite'}}),undefined,db)).post.figure;};
  assert.equal(await make('200'),undefined);assert.equal(await make('v2.4','update'),'v2.4');assert.equal(await make('200','metric'),'200');
});
