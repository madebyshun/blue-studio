import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {Store} from '../packages/storage/db';
import {Accounts,CREDIT_MICROS} from '../packages/platform/accounts';
import {CREDITS_PER_USD,PACKS,PayError,Payments,methods,packOf,polarCheckout,polarEvent,type Chain} from '../packages/platform/payments';
import {quotedCredits} from '../packages/agents/models';
import {estimate,type Model} from '../packages/venice/client';
import {payFrom,transferData,type Ask,type Provider} from '../apps/web/src/app/account/wallet';

const T0=Date.UTC(2026,11,14,10);
function setup(){
  let now=T0;
  const store=new Store(':memory:'),accounts=new Accounts(store.db,()=>now),pay=new Payments(store.db,()=>now);
  const signIn=async (email:string)=>{const {id,code}=await accounts.startLogin(email);return (await accounts.finishLogin(id,code)).account;};
  return {store,accounts,pay,signIn,wait:(ms:number)=>{now+=ms;},credit:async (id:string)=>(await accounts.account(id))!.creditMicros/CREDIT_MICROS};
}
const PAY_TO='0x'+'ab'.repeat(20),chain:Chain={payTo:PAY_TO,chainId:8453,network:'Base',token:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',rpc:'https://rpc.test',search:'https://search.test'};
const pad=(a:string)=>'0x'+'0'.repeat(24)+a.slice(2).toLowerCase();
/** A pretend Base node: one transaction with one USDC transfer, made a given number of seconds ago. The search node only answers where to look. */
function node(o:{units:number;to?:string;token?:string;status?:string;age?:number;when:number;found?:unknown[]}){
  const calls:string[]=[],asked:{host:string;method:string;params:any[]}[]=[];
  const fetcher=(async(url:string,init:{body:string})=>{
    const {method,params}=JSON.parse(init.body);calls.push(method);asked.push({host:new URL(url).hostname,method,params});
    const result=method==='eth_getTransactionReceipt'?{status:o.status??'0x1',blockNumber:'0x64',logs:[
        {address:'0x'+'11'.repeat(20),topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',pad('0x'+'22'.repeat(20)),pad(PAY_TO)],data:'0x'+o.units.toString(16)},
        {address:o.token??chain.token,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',pad('0x'+'22'.repeat(20)),pad(o.to??PAY_TO)],data:'0x'+o.units.toString(16).padStart(64,'0')}]}
      :method==='eth_blockNumber'?'0x'+(1_000_000).toString(16)
      :method==='eth_getLogs'?o.found??[]
      :{timestamp:'0x'+(Math.floor(o.when/1000)+(params[0]==='latest'?o.age??30:0)).toString(16)};
    return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result}),{headers:{'content-type':'application/json'}});
  }) as unknown as typeof fetch;
  return {fetcher,calls,asked};
}
const TX='0x'+'c'.repeat(64);
const PRODUCT='11111111-2222-4333-8444-555555555555',ORDER='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',POLAR={POLAR_ACCESS_TOKEN:'t',POLAR_PRODUCT_ID:PRODUCT,POLAR_WEBHOOK_SECRET:'whsec_'+Buffer.from('a test secret').toString('base64')};
const unitsOf=(amount:string)=>Math.round(Number(amount)*1_000_000);

test('packs sell 50 credits for a dollar, and a way to pay is on only with its own settings',()=>{
  assert.equal(CREDITS_PER_USD,50);
  assert.deepEqual(PACKS.map(p=>[p.usd,p.credits]),[[5,250],[10,500],[25,1250],[50,2500]]);
  assert.equal(packOf('pack-10')?.credits,500);assert.equal(packOf('pack-7'),undefined);
  assert.deepEqual(methods({}),{card:false,usdc:undefined});
  assert.equal(methods({POLAR_ACCESS_TOKEN:'t',POLAR_PRODUCT_ID:PRODUCT}).card,false,'no webhook secret, no card payments');
  assert.equal(methods(POLAR).card,true);
  const site={BLUE_STUDIO_SITE_URL:'https://blew.test'};
  assert.equal(methods({...POLAR,...site}).card,true);
  assert.equal(methods({...POLAR,POLAR_SERVER:'sandbox'}).card,true,'test cards work on this computer');
  assert.equal(methods({...POLAR,...site,POLAR_SERVER:'sandbox'}).card,false,'a published site never sells credits for a test card');
  assert.equal(methods({...site,BASE_USDC_PAY_TO:PAY_TO,BASE_NETWORK:'sepolia'}).usdc,undefined,'nor for test USDC');
  assert.equal(methods({...site,BASE_USDC_PAY_TO:PAY_TO}).usdc?.chainId,8453);
  assert.equal(methods({BASE_USDC_PAY_TO:'0x123'}).usdc,undefined,'a malformed address keeps USDC off');
  const live=methods({BASE_USDC_PAY_TO:PAY_TO}).usdc!,testnet=methods({BASE_USDC_PAY_TO:PAY_TO,BASE_NETWORK:'sepolia'}).usdc!;
  assert.deepEqual([live.chainId,live.token,live.rpc],[8453,'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913','https://mainnet.base.org']);
  assert.deepEqual([testnet.chainId,testnet.token,testnet.network],[84532,'0x036CbD53842c5426634e7929541eC2318f3dCF7e','Base Sepolia']);
});

test('a page never shows a run for less than the quote asks',async()=>{
  for(const usd of [.005,.01,.02,.03,.04,.05,.062,.13,.25]){
    const {capMicros}=await estimate('upscale',{id:'x',type:'upscale',model_spec:{pricing:{upscale:{'2x':{usd}}}}} as unknown as Model,{scale:2});
    const quoted=Math.ceil(capMicros/CREDIT_MICROS*10)/10,listed=Math.ceil(Math.round(usd*1e6)/1e3)/10,shown=quotedCredits({credits:listed})!;
    assert.ok(shown>=quoted&&shown-quoted<.15,`${usd} USD: shown ${shown}, quoted ${quoted}`);
  }
  assert.equal(quotedCredits({credits_from:4}),4.2);
  assert.equal(quotedCredits({note:'Venice quotes each clip.'}),undefined,'a run with no listed price gets no number');
});

test('the pricing page takes its rate and packs from the shop, offers to sell only when a way to pay is on, and can be found',()=>{
  const read=(f:string)=>readFileSync('apps/web/src/'+f,'utf8'),page=read('app/pricing/page.tsx'),packs=read('app/pricing/Packs.tsx');
  assert.match(page,/packs=\{PACKS\}/);assert.match(page,/selling=open\(pay\)/);
  assert.match(packs,/selling\?<><Link className="ag-btn" href=\{`\/sign-in/,'the button to buy is behind the same switch as the account page');
  assert.match(packs,/Buying is not open yet/);
  assert.doesNotMatch(page+packs,/unlimited|refund|money back|guarantee/i,'nothing is promised that nobody decided');
  assert.equal(read('components/AgentNav.tsx').split("/pricing").length-1,2,'in the bar and in the footer');
  assert.match(read('app/sitemap.ts'),/'\/pricing'/);
  // Coming back from Polar proves nothing: the page may only thank for a purchase that is in the account.
  assert.match(read('app/account/Account.tsx'),/bought\?<><b>\{bought\.credits/);
});

test('a payment adds its credits once, however many times it is reported',async ()=>{
  const {pay,signIn,credit}=setup(),me=await signIn('a@example.com'),start=await credit(me.id);
  assert.deepEqual(await pay.grant(me.id,'polar','polar:o_1',500),{granted:true,credits:250});
  assert.deepEqual(await pay.grant(me.id,'polar','polar:o_1',500),{granted:false,credits:0});
  assert.equal(await credit(me.id),start+250);
  assert.deepEqual((await pay.purchases(me.id)).map(p=>[p.provider,p.usd,p.credits]),[['polar',5,250]]);
  // Money for an account that is gone is written down with no credit, so it can be found and refunded.
  assert.deepEqual(await pay.grant('acct_gone','polar','polar:o_2',500),{granted:false,credits:0});
  await assert.rejects(()=>pay.grant(me.id,'polar','polar:o_3',0),PayError);
});

const order=(account:string,over:object={})=>({type:'order.paid',data:{id:ORDER,paid:true,status:'paid',billing_reason:'purchase',currency:'usd',subtotal_amount:1000,discount_amount:0,net_amount:1000,tax_amount:200,total_amount:1200,refunded_amount:0,metadata:{account,pack:'pack-10'},...over}});

test('a Polar event counts only when Polar signed it, recently, for a paid pack at the right price',async ()=>{
  const {pay,signIn,credit}=setup(),me=await signIn('a@example.com'),start=await credit(me.id),secret=POLAR.POLAR_WEBHOOK_SECRET,now=T0;
  const sign=(body:string,t=Math.floor(now/1000),key=secret)=>({id:'evt_1',timestamp:String(t),signature:'v1,'+createHmac('sha256',Buffer.from(key.slice(6),'base64')).update(`evt_1.${t}.${body}`).digest('base64')});
  // The example in the Standard Webhooks specification, so the check is held against someone else's numbers and not only its own.
  assert.ok(polarEvent('{"test": 2432232314}',{id:'msg_p5jXN8AQM9LWM0D4loKWxJek',timestamp:'1614265330',signature:'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE='},'whsec_'+'MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw',1614265330_000));
  const body=JSON.stringify(order(me.id));
  assert.equal(polarEvent(body,sign(body,undefined,'whsec_'+Buffer.from('other').toString('base64')),secret,now),undefined,'wrong secret');
  assert.equal(polarEvent(body+' ',sign(body),secret,now),undefined,'changed body');
  assert.equal(polarEvent(body,{...sign(body),id:'evt_2'},secret,now),undefined,'changed id');
  assert.equal(polarEvent(body,sign(body,Math.floor(now/1000)-900),secret,now),undefined,'old event');
  assert.equal(polarEvent(body,{id:null,timestamp:null,signature:null},secret,now),undefined);assert.equal(polarEvent(body,sign(body),undefined,now),undefined);
  assert.equal(polarEvent(body,sign(body,undefined,'whsec_'),'whsec_',now),undefined,'an empty secret opens nothing');
  const good=sign(body),event=polarEvent(body,{...good,signature:'v0,junk v1,junk '+good.signature},secret,now);
  assert.ok(event);
  for(const over of [{paid:false},{status:'pending'},{subtotal_amount:100},{discount_amount:1000},{currency:'eur'},{billing_reason:'subscription_create'},{metadata:{account:me.id,pack:'pack-999'}},{metadata:{}},{id:'x'}])
    assert.equal((await pay.settlePolar(order(me.id,over))).granted,false,JSON.stringify(over));
  for(const other of [{...order(me.id),type:'order.created'},{type:'customer.created',data:{}},null])assert.equal((await pay.settlePolar(other)).granted,false);
  assert.equal(await credit(me.id),start);
  assert.deepEqual(await pay.settlePolar(event),{granted:true,credits:500},'tax on top buys no credits');
  assert.equal((await pay.settlePolar(event)).granted,false,'Polar sends events more than once');
  assert.equal(await credit(me.id),start+500);
});

test('a refund takes the credits back once, in part or in full, and never more than is left',async()=>{
  const {store,pay,signIn,credit}=setup(),me=await signIn('a@example.com'),start=await credit(me.id),back=(cents:number)=>pay.settlePolar({...order(me.id,{status:'partially_refunded',refunded_amount:cents}),type:'order.refunded'});
  assert.deepEqual(await back(1000),{granted:false,credits:0},'nothing was bought yet');
  await pay.settlePolar(order(me.id));
  assert.equal((await back(400)).credits,-200);assert.equal((await back(400)).credits,0,'the same message again');
  assert.equal(await credit(me.id),start+300);
  // Polar says how much was refunded in all, so a later refund only takes the difference. A lost dispute is the whole payment.
  assert.equal((await back(700)).credits,-150);
  assert.equal((await pay.settlePolar({type:'dispute.updated',data:{id:'d',status:'needs_response',order_id:ORDER}})).credits,0,'an open dispute changes nothing');
  assert.equal((await pay.settlePolar({type:'dispute.updated',data:{id:'d',status:'lost',order_id:ORDER}})).credits,-150);
  assert.equal((await back(1000)).credits,0);assert.equal(await credit(me.id),start);
  assert.deepEqual((await pay.purchases(me.id)).map(p=>[p.provider,p.usd]).sort(),[['polar',10],['polar-refund',-3],['polar-refund',-3],['polar-refund',-4]].sort());
  // Someone who spent most of a pack and then gets the money back: what is left goes, the balance does not fall below zero.
  const ORDER2=ORDER.replace('aaaaaaaa','cccccccc');await pay.settlePolar(order(me.id,{id:ORDER2}));
  const p=await store.save({id:'p1',owner:me.id,title:'t',brief:'',audience:'',tone:'',colors:'',format:'16:9',directions:[],shots:[],messages:[],createdAt:'',updatedAt:''} as never),spent=(start+400)*CREDIT_MICROS;
  await store.approve((await store.quote(me.id,p.id,'image','m',{},spent)).id,me.id,5_000_000,(start+500)*CREDIT_MICROS);
  assert.equal((await pay.settlePolar({...order(me.id,{id:ORDER2,refunded_amount:1000}),type:'order.refunded'})).credits,-100);
  assert.equal(await credit(me.id)*CREDIT_MICROS-await store.spentMicros(me.id),0);
});

test('the card page is asked for with the pack and the account, and only a Polar address is accepted',async()=>{
  let sent:{url:string;headers:Record<string,string>;body:any}|undefined;
  const ok=(async(url:string,init:{headers:Record<string,string>;body:string})=>{sent={url,headers:init.headers,body:JSON.parse(init.body)};return Response.json({id:'c1',url:'https://polar.sh/checkout/polar_c_1'});}) as unknown as typeof fetch;
  const ask={account:'acct_1',pack:packOf('pack-5')!,origin:'https://blew.test'};
  assert.equal(await polarCheckout({...ask,ip:'203.0.113.7'},POLAR,ok),'https://polar.sh/checkout/polar_c_1');
  assert.equal(sent!.url,'https://api.polar.sh/v1/checkouts/');assert.deepEqual([sent!.headers.Authorization,sent!.headers['Polar-Version']],['Bearer t','2026-10']);
  assert.deepEqual(sent!.body,{products:[PRODUCT],currency:'usd',allow_discount_codes:false,prices:{[PRODUCT]:[{amount_type:'fixed',price_amount:500,price_currency:'usd',tax_behavior:'exclusive'}]},
    metadata:{account:'acct_1',pack:'pack-5'},customer_ip_address:'203.0.113.7',success_url:'https://blew.test/account?paid=card',return_url:'https://blew.test/account'});
  await polarCheckout({...ask,ip:'not an address'},{...POLAR,POLAR_SERVER:'sandbox'},ok);
  assert.equal(sent!.url,'https://sandbox-api.polar.sh/v1/checkouts/');assert.equal('customer_ip_address' in sent!.body,false);
  const elsewhere=(async()=>Response.json({url:'https://evilpolar.sh/pay'})) as unknown as typeof fetch,down=(async()=>new Response('no',{status:500})) as unknown as typeof fetch;
  await assert.rejects(()=>polarCheckout(ask,POLAR,elsewhere),PayError);
  await assert.rejects(()=>polarCheckout(ask,POLAR,down),/Nothing was charged/);
  await assert.rejects(()=>polarCheckout(ask,{},ok),/not open/);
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
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when,age:4}).fetcher),/not confirmed yet/,'twenty blocks deep is only four seconds on Base now');
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,node({units,when:T0-3_600_000}).fetcher),/not made during/,'an old transfer of the same amount');
  const down=(async()=>new Response('x',{status:502})) as unknown as typeof fetch;
  await assert.rejects(()=>pay.claim(me.id,ask.intent,TX,chain,down),/not answering/);
  assert.equal(await credit(me.id),start,'nothing was added by any refused claim');
  wait(120_000);
  const good=node({units,when});
  assert.deepEqual(await pay.claim(me.id,ask.intent,TX.toUpperCase().replace('0X','0x'),chain,good.fetcher),{granted:true,credits:250,already:false});
  assert.deepEqual(good.calls,['eth_getTransactionReceipt','eth_getBlockByNumber','eth_getBlockByNumber']);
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

test('a transfer is found by its amount, proved with the node that confirms, and credited even when the page is closed',async()=>{
  const {pay,signIn,credit,wait}=setup(),me=await signIn('a@example.com'),other=await signIn('b@example.com'),start=await credit(me.id),from=await credit(other.id);
  const mine=await pay.intent(me.id,packOf('pack-10')!,chain),theirs=await pay.intent(other.id,packOf('pack-5')!,chain),units=unitsOf(mine.amount),when=T0+60_000;
  const log=(n:number,hash=TX)=>({data:'0x'+n.toString(16).padStart(64,'0'),transactionHash:hash});
  wait(90_000);
  assert.deepEqual(await pay.look(me.id,mine.intent,chain,node({units,when}).fetcher),{granted:false,credits:0,already:false,seen:false},'nothing sent yet');
  const almost=node({units,when,found:[log(units+1),log(10_000_000),{data:'junk',transactionHash:TX}]});
  assert.equal((await pay.look(me.id,mine.intent,chain,almost.fetcher)).seen,false,'other people\'s payments, and a round amount, are not this one');
  const search=almost.asked.find(a=>a.method==='eth_getLogs')!;
  assert.equal(search.host,'search.test');assert.equal(search.params[0].address,chain.token);assert.equal(search.params[0].topics[2],pad(PAY_TO));
  assert.ok(parseInt(search.params[0].toBlock,16)-parseInt(search.params[0].fromBlock,16)>=450,'goes back to before the request at five blocks a second');
  // The search node can say what it likes: a transfer that the confirming node does not have adds nothing.
  await assert.rejects(()=>pay.look(me.id,mine.intent,chain,node({units:units-1,when,found:[log(units)]}).fetcher),/does not send exactly/);
  assert.deepEqual(await pay.look(me.id,mine.intent,chain,node({units,when,age:3,found:[log(units)]}).fetcher),{granted:false,credits:0,already:false,seen:true},'there, but three seconds old');
  assert.equal(await credit(me.id),start);
  const good=node({units,when,found:[log(units)]});
  assert.equal(await pay.sweep(chain,good.fetcher),1,'the worker finds it with no page open');
  assert.ok(good.asked.filter(a=>a.method==='eth_getTransactionReceipt').every(a=>a.host==='rpc.test'));
  assert.deepEqual([await credit(me.id),await credit(other.id)],[start+500,from],'only the account that was given this amount');
  assert.equal(await pay.sweep(chain,good.fetcher),0,'and once');
  assert.deepEqual(await pay.look(me.id,mine.intent,chain,good.fetcher),{granted:false,credits:0,already:true,seen:true});
  await assert.rejects(()=>pay.look(me.id,theirs.intent,chain,good.fetcher),/not found/,'nobody can watch another account\'s request');
  wait(40*60_000);const idle=node({units,when});
  assert.equal(await pay.sweep(chain,idle.fetcher),0);assert.equal(idle.calls.length,0,'no open request, no call');
});

test('the wallet is asked for exactly this much USDC on Base, and nothing is sent from another network',async()=>{
  const ask:Ask={intent:'i',amount:'10.001234',address:PAY_TO,network:'Base',chain_id:8453,token:chain.token,credits:500,expires_at:''},me='0x'+'12'.repeat(20);
  assert.equal(transferData(ask),'0xa9059cbb'+'0'.repeat(24)+'ab'.repeat(20)+(10_001_234).toString(16).padStart(64,'0'));
  for(const bad of [{...ask,amount:'10'},{...ask,amount:'1e3.000000'},{...ask,address:'0x12'}])assert.throws(()=>transferData(bad),/not readable/);
  const wallet=(o:{on?:string;knows?:boolean;refuse?:string;stays?:boolean;says?:object})=>{
    let on=o.on??'0x2105',knows=o.knows??true;const did:{method:string;params?:any[]}[]=[];
    const provider:Provider={request:async a=>{did.push(a as never);
      if(o.refuse===a.method)throw o.says??{code:4001,message:'User rejected the request.'};
      if(a.method==='eth_requestAccounts')return [me];if(a.method==='eth_chainId')return on;
      if(a.method==='wallet_switchEthereumChain'){if(!knows)throw {code:4902};if(!o.stays)on='0x2105';return null;}
      if(a.method==='wallet_addEthereumChain'){knows=true;on='0x2105';return null;}
      return TX;}};
    return {provider,did,sent:()=>did.filter(d=>d.method==='eth_sendTransaction')};
  };
  const ready=wallet({});await payFrom(ready.provider,ask);
  assert.deepEqual(ready.sent().map(d=>d.params![0]),[{from:me,to:chain.token,value:'0x0',data:transferData(ask)}]);
  const away=wallet({on:'0x1'});await payFrom(away.provider,ask);assert.equal(away.sent().length,1);
  const fresh=wallet({on:'0x1',knows:false});await payFrom(fresh.provider,ask);
  assert.equal(fresh.did.find(d=>d.method==='wallet_addEthereumChain')!.params![0].chainId,'0x2105');assert.equal(fresh.sent().length,1);
  const stuck=wallet({on:'0x1',stays:true});await assert.rejects(()=>payFrom(stuck.provider,ask),/Switch your wallet to Base/);assert.equal(stuck.sent().length,0);
  const no=wallet({on:'0x1',refuse:'wallet_switchEthereumChain'});await assert.rejects(()=>payFrom(no.provider,ask),/closed the request/);assert.equal(no.sent().length,0);
  await assert.rejects(()=>payFrom(wallet({refuse:'eth_sendTransaction'}).provider,ask),/Nothing was sent/);
  await assert.rejects(()=>payFrom(wallet({refuse:'eth_sendTransaction',says:{code:-32000,message:'insufficient funds for gas'}}).provider,ask),/little ETH/);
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
  await pay.grant(buyer.id,'polar','polar:o_9',1000);
  assert.equal(await store.exposureMicros(buyer.id,2_000_000),4_000_000);
  await spend(buyer.id,2_000_000);
  assert.equal(await store.protectedMicros(),6_000_000);assert.equal(await store.exposureMicros(),4_000_000);
  // Past what they paid for, their spend counts against the trial budget again.
  assert.equal(await store.exposureMicros(buyer.id,3_500_000),4_500_000);
  await assert.rejects(()=>spend(buyer.id,4_500_000),/trial budget/);
  await assert.rejects(()=>spend(guest.id,2_000_000),/trial budget/,'a guest still cannot spend past the cap');
});
