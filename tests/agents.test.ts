import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import sharp from 'sharp';
import {NextRequest} from 'next/server';
import {dispatch as POST} from '../packages/agents/mcp';
import {Store} from '../packages/storage/db';
import {checkout,services,prepare,settings} from '../packages/agents/checkout';
import {brief,pack,sample} from '../packages/agents/pack';
import {TASTE_PRESETS} from '../packages/domain/taste';
const url='http://localhost/api/v1/pack';
const payer='0x'+'1'.repeat(40);
const request=(token='',body:unknown=sample)=>new Request(url,{method:'POST',body:JSON.stringify(body),headers:{'payment-signature':token}});
test('all presets produce three rasterizable standalone files',async()=>{
  for(const t of TASTE_PRESETS){
    const result=pack({...sample,preset:t.id,brand:'R&D'});
    assert.equal(result.files.length,3);
    for(const file of result.files){
      assert.ok(file.svg.includes('R&amp;D'));
      const {info}=await sharp(Buffer.from(file.svg)).resize(100).png().toBuffer({resolveWithObject:true});
      assert.equal(info.width,100);
    }
  }
});
test('10k generated inputs preserve the SVG boundary',()=>{
  fc.assert(fc.property(fc.string({maxLength:60}),headline=>{
    const parsed=brief.safeParse({...sample,headline});
    if(parsed.success)assert.doesNotMatch(pack(parsed.data).files[0].svg,/<script|<foreignObject|javascript:|<iframe/i);
  }),{numRuns:10000,seed:84532});
  for(const change of [{headline:'<svg>'},{detail:'  '},{color:'url(x)'},{preset:'missing'},{price:0}]){
    assert.throws(()=>pack({...sample,...change}));
  }
});
test('MCP discovery, handshake, call, invalid JSON shapes and streaming limit',async()=>{
  const call=(body:unknown)=>POST(new NextRequest(url,{method:'POST',body:JSON.stringify(body)}));
  for(const data of [null,[],42,'a'.repeat(10000)])assert.equal((await call(data)).status,400);
  assert.equal((await call({method:'notifications/initialized'})).status,202);
  const tools=(await (await call({method:'tools/list',id:1})).json()).result.tools;
  assert.ok(tools.some((t:{name:string})=>t.name==='create_post'));
  const result=await (await call({method:'tools/call',id:2,params:{name:'preview_social_pack',arguments:sample}})).json();
  assert.deepEqual(JSON.parse(result.result.content[0].text),pack(sample));
});
async function fixture(failure=''){
  const db=new Store(':memory:');
  let runs=0,settles=0;
  const svc:typeof services={
    store:()=>db,settings:()=>({buyer:failure==='buyer'?'0x'+'4'.repeat(40):payer,model:'demo',payTo:'0x'+'2'.repeat(40)}),
    prepare:async()=>({capMicros:failure==='budget'?5000001:40000,run:async()=>{
      runs++;
      if(failure==='provider')throw Error();
      return {art:{motif:'wave',caption:'Demo'},photo:Buffer.from('test')};
    }}),
    facilitate:async step=>{
      if(step==='verify')return {isValid:failure!=='verify',payer};
      settles++;
      if(failure==='timeout')throw Error();
      return {payer,success:true,network:failure==='network'?'eip155:8453':'eip155:84532',transaction:'0x'+'1'.repeat(64)};
    }
  };
  const quote=await checkout(request(),svc);
  assert.equal(quote.status,402);
  const {resource,accepts}=await quote.json();
  const sign=(amount='250000')=>Buffer.from(JSON.stringify({x402Version:2,resource,accepted:{...accepts[0],amount},payload:{signature:'demo',authorization:{from:payer,nonce:'0x'+'3'.repeat(64)}}})).toString('base64');
  const submit=(body:unknown=sample,amount?:string)=>checkout(request(sign(amount),body),svc);
  return {submit,stats:async ()=>[runs,settles,await db.protectedMicros()]};
}
test('100 simultaneous retries settle once, exact replay succeeds, changed brief fails',async()=>{
  const {submit,stats}=await fixture();
  assert.equal((await submit(sample,'1')).status,402);
  const batch=await Promise.all(Array.from({length:100},()=>submit()));
  assert.ok(batch.some(r=>r.status===200));
  assert.ok(batch.every(r=>[200,409].includes(r.status)));
  const replay=await submit();
  assert.ok(replay.headers.get('payment-response'));
  assert.equal((await replay.json()).files.length,3);
  assert.equal((await submit({...sample,brand:'other'})).status,409);
  assert.deepEqual(await stats(),[1,1,40000]);
});
for(const failure of ['buyer','verify','budget','provider','timeout','network']){
  test('fails closed on '+failure,async()=>{
    const {submit,stats}=await fixture(failure);
    for(let i=0;i<3;i++)assert.ok(!(await submit()).ok);
    assert.deepEqual(await stats(),['buyer','verify','budget'].includes(failure)?[0,0,0]:[1,failure==='provider'?0:1,40000]);
  });
}
test('mainnet disabled even with credentials',()=>{
  const prev=process.env.BASE_NETWORK;
  try{process.env.BASE_NETWORK='base';assert.equal(settings(),null);}
  finally{if(prev===undefined)delete process.env.BASE_NETWORK;else process.env.BASE_NETWORK=prev;}
});
test('Venice catalog, chat and image pipeline with offline fixtures',async t=>{
  const photo=await sharp({create:{width:64,height:64,channels:3,background:'blue'}}).png().toBuffer();
  const env=process.env;
  process.env={...env,VENICE_API_KEY:'mock',VENICE_IMAGE_MODEL:'fixture',VENICE_EDIT_MODEL:'fixture'};
  const paths:string[]=[];
  try{
    t.mock.method(globalThis,'fetch',async(input:string,options:RequestInit)=>{
      const u=new URL(input);
      assert.equal(u.hostname,'api.venice.ai');
      paths.push(u.pathname);
      const type=u.searchParams.get('type');
      if(type)return Response.json({data:[{type,id:'fixture',model_spec:{pricing:{input:{usd:1},output:{usd:1},generation:{usd:.04},inpaint:{usd:.04}}}}]});
      if(u.pathname.endsWith('/chat/completions'))return Response.json({choices:[{message:{content:'{"motif":"wave","caption":"hello"}'}}]});
      if(u.pathname.endsWith('/image/multi-edit')){
        const body=JSON.parse(String(options.body));
        assert.ok(body.images[0].startsWith('data:image/jpeg;base64,'));
        assert.equal(body.aspect_ratio,'3:2');
      }
      return Response.json({images:[photo.toString('base64')]});
    });
    const task=await prepare(sample,'fixture');
    const {art,photo:jpg}=await task.run();
    assert.equal((await sharp(jpg).metadata()).format,'jpeg');
    assert.equal(paths.at(-1),'/api/v1/image/generate');
    assert.ok(pack(sample,art,jpg).files.every(f=>f.svg.includes('data:image/jpeg')));
    const edit=await prepare({...sample,reference:'pace'},'fixture');
    const result=await edit.run();
    assert.equal(paths.at(-1),'/api/v1/image/multi-edit');
    assert.equal((await sharp(result.photo).metadata()).width,1440);
  }finally{process.env=env;}
});

import {pilot} from '../packages/agents/pilot';
test('pilot counts independent paid repeats between 24h and 168h only',()=>{
  const start=Date.UTC(2026,11,1);
  const row=(n:number,h:number,agentId='one')=>({agentId,orderId:String(n),tx:'0x'+n.toString(16).padStart(64,'0'),
    network:'eip155:8453',at:new Date(start+h*3600000).toISOString(),status:'settled',usdcMicros:250000,delivered:true,internal:false});
  const now=start+200*3600000;
  for(const h of [0,23,24,168,169]){
    assert.equal(pilot([row(2,h),row(1,0)],now).retained,Number(h>=24&&h<=168));
  }
  assert.throws(()=>pilot([row(1,0),row(1,24)],now));
  const data=[row(1,0),{...row(2,30),network:'eip155:84532'},{...row(3,30),internal:true},
    {...row(4,30),status:'refunded'},{...row(5,30),delivered:false},row(6,32,'two')];
  assert.equal(pilot(data,now).retained,0);
  assert.equal(pilot(data,now).deliveredUsdcMicros,500000);
});
test('follow-up maintains the same brand settings',async()=>{
  const call=(origin:string)=>POST(new NextRequest(url,{method:'POST',headers:{origin},body:JSON.stringify({
    jsonrpc:'2.0',method:'tools/call',id:1,params:{name:'plan_next_release',arguments:sample}})}));
  const plan=JSON.parse((await (await call('http://localhost')).json()).result.content[0].text);
  assert.equal(plan.arguments.brand,sample.brand);
  assert.equal(plan.arguments.color,'#0047FF');
});
test('art direction search pairs each reference with a real, decodable image',async()=>{
 for(const [query,ids] of [['citrus',['drink']],['headphones',['audio']],['handbag',['bag']],['',['drink','audio','bag','pace','dew','arch']]] as const){
   const req=new NextRequest(url,{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_art_directions',arguments:{query}}})});
   const blocks=(await (await POST(req)).json()).result.content;
   assert.equal(blocks.length,2*ids.length);
   for(const [i,id] of ids.entries()){
     assert.equal(JSON.parse(blocks[2*i].text).id,id);
     assert.equal((await sharp(Buffer.from(blocks[2*i+1].data,'base64')).metadata()).width,300);
   }
 }
});
import {collection,searchDirections,styleDNA} from '../packages/agents/directions';
import {example} from '../packages/agents/editorial';
test('reference search supports campaign briefs and Vietnamese',()=>{
 for(const [q,id] of [['chụp mỹ phẩm ánh sáng xanh lá','dew'],['giày chạy bộ','pace'],['kiến trúc bảo tàng','arch'],['red handbag','bag']]){
   assert.equal(searchDirections(q)[0].id,id);
 }
 assert.deepEqual(searchDirections('nonexistent'),[]);
});
test('all commercial studies rasterize with embedded media and portable brand settings',async()=>{
 for(const {id} of collection){
   const b=example(id);
   assert.ok(styleDNA(id).palette.length>=3);
   const r=pack(b);
   assert.equal(pack({...b,...r.brand,headline:'Round two'}).brand.reference,id);
   for(const f of r.files){
     assert.ok(f.svg.includes('data:image/jpeg;base64,'));
     const info=await sharp(Buffer.from(f.svg)).resize(120).png().toBuffer();
     assert.ok(info.length>2000);
   }
 }
 assert.throws(()=>pack({...sample,reference:'private'}));
});
test('order handoff carries the reference without claiming payment',async()=>{
 const req=new NextRequest(url,{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:9,method:'tools/call',params:{name:'prepare_campaign_order',arguments:example('dew')}})});
 const order=JSON.parse((await (await POST(req)).json()).result.content[0].text);
 assert.equal(order.request.body.reference,'dew');
 assert.equal(order.livePayments,false);
 assert.equal(order.network,'eip155:84532');
 assert.equal(order.operation,'reference edit');
});
import {deliver,campaign} from '../packages/agents/deliverables';
test('commercial kit exports are specific to each role and safe for spreadsheet apps',()=>{
 const b=example('drink'),i=campaign('drink');
 const design=deliver(b,i,'Designer'),deck=deliver(b,i,'Agency'),marketing=deliver(b,{...i,audience:'=SUM(A1:A3)'},'Marketer');
 assert.ok(design.docs['Palette.css'].includes(b.color!));
 assert.equal(deck.docs['Client-presentation.html'].split('<section>').length,6);
 assert.ok(deck.docs['Handoff.txt'].includes(i.cta));
 assert.ok(marketing.docs['Calendar.csv'].includes("'=SUM"));
 assert.equal(marketing.ads.length,2);
 assert.equal([...marketing.ads[1].svg.matchAll(/<text [^>]*>(.*?)<\/text>/g)].slice(2).map(m=>m[1]).join(' '),i.alternative);
 assert.ok(marketing.ads[0].svg.includes(i.cta));
});
test('removed campaign references cannot be loaded',()=>{
 for(const reference of ['machine','field','press'])assert.throws(()=>pack({...sample,reference}));
 assert.ok(pack(sample).files.every(f=>!f.svg.includes('<ellipse')));
 for(const [term,id] of [['túi xách','bag'],['tai nghe','audio'],['đồ uống','drink']])assert.equal(searchDirections(term)[0].id,id);
});
test('mismatched test quote fails before generation on initial submission',async()=>{
 const {submit,stats}=await fixture();
 assert.equal((await submit({...sample,brand:'other'})).status,402);
 assert.deepEqual(await stats(),[0,0,0]);
 const r=await submit();
 assert.equal(r.status,200);
 const out=await r.json();
 assert.equal(out.delivery,'testnet');
 assert.equal(out.nextRelease.name,'plan_next_release');
 assert.match(out.briefDigest,/^[a-f0-9]{64}$/);
});
