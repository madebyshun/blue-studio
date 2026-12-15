import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {NETWORK,PRICE,USDC,sellPost,services,settings} from '../packages/agents/shop';
import {WriterOff,draftInput} from '../packages/agents/writer';
import {post} from '../packages/agents/posts';
import {Store} from '../packages/storage/db';
import {methods} from '../packages/platform/payments';

const SHOP='0x'+'2'.repeat(40),BUYER='0x'+'a1'.repeat(20),TX='0x'+'7'.repeat(64),START=Date.UTC(2026,11,15);
const news={news:'Calm Inbox now drafts replies. It is in beta for 200 teams.',brand:{name:'Calm Inbox',color:'#0d47ff'},sizes:['wide']};
const made={post:post.parse({kind:'launch',layout:'quiet',headline:'Calm Inbox now drafts replies',brand:{name:'Calm Inbox'}}),by:{provider:'Venice' as const,model:'test',privacy:'private',input_tokens:1,output_tokens:1}};
type Answer=Record<string,unknown>;
/** A shop with a payment service, a chain and a writer that do what the test says, and a list of what was asked of them in order. */
function shop(o:{verify?:()=>Answer;settle?:()=>Answer;chain?:()=>string|undefined;write?:()=>typeof made}={}){
  const did:string[]=[],db=new Store(':memory:'),clock={now:START};
  const svc:typeof services={settings:()=>({payTo:SHOP}),store:()=>db,now:()=>clock.now,
    facilitate:async(step)=>{did.push(step);return step==='verify'?(o.verify??(()=>({isValid:true,payer:BUYER})))():(o.settle??(()=>({success:true,payer:BUYER,network:NETWORK,transaction:TX})))();},
    paidOnChain:async()=>{did.push('chain');return o.chain?.();},
    write:async()=>{did.push('write');return (o.write??(()=>made))();}};
  const buy=(body:unknown=news,header?:string)=>sellPost(new Request('http://localhost/api/v1/buy/post',{method:'POST',headers:{host:'localhost',...(header?{'payment-signature':header}:{})},body:JSON.stringify(body)}),svc);
  return {did,db,clock,buy,o};
}
const pay=(change:{accepted?:object;auth?:object}={},nonce='3')=>Buffer.from(JSON.stringify({x402Version:2,
  accepted:{scheme:'exact',network:NETWORK,amount:String(PRICE),asset:USDC,payTo:SHOP,maxTimeoutSeconds:300,extra:{name:'USDC',version:'2'},...change.accepted},
  payload:{signature:'0x'+'1'.repeat(130),authorization:{from:BUYER,to:SHOP,value:String(PRICE),validAfter:'0',validBefore:String(START/1000+300),nonce:'0x'+nonce.repeat(64),...change.auth}}})).toString('base64');
const decode=(s:string|null)=>JSON.parse(Buffer.from(s!,'base64').toString());

test('selling posts is off until the operator opens it, and only ever takes test money',()=>{
  const on={BLUE_STUDIO_SELL_POSTS:'test',BLUE_STUDIO_SELL_PAY_TO:SHOP,VENICE_TEXT_MODEL:'m'},key=process.env.VENICE_API_KEY;
  try{
    process.env.VENICE_API_KEY='k';
    assert.deepEqual(settings(on),{payTo:SHOP});
    for(const off of [{},{...on,BLUE_STUDIO_SELL_POSTS:''},{...on,BLUE_STUDIO_SELL_POSTS:'live'},{...on,BLUE_STUDIO_SELL_PAY_TO:''},{...on,BLUE_STUDIO_SELL_PAY_TO:'0x'+'0'.repeat(40)},{...on,BLUE_STUDIO_SELL_PAY_TO:'0x12'},{...on,VENICE_TEXT_MODEL:''}])assert.equal(settings(off),undefined);
    assert.equal(settings({...on,BLUE_STUDIO_SELL_PAY_TO:'',BASE_USDC_PAY_TO:SHOP}),undefined);
  }finally{if(key===undefined)delete process.env.VENICE_API_KEY;else process.env.VENICE_API_KEY=key;}
  assert.equal(NETWORK,'eip155:84532');
  assert.equal(methods(on).usdc,undefined,'the trial must not switch on the sale of credits');
});
test('closed, it answers without a price',async()=>{
  const r=await sellPost(new Request('http://localhost/api/v1/buy/post',{method:'POST',headers:{host:'localhost'},body:'{}'}),{...services,settings:()=>undefined});
  assert.equal(r.status,404);assert.equal(r.headers.get('payment-required'),null);
});
test('the price can be read without paying, with everything a directory needs, small enough for a header',async()=>{
  const {buy,did}=shop();
  for(const body of [{},news,{news:'short',brand:{name:'A'}}]){
    const r=await buy(body),told=decode(r.headers.get('payment-required'));
    assert.equal(r.status,402);assert.deepEqual(await r.json(),told);
    assert.ok(r.headers.get('payment-required')!.length<6000,'a buyer sends this back in its own header');
    assert.equal(told.x402Version,2);assert.equal(told.accepts.length,1);assert.equal(told.accepts[0].amount,'50000');assert.equal(told.accepts[0].payTo,SHOP);
    assert.equal(told.resource.url,'http://localhost/api/v1/buy/post');
    for(const tag of [told.resource.serviceName,...told.resource.tags])assert.match(tag,/^[\x20-\x7e]{1,32}$/);
    assert.ok(told.resource.tags.length<=5);
    const {info,schema}=told.extensions.bazaar;
    assert.equal(info.input.method,'POST');assert.ok(draftInput.safeParse(info.input.body).success,'the example has to work');
    // The short description of the fields may not drift away from what the server takes.
    assert.deepEqual(Object.keys(schema.properties.input.properties.body.properties).sort(),Object.keys(draftInput.shape).sort());
  }
  assert.match((await (await buy({news:'short',brand:{name:'A'}})).json()).error,/before you pay: news/);
  assert.deepEqual(did,[]);
});
test('one payment buys one finished post: checked, made, then charged',async()=>{
  const {buy,did}=shop(),r=await buy(news,pay()),out=await r.json();
  assert.equal(r.status,200);assert.deepEqual(did,['verify','write','settle']);
  assert.equal(decode(r.headers.get('payment-response')).transaction,TX);
  assert.equal(out.post.headline,made.post.headline);assert.equal(out.files.length,1);assert.equal(out.trial,true);
  const meta=await sharp(Buffer.from(out.files[0].png_base64,'base64')).metadata();
  assert.deepEqual([meta.format,meta.width,meta.height],['png',1200,630]);assert.ok(out.files[0].svg.startsWith('<svg'));
  // The answer got lost: the same request gives the same post and charges nothing.
  const again=await buy(news,pay());
  assert.equal(again.status,200);assert.deepEqual(await again.json(),out);assert.deepEqual(did,['verify','write','settle']);
  const other=await buy({...news,news:'Something else entirely happened today.'},pay());
  assert.equal(other.status,409);assert.deepEqual(did,['verify','write','settle']);
});
test('a hundred copies of one paid request are written once and charged once',async()=>{
  const {buy,did}=shop(),all=await Promise.all(Array.from({length:100},()=>buy(news,pay())));
  assert.ok(all.some(r=>r.status===200));assert.ok(all.every(r=>r.status===200||r.status===409));
  assert.equal(did.filter(d=>d==='write').length,1);assert.equal(did.filter(d=>d==='settle').length,1);
});
test('a payment for another price, address, network or coin is turned away before anyone is asked',async()=>{
  const {buy,did}=shop();
  for(const bad of [{accepted:{amount:'1'}},{accepted:{payTo:BUYER}},{accepted:{network:'eip155:8453'}},{accepted:{asset:BUYER}},{accepted:{scheme:'upto'}},{auth:{value:'1'}},{auth:{to:BUYER}}])assert.equal((await buy(news,pay(bad))).status,402);
  for(const junk of ['x','e30=',pay({auth:{nonce:'0x1'}}),pay({auth:{from:'me'}})])assert.equal((await buy(news,junk)).status,400);
  assert.equal((await buy({news:'short',brand:{name:'A'}},pay())).status,400);
  assert.equal((await buy(news,pay({auth:{validBefore:String(START/1000+60)}}))).status,402);
  assert.deepEqual(did,[]);
});
test('a payment that does not check out gets no post',async()=>{
  for(const verify of [()=>({isValid:false,invalidReason:'insufficient_funds'}),()=>({isValid:true,payer:SHOP}),()=>({})]){
    const {buy,did}=shop({verify}),r=await buy(news,pay());assert.equal(r.status,402);assert.deepEqual(did,['verify']);
  }
  const {buy,did}=shop({verify:()=>{throw new Error();}}),r=await buy(news,pay());
  assert.equal(r.status,503);assert.equal((await r.json()).charged,false);assert.deepEqual(did,['verify']);
});
test('a post that could not be written is not charged, and the same payment still works',async()=>{
  const s=shop({write:()=>{throw new WriterOff('answer');}}),r=await s.buy(news,pay());
  assert.equal(r.status,422);assert.equal((await r.json()).charged,false);assert.deepEqual(s.did,['verify','write']);
  s.o.write=undefined;
  assert.equal((await s.buy(news,pay())).status,200);assert.equal(s.did.filter(d=>d==='settle').length,1);
});
test('a refused payment gets the reason and never the post',async()=>{
  const {buy}=shop({settle:()=>({success:false,errorReason:'insufficient_funds',transaction:'',network:NETWORK,payer:BUYER})}),r=await buy(news,pay()),text=await r.text();
  assert.equal(r.status,402);assert.equal(decode(r.headers.get('payment-response')).success,false);
  assert.equal(JSON.parse(text).post,undefined);assert.ok(!text.includes('iVBOR'),'no picture leaves with a refusal');
});
test('when it is unclear whether the money moved, the chain decides before anything is tried again',async()=>{
  const lost=()=>{throw new Error('timeout');};
  for(const settle of [lost,()=>({success:false,errorReason:'settlement_pending',transaction:TX}),()=>({success:true,payer:BUYER,network:'eip155:8453',transaction:TX}),()=>({success:true,payer:SHOP,network:NETWORK,transaction:TX})]){
    const s=shop({settle}),r=await s.buy(news,pay());
    assert.equal(r.status,503);assert.equal((await r.json()).error,'payment_unconfirmed');
    // It did go through: the post is handed over and nothing is charged again.
    s.o.chain=()=>TX;
    const second=await s.buy(news,pay());
    assert.equal(second.status,200);assert.equal(decode(second.headers.get('payment-response')).transaction,TX);
    assert.deepEqual(s.did,['verify','write','settle','chain']);
  }
  // It did not: the same signed payment is sent once more, which the coin itself allows only once.
  const s=shop({settle:lost});await s.buy(news,pay());s.o.settle=undefined;
  assert.equal((await s.buy(news,pay())).status,200);assert.deepEqual(s.did,['verify','write','settle','chain','settle']);
  // A refusal on the second try is not taken as proof that nothing was charged.
  const t=shop({settle:lost});await t.buy(news,pay());t.o.settle=()=>({success:false,errorReason:'invalid_transaction_state',transaction:''});
  assert.equal((await t.buy(news,pay())).status,503);
  // Once the payment has run out and the chain never saw it, the buyer hears that nothing was charged.
  t.clock.now=START+310_000;assert.equal((await t.buy(news,pay())).status,503);
  t.clock.now=START+500_000;assert.equal((await t.buy(news,pay())).status,402);
  const u=shop({settle:lost,chain:lost});await u.buy(news,pay());u.clock.now=START+500_000;assert.equal((await u.buy(news,pay())).status,503);
});
test('a server that stopped while writing lets the same payment start over, and delivered posts are cleared after a day',async()=>{
  const s=shop();await s.buy(news,pay());
  await s.db.db.run("UPDATE agent_orders SET state='running',output=NULL,receipt=NULL");
  assert.equal((await s.buy(news,pay())).status,409);
  await s.db.db.run('UPDATE agent_orders SET created=?',START-5*60_000);
  assert.equal((await s.buy(news,pay())).status,200);
  s.clock.now=START+25*60*60_000;
  assert.equal((await s.buy(news,pay({auth:{validBefore:String(s.clock.now/1000+300)}},'4'))).status,200);
  assert.equal((await s.buy(news,pay())).status,410);
});
test('on the chain, only a transfer to us made by this payment counts',async t=>{
  const pad=(a:string)=>'0x'+'0'.repeat(24)+a.slice(2),claim={from:BUYER,to:SHOP,value:String(PRICE),nonce:'0x'+'3'.repeat(64),since:START};
  const T='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',amount=(n:number)=>'0x'+n.toString(16);
  const transfer=(o:object={})=>({address:USDC,topics:[T,pad(BUYER),pad(SHOP)],data:amount(PRICE),logIndex:'0x5',...o});
  // The head is 1000 blocks, so 2000 seconds, after the order. The public address refuses a search over more than 200 blocks.
  const HEAD=1_000_000;let at=HEAD-400,spent=true,used:object[]=[],receipt:object|null=null,searches=0,late=0;
  t.mock.method(globalThis,'fetch',async(_:string,init:RequestInit)=>{
    const {method,params}=JSON.parse(String(init.body));
    if(method==='eth_getBlockByNumber')return Response.json({result:{number:amount(HEAD),timestamp:amount(START/1000+2000+late)}});
    if(method==='eth_call'){assert.equal(params[0].to,USDC);assert.equal(params[0].data,'0xe94a0102'+pad(BUYER).slice(2)+claim.nonce.slice(2));return Response.json({result:'0x'+(spent?'1':'0').padStart(64,'0')});}
    if(method!=='eth_getLogs')return Response.json({result:receipt});
    const [from,to]=[Number(params[0].fromBlock),Number(params[0].toBlock)];searches++;
    assert.equal(params[0].topics[1],pad(BUYER));assert.equal(params[0].topics[2],claim.nonce);
    if(to-from>=200)return Response.json({error:{code:-32614,message:'eth_getLogs is limited to a 200 range'}});
    return Response.json({result:from<=at&&at<=to?used:[]});
  });
  spent=false;assert.equal(await services.paidOnChain(claim),undefined);assert.equal(searches,0);
  spent=true;assert.equal(await services.paidOnChain(claim),undefined,'cancelled by the buyer: used, but no payment');
  used=[{transactionHash:TX,logIndex:'0x4'}];
  receipt={status:'0x1',logs:[transfer()]};assert.equal(await services.paidOnChain(claim),TX);
  for(const logs of [[],[transfer({topics:[T,pad(BUYER),pad(BUYER)]})],[transfer({data:amount(1)})],[transfer({address:BUYER})],[transfer({logIndex:'0x9'})]]){receipt={status:'0x1',logs};assert.equal(await services.paidOnChain(claim),undefined);}
  receipt={status:'0x0',logs:[transfer()]};assert.equal(await services.paidOnChain(claim),undefined);
  receipt=null;assert.equal(await services.paidOnChain(claim),undefined);
  // Right after the order, right now, and too long ago to say.
  receipt={status:'0x1',logs:[transfer()]};
  for(at of [HEAD-1000,HEAD])assert.equal(await services.paidOnChain(claim),TX);
  at=HEAD;late=20_000;await assert.rejects(()=>services.paidOnChain(claim));
});
