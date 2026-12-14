import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {Store} from '../packages/storage/db';
import {Accounts,CREDIT_MICROS} from '../packages/platform/accounts';
import {CREDITS_PER_USD,PACKS,PayError,Payments,methods,packOf,stripeCheckout,stripeEvent,type Chain} from '../packages/platform/payments';

const T0=Date.UTC(2026,11,14,10);
function setup(){
  let now=T0;
  const store=new Store(':memory:'),accounts=new Accounts(store.db,()=>now),pay=new Payments(store.db,()=>now);
  const signIn=async (email:string)=>{const {id,code}=await accounts.startLogin(email);return (await accounts.finishLogin(id,code)).account;};
  return {store,accounts,pay,signIn,wait:(ms:number)=>{now+=ms;},credit:async (id:string)=>(await accounts.account(id))!.creditMicros/CREDIT_MICROS};
}
const PAY_TO='0x'+'ab'.repeat(20),chain:Chain={payTo:PAY_TO,chainId:8453,network:'Base',token:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',rpc:'https://rpc.test'};
const pad=(a:string)=>'0x'+'0'.repeat(24)+a.slice(2).toLowerCase();
/** A pretend Base node: one transaction with one USDC transfer, at a block a given number of blocks deep. */
function node(o:{units:number;to?:string;token?:string;status?:string;deep?:number;when:number}){
  const calls:string[]=[];
  const fetcher=(async(_url:string,init:{body:string})=>{
    const {method}=JSON.parse(init.body);calls.push(method);
    const result=method==='eth_getTransactionReceipt'?{status:o.status??'0x1',blockNumber:'0x64',logs:[
        {address:'0x'+'11'.repeat(20),topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',pad('0x'+'22'.repeat(20)),pad(PAY_TO)],data:'0x'+o.units.toString(16)},
        {address:o.token??chain.token,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',pad('0x'+'22'.repeat(20)),pad(o.to??PAY_TO)],data:'0x'+o.units.toString(16).padStart(64,'0')}]}
      :method==='eth_blockNumber'?'0x'+(100+(o.deep??9)).toString(16)
      :{timestamp:'0x'+Math.floor(o.when/1000).toString(16)};
    return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result}),{headers:{'content-type':'application/json'}});
  }) as unknown as typeof fetch;
  return {fetcher,calls};
}
const TX='0x'+'c'.repeat(64);
const unitsOf=(amount:string)=>Math.round(Number(amount)*1_000_000);

test('packs sell 50 credits for a dollar, and a way to pay is on only with its own settings',()=>{
  assert.equal(CREDITS_PER_USD,50);
  assert.deepEqual(PACKS.map(p=>[p.usd,p.credits]),[[5,250],[10,500],[25,1250],[50,2500]]);
  assert.equal(packOf('pack-10')?.credits,500);assert.equal(packOf('pack-7'),undefined);
  assert.deepEqual(methods({}),{card:false,usdc:undefined});
  assert.equal(methods({STRIPE_SECRET_KEY:'sk_test_x'}).card,false,'no webhook secret, no card payments');
  assert.equal(methods({STRIPE_SECRET_KEY:'sk_test_x',STRIPE_WEBHOOK_SECRET:'whsec_x'}).card,true);
  assert.equal(methods({BASE_USDC_PAY_TO:'0x123'}).usdc,undefined,'a malformed address keeps USDC off');
  const live=methods({BASE_USDC_PAY_TO:PAY_TO}).usdc!,testnet=methods({BASE_USDC_PAY_TO:PAY_TO,BASE_NETWORK:'sepolia'}).usdc!;
  assert.deepEqual([live.chainId,live.token,live.rpc],[8453,'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913','https://mainnet.base.org']);
  assert.deepEqual([testnet.chainId,testnet.token,testnet.network],[84532,'0x036CbD53842c5426634e7929541eC2318f3dCF7e','Base Sepolia']);
});

test('a payment adds its credits once, however many times it is reported',async ()=>{
  const {pay,signIn,credit}=setup(),me=await signIn('a@example.com'),start=await credit(me.id);
  assert.deepEqual(await pay.grant(me.id,'stripe','stripe:cs_1',500),{granted:true,credits:250});
  assert.deepEqual(await pay.grant(me.id,'stripe','stripe:cs_1',500),{granted:false,credits:0});
  assert.equal(await credit(me.id),start+250);
  assert.deepEqual((await pay.purchases(me.id)).map(p=>[p.provider,p.usd,p.credits]),[['stripe',5,250]]);
  // Money for an account that is gone is written down with no credit, so it can be found and refunded.
  assert.deepEqual(await pay.grant('acct_gone','stripe','stripe:cs_2',500),{granted:false,credits:0});
  await assert.rejects(()=>pay.grant(me.id,'stripe','stripe:cs_3',0),PayError);
});

test('a Stripe event counts only when Stripe signed it, recently, for a paid pack at the right price',async ()=>{
  const {pay,signIn,credit}=setup(),me=await signIn('a@example.com'),start=await credit(me.id),secret='whsec_test',now=T0;
  const session=(over:object={})=>({type:'checkout.session.completed',data:{object:{id:'cs_test_1',mode:'payment',payment_status:'paid',currency:'usd',amount_total:1000,metadata:{account:me.id,pack:'pack-10'},...over}}});
  const sign=(body:string,t=Math.floor(now/1000),key=secret)=>`t=${t},v1=${createHmac('sha256',key).update(`${t}.${body}`).digest('hex')}`;
  const body=JSON.stringify(session());
  assert.equal(stripeEvent(body,sign(body,undefined,'whsec_other'),secret,now),undefined,'wrong secret');
  assert.equal(stripeEvent(body+' ',sign(body),secret,now),undefined,'changed body');
  assert.equal(stripeEvent(body,sign(body,Math.floor(now/1000)-900),secret,now),undefined,'old event');
  assert.equal(stripeEvent(body,null,secret,now),undefined);assert.equal(stripeEvent(body,sign(body),undefined,now),undefined);
  const event=stripeEvent(body,'v0=junk,'+sign(body),secret,now);
  assert.ok(event);
  for(const bad of [session({payment_status:'unpaid'}),session({amount_total:100}),session({currency:'eur'}),session({mode:'subscription'}),session({metadata:{account:me.id,pack:'pack-999'}}),{type:'charge.succeeded',data:{object:{}}},null])
    assert.equal((await pay.settleStripe(bad)).granted,false);
  assert.equal(await credit(me.id),start);
  assert.deepEqual(await pay.settleStripe(event),{granted:true,credits:500});
  assert.equal((await pay.settleStripe(event)).granted,false,'Stripe sends events more than once');
  assert.equal(await credit(me.id),start+500);
});

test('the card page is asked for with the pack and the account, and only a Stripe address is accepted',async()=>{
  let sent:{url:string;auth:string;form:URLSearchParams}|undefined;
  const ok=(async(url:string,init:{headers:Record<string,string>;body:string})=>{sent={url,auth:init.headers.Authorization,form:new URLSearchParams(init.body)};return Response.json({id:'cs_test_1',url:'https://checkout.stripe.com/c/pay/cs_test_1'});}) as unknown as typeof fetch;
  const url=await stripeCheckout({account:'acct_1',pack:packOf('pack-5')!,origin:'https://blew.test'},{STRIPE_SECRET_KEY:'sk_test_x'},ok);
  assert.equal(url,'https://checkout.stripe.com/c/pay/cs_test_1');
  assert.equal(sent!.url,'https://api.stripe.com/v1/checkout/sessions');assert.equal(sent!.auth,'Bearer sk_test_x');
  assert.deepEqual(['mode','line_items[0][price_data][unit_amount]','line_items[0][price_data][currency]','metadata[account]','metadata[pack]','success_url'].map(k=>sent!.form.get(k)),['payment','500','usd','acct_1','pack-5','https://blew.test/account?paid=card']);
  const elsewhere=(async()=>Response.json({url:'https://evil.example/pay'})) as unknown as typeof fetch,down=(async()=>new Response('no',{status:500})) as unknown as typeof fetch;
  await assert.rejects(()=>stripeCheckout({account:'a',pack:PACKS[0],origin:'https://blew.test'},{STRIPE_SECRET_KEY:'sk_test_x'},elsewhere),PayError);
  await assert.rejects(()=>stripeCheckout({account:'a',pack:PACKS[0],origin:'https://blew.test'},{STRIPE_SECRET_KEY:'sk_test_x'},down),/Nothing was charged/);
  await assert.rejects(()=>stripeCheckout({account:'a',pack:PACKS[0],origin:'https://blew.test'},{},ok),/not open/);
});

test('a USDC transfer is matched by its exact amount, confirmed on the chain, and counted once',async()=>{
  const {pay,signIn,credit,wait}=setup(),me=await signIn('a@example.com'),other=await signIn('b@example.com'),start=await credit(me.id);
  const ask=await pay.intent(me.id,packOf('pack-5')!,chain),units=unitsOf(ask.amount);
  assert.match(ask.amount,/^5\.00\d{4}$/);assert.ok(units>5_000_000&&units<5_010_000);
  assert.deepEqual([ask.address,ask.network,ask.chain_id,ask.credits],[PAY_TO,'Base',8453,250]);
  const when=T0+60_000;
  await assert.rejects(()=>pay.claim(me.id,ask.intent,'0x123',chain,node({units,when}).fetcher),/not a transaction hash/);
  await assert.rejects(()=>pay.claim(other.id,ask.intent,TX,chain,node({units,when}).fetcher),/not found/,'someone else cannot claim it');
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units:units+1,when}).fetcher),/does not send exactly/);
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when,to:'0x'+'99'.repeat(20)}).fetcher),/does not send exactly/,'sent to another address');
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when,token:'0x'+'77'.repeat(20)}).fetcher),/does not send exactly/,'a token that only calls itself USDC');
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when,status:'0x0'}).fetcher),/failed on the chain/);
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when,deep:2}).fetcher),/not confirmed yet/);
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when:T0-3_600_000}).fetcher),/not made during/,'an old transfer of the same amount');
  const down=(async()=>new Response('x',{status:502})) as unknown as typeof fetch;
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,down),/not answering/);
  assert.equal(await credit(me.id),start,'nothing was added by any refused claim');
  wait(120_000);
  const good=node({units,when});
  assert.deepEqual(await pay.claim(me.id,ask.intent,TX.toUpperCase().replace('0X','0x'),chain,good.fetcher),{granted:true,credits:250,already:false});
  assert.deepEqual(good.calls,['eth_getTransactionReceipt','eth_blockNumber','eth_getBlockByNumber']);
  assert.equal(await credit(me.id),start+250);
  assert.deepEqual(await pay.claim(me.id,ask.intent,TX,chain,good.fetcher),{granted:false,credits:0,already:true});
  // The same transaction cannot pay for a second request, even one of the same size.
  const again=await pay.intent(me.id,packOf('pack-5')!,chain);
  await assert.rejects(()=>pay.claim(me.id,again.intent,TX,chain,node({units:unitsOf(again.amount),when}).fetcher),/already used/);
  assert.equal(await credit(me.id),start+250);
  for(let i=0;i<4;i++)await pay.intent(other.id,PACKS[0],chain);
  await pay.intent(other.id,PACKS[0],chain);
  await assert.rejects(()=>pay.intent(other.id,PACKS[0],chain),/several payments waiting/);
});

test('spend covered by a purchase does not use up the trial budget',async ()=>{
  const {store,pay,signIn}=setup(),buyer=await signIn('a@example.com'),guest=await signIn('b@example.com');
  const spend=async (owner:string,micros:number)=>{
    const p=await store.save({id:'p_'+owner+micros,owner,title:'t',brief:'',audience:'',tone:'',colors:'',format:'16:9',directions:[],shots:[],messages:[],createdAt:'',updatedAt:''} as never);
    return store.approve((await store.quote(owner,p.id,'image','m',{},micros)).id,owner,5_000_000);
  };
  await spend(guest.id,4_000_000);
  assert.equal(await store.exposureMicros(),4_000_000);
  await assert.rejects(()=>spend(guest.id,2_000_000),/trial budget/);
  // The buyer has paid for 500 credits (5 USD of generation), so the same request goes through for them.
  await pay.grant(buyer.id,'stripe','stripe:cs_9',1000);
  assert.equal(await store.exposureMicros(buyer.id,2_000_000),4_000_000);
  await spend(buyer.id,2_000_000);
  assert.equal(await store.protectedMicros(),6_000_000);assert.equal(await store.exposureMicros(),4_000_000);
  // Past what they paid for, their spend counts against the trial budget again.
  assert.equal(await store.exposureMicros(buyer.id,3_500_000),4_500_000);
  await assert.rejects(()=>spend(buyer.id,4_500_000),/trial budget/);
  await assert.rejects(()=>spend(guest.id,2_000_000),/trial budget/,'a guest still cannot spend past the cap');
});
