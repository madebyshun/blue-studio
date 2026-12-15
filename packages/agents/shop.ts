import {createHash} from 'node:crypto';
import {z} from 'zod';
import {configured} from '../storage/config';
import {store,type Store} from '../storage/db';
import {isValidBaseAddress} from '../platform/auth';
import {siteOrigin} from '../platform/site';
import {readBody} from './http';
import {drawable,undrawable} from './letters';
import {lettersFor} from './marks';
import {SET,SIZES,STYLES,render,wordsOf,type Post,type Size} from './posts';
import {WriterOff,draftInput,draftPost} from './writer';

/**
 * One finished post, sold to an assistant for one payment, with no account: x402 version 2, scheme exact, USDC.
 * This is a trial. The network below is Base Sepolia, where USDC has no value, and nothing in the settings can change it.
 *
 * The order is the one the x402 specification calls authorization: check the payment, make the post, take the money, hand it over.
 * So a post that could not be made is never charged, and a payment that did not go through never gets the post.
 * When it is not clear whether the money moved, the chain is read before anything is tried again.
 */
export const NETWORK='eip155:84532',USDC='0x036CbD53842c5426634e7929541eC2318f3dCF7e',PRICE=50_000; // 0.05 USDC, which has six decimals
const FACILITATOR='https://x402.org/facilitator/',RPC='https://sepolia.base.org',HOLD_SECONDS=300,KEEP_MS=24*60*60_000,STALE_MS=4*60_000;
const TRANSFER='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',USED='0x98de503528ee59b575ef0c0a2576a82497bfc029a5685b209e9ec333479b10a5',STATE='0xe94a0102',PAGE=190; // Transfer, AuthorizationUsed, authorizationState(address,bytes32)

const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const encode=(o:unknown)=>Buffer.from(JSON.stringify(o)).toString('base64');
const low=(v:unknown)=>String(v).toLowerCase();
const reply=(status:number,data:unknown,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',...headers}});

/** Off unless the operator says "test" and names the address that receives the test money. It has its own setting, so it can never switch on the sale of credits. */
export function settings(env:Record<string,string|undefined>=process.env){
  const payTo=env.BLUE_STUDIO_SELL_PAY_TO??'';
  return env.BLUE_STUDIO_SELL_POSTS==='test'&&configured()&&!!env.VENICE_TEXT_MODEL&&isValidBaseAddress(payTo)&&!/^0x0+$/.test(payTo)?{payTo}:undefined;
}

type Settled={success?:unknown;errorReason?:unknown;payer?:unknown;network?:unknown;transaction?:unknown};
type Verified={isValid?:unknown;invalidReason?:unknown;payer?:unknown};
async function facilitate(step:'verify'|'settle',body:unknown):Promise<Verified&Settled>{
  const r=await fetch(FACILITATOR+step,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(step==='verify'?20_000:60_000)});
  // A refusal also comes with an error status. Its body says why, so it is read either way.
  const data=await r.json().catch(()=>null);
  if(!data||typeof data!=='object'||!(('isValid' in data)||('success' in data)))throw new Error('No answer from the payment service');
  return data;
}
/** One payment, and since when it can have been carried out (ms). */
export type Claim={from:string;to:string;value:string;nonce:string;since:number};
/**
 * The transaction that carried out this exact payment, or undefined when the chain shows none.
 * A used nonce alone proves nothing: the buyer can cancel it, or spend it on a payment to themself. The transfer to us has to follow it.
 * The public address answers for 200 blocks at a time, two seconds each, so the search starts where the order did and gives up, without a verdict, after an hour.
 */
async function paidOnChain(c:Claim):Promise<string|undefined>{
  const rpc=async(method:string,params:unknown[])=>{
    const r=await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(15_000)}),body=await r.json();
    if(!r.ok||body.error)throw new Error('No answer from the chain');
    return body.result;
  };
  const pad=(a:string)=>'0x'+'0'.repeat(24)+a.slice(2).toLowerCase(),hexed=(n:number)=>'0x'+n.toString(16),latest=await rpc('eth_getBlockByNumber',['latest',false]),head=Number(BigInt(latest.number));
  if(BigInt(await rpc('eth_call',[{to:USDC,data:STATE+pad(c.from).slice(2)+c.nonce.slice(2).toLowerCase()},hexed(head)]))===BigInt(0))return;
  let mark:{transactionHash:string;logIndex:string}|undefined,at=Math.max(0,head-Math.ceil((Number(BigInt(latest.timestamp))-c.since/1000)/2)-30);
  for(let page=0;!mark&&at<=head;page++,at+=PAGE){
    if(page>=10)throw new Error('Too long ago to look up here');
    mark=(await rpc('eth_getLogs',[{address:USDC,topics:[USED,pad(c.from),c.nonce.toLowerCase()],fromBlock:hexed(at),toBlock:hexed(Math.min(head,at+PAGE-1))}]) as {transactionHash:string;logIndex:string;removed?:boolean}[]).find(l=>!l.removed);
  }
  if(!mark)return;
  const receipt=await rpc('eth_getTransactionReceipt',[mark.transactionHash]);
  const next=(receipt?.logs as {address:string;topics:string[];data:string;logIndex:string}[]|undefined)?.find(l=>BigInt(l.logIndex)===BigInt(mark.logIndex)+BigInt(1));
  const ours=receipt?.status==='0x1'&&next&&low(next.address)===low(USDC)&&next.topics[0]===TRANSFER&&low(next.topics[1])===pad(c.from)&&low(next.topics[2])===pad(c.to)&&BigInt(next.data)===BigInt(c.value);
  return ours?mark.transactionHash:undefined;
}
type Written=Awaited<ReturnType<typeof draftPost>>;
export const services={settings,facilitate,paidOnChain,store:store as ()=>Store,now:()=>Date.now(),
  write:(input:z.output<typeof draftInput>,owner:string,db:Store):Promise<Written>=>draftPost(input,owner,db,'sold_post')};

// What an assistant reads before it pays. Kept short, because it travels in a header both ways.
const EXAMPLE={news:'Calm Inbox now drafts replies. It is in beta for 200 teams.',brand:{name:'Calm Inbox',color:'#0d47ff'},sizes:['wide']};
const DISCOVERY={bazaar:{
  info:{input:{type:'http',method:'POST',bodyType:'json',body:EXAMPLE},
    output:{type:'json',example:{post:{headline:'Calm Inbox now drafts replies'},files:[{size:'wide',width:1200,height:630,svg:'<svg …>',png_base64:'…'}]}}},
  schema:{$schema:'https://json-schema.org/draft/2020-12/schema',type:'object',required:['input'],properties:{
    input:{type:'object',required:['type','method','bodyType','body'],additionalProperties:false,properties:{type:{type:'string',const:'http'},method:{type:'string',enum:['POST']},bodyType:{type:'string',enum:['json']},
      body:{type:'object',required:['news','brand'],additionalProperties:false,properties:{
        news:{type:'string',minLength:12,maxLength:600,description:'What happened, with every name and number that may be printed. Nothing is added to it.'},
        brand:{type:'object',required:['name'],properties:{name:{type:'string',maxLength:28},color:{type:'string',pattern:'^#[0-9a-fA-F]{6}$'},style:{type:'string',enum:[...STYLES]}}},
        reference_id:{type:'string',pattern:'^[0-9]{8,20}$',description:'A post on the Inspiration page whose layout to follow: the number at the end of its address.'},
        sizes:{type:'array',minItems:1,items:{type:'string',enum:[...SIZES]}}}}}},
    output:{type:'object',required:['type'],properties:{type:{type:'string'},example:{type:'object'}}}}}
}};
const DESCRIPTION='One finished announcement post in your brand: give the news and a brand name, get the words, laid out, as PNG and editable SVG. Words by a text model on Venice, using only facts you give. Trial on Base Sepolia.';

const hex=(n:number)=>z.string().regex(new RegExp(`^0x[0-9a-fA-F]{${n}}$`)),count=z.string().regex(/^\d{1,20}$/);
const payment=z.object({x402Version:z.literal(2),accepted:z.object({scheme:z.string(),network:z.string(),amount:z.string(),asset:z.string(),payTo:z.string()}).loose(),
  payload:z.object({signature:z.string().regex(/^0x[0-9a-fA-F]{2,4000}$/),authorization:z.object({from:hex(40),to:hex(40),value:count,validAfter:count,validBefore:count,nonce:hex(64)})}).loose()}).loose();

type Made=Written&{sizes:readonly Size[]};
/** Drawn again from the words each time, so a lost answer can be asked for again and no picture is kept. */
async function files(p:Post,sizes:readonly Size[]){
  const {default:sharp}=await import('sharp');
  return Promise.all(render(p,SIZES.filter(s=>sizes.includes(s)),undefined,await lettersFor(p.brand)).map(async f=>({...f,png_base64:(await sharp(await drawable(f.svg)).png({compressionLevel:9}).toBuffer()).toString('base64')})));
}

export async function sellPost(req:Request,svc=services):Promise<Response>{
  const config=svc.settings(),origin=siteOrigin(req.headers.get('host'));
  if(!config||!origin)return reply(404,{error:'not_open',message:'Blew does not sell single posts here yet.'});
  const terms={scheme:'exact',network:NETWORK,amount:String(PRICE),asset:USDC,payTo:config.payTo,maxTimeoutSeconds:HOLD_SECONDS,extra:{name:'USDC',version:'2'}};
  const resource={url:origin+new URL(req.url).pathname,description:DESCRIPTION,mimeType:'application/json',serviceName:'Blew',tags:['design','social post','announcement','brand','image']};
  const ask=(error:string,more:Record<string,string>={})=>{const body={x402Version:2,error,resource,accepts:[terms],extensions:DISCOVERY};return reply(402,body,{'PAYMENT-REQUIRED':encode(body),...more});};

  const body=await readBody(req).catch(()=>undefined),input=draftInput.safeParse(body??{}),wrong=input.success?'':input.error.issues.slice(0,4).map(i=>`${i.path.join('.')||'body'}: ${i.message}`).join('; ');
  const header=req.headers.get('payment-signature');
  // Nothing is needed to see the price. A request that would be refused after paying is told so now.
  if(!header)return ask(body&&wrong?`Payment required. Fix the request before you pay: ${wrong}`:'Payment required. Send the request again with a PAYMENT-SIGNATURE header.');
  if(!input.success)return reply(400,{error:'invalid_request',message:wrong,charged:false});

  let paid;try{paid=payment.parse(JSON.parse(Buffer.from(header.slice(0,16_000),'base64').toString()));}catch{return reply(400,{error:'invalid_payment',message:'The PAYMENT-SIGNATURE header could not be read.',charged:false});}
  const {accepted:a,payload:{authorization:auth}}=paid,now=svc.now();
  if(a.scheme!=='exact'||a.network!==NETWORK||a.amount!==terms.amount||low(a.asset)!==low(USDC)||low(a.payTo)!==low(config.payTo)||low(auth.to)!==low(config.payTo)||auth.value!==terms.amount)return ask('The payment does not match the price, the network or the address asked for.');

  const db=svc.store(),who=low(auth.from),nonce=digest(who+low(auth.nonce)),order='post:'+digest(JSON.stringify([nonce,input.data]));
  const claim=(since:number):Claim=>({from:auth.from,to:config.payTo,value:auth.value,nonce:auth.nonce,since});
  // What the service is called and how it is used is said by Blew, whatever the buyer sent back.
  const bill={x402Version:2,paymentPayload:{...paid,resource,extensions:DISCOVERY},paymentRequirements:terms};
  const over=now>Number(auth.validBefore)*1000;
  const unclear=()=>reply(503,{error:'payment_unconfirmed',message:'It is not clear yet whether the payment went through. Send this same request with this same payment again in a minute. Do not sign a new payment.',order_id:order},{'Retry-After':'60'});
  const hand=async(made:Made,receipt:string|null)=>reply(200,{order_id:order,post:made.post,files:await files(made.post,made.sizes),written_by:made.by,
    check:'A model wrote these words from your news. Read them before you post them.',network:NETWORK,trial:true},receipt?{'PAYMENT-RESPONSE':receipt}:{});
  const keep=async(made:Made,result:Settled)=>{const receipt=encode(result);await db.db.run("UPDATE agent_orders SET state='paid',receipt=? WHERE id=?",receipt,order);return hand(made,receipt);};

  /** Takes the money for a post that is ready. */
  const collect=async(made:Made,since?:number)=>{
    if(since!==undefined){
      let tx;try{tx=await svc.paidOnChain(claim(since));}catch{return unclear();}
      if(tx)return keep(made,{success:true,transaction:tx,network:NETWORK,payer:auth.from});
      // The payment can no longer be carried out and the chain shows it never was. A little is left for a slow block.
      if(now>Number(auth.validBefore)*1000+120_000)return ask('That payment ran out before it was taken, so nothing was charged. Sign a new one.');
      if(over)return unclear();
    }
    let r:Settled;try{r=await svc.facilitate('settle',bill);}catch{return unclear();}
    if(r.success===true)return r.network===NETWORK&&low(r.payer)===who&&/^0x[0-9a-fA-F]{64}$/.test(String(r.transaction))?keep(made,r):unclear();
    // On a second try a refusal can also mean the first one went through, so only the chain may say that nothing was charged.
    if(since!==undefined||r.success!==false||r.errorReason==='settlement_pending')return unclear();
    return ask('The payment was refused, so nothing was charged: '+String(r.errorReason??'no reason given').slice(0,80),{'PAYMENT-RESPONSE':encode(r)});
  };

  const before=await db.db.get<{id:string;state:string;output:string|null;receipt:string|null;created:number}>('SELECT * FROM agent_orders WHERE nonce=?',nonce);
  if(before){
    if(before.id!==order)return reply(409,{error:'payment_already_used',message:'This payment belongs to another request. Sign a new one for this request.'});
    const made=before.output?JSON.parse(before.output) as Made:undefined;
    if(before.state==='paid')return made?hand(made,before.receipt):reply(410,{error:'cleared',message:'This post was paid for and delivered more than a day ago, and Blew no longer keeps it.'});
    if(before.state==='settling'&&made)return collect(made,Number(before.created));
    // Still being written. If that stopped half way, no money was asked for yet, so this request takes over.
    if(now-Number(before.created)<STALE_MS)return reply(409,{error:'in_progress',message:'This post is being made. Send the same request again in a moment.'},{'Retry-After':'10'});
  }
  const boxes=async(words:string)=>{const bad=await undrawable(words);return bad.length?`Blew cannot draw these letters in a PNG yet: ${bad.slice(0,12).join(' ')}.`:'';};
  const unnamed=await boxes(input.data.brand.name);
  if(unnamed)return reply(400,{error:'invalid_request',message:'brand.name: '+unnamed,charged:false});
  try{await lettersFor(input.data.brand);}catch(e){return reply(400,{error:'invalid_request',message:(e as Error).message,charged:false});}
  // Writing can take two questions to the model. A payment that ends before that would leave a post nobody can be charged for.
  if(Number(auth.validBefore)*1000-now<150_000)return ask(`The payment has to stay valid for at least 150 seconds. Sign one that is good for ${HOLD_SECONDS}.`);
  let checked:Verified;try{checked=await svc.facilitate('verify',bill);}catch{return reply(503,{error:'payment_service_unavailable',message:'The payment could not be checked. Nothing was charged. Try again in a minute.',charged:false},{'Retry-After':'60'});}
  if(checked.isValid!==true||low(checked.payer)!==who)return ask('The payment was not accepted, and nothing was charged: '+String(checked.invalidReason??'it does not check out').slice(0,80));

  await db.db.run("UPDATE agent_orders SET output=NULL WHERE id LIKE 'post:%' AND state='paid' AND created<?",now-KEEP_MS);
  // One payment makes one post, however many copies of the request arrive at once.
  const mine=before?await db.db.run("UPDATE agent_orders SET created=? WHERE id=? AND state='running' AND created=?",now,order,before.created):await db.db.run("INSERT INTO agent_orders VALUES(?,?,'running',NULL,NULL,?) ON CONFLICT DO NOTHING",order,nonce,now);
  if(!mine.changes)return reply(409,{error:'in_progress',message:'This post is being made. Send the same request again in a moment.'},{'Retry-After':'10'});
  let made:Made;
  try{
    const {sizes,...news}=input.data;made={...await svc.write({...news},'x402:'+digest(who).slice(0,24),db),sizes:sizes??SET};
    const bad=await boxes(wordsOf(made.post));
    if(bad){await db.db.run("DELETE FROM agent_orders WHERE id=? AND state='running'",order);return reply(422,{error:'not_made',message:bad+' Nothing was charged. Say the news in other letters and send it again with the same payment.',charged:false});}
    await files(made.post,made.sizes); // a post that cannot be drawn is not charged
  }catch(e){
    await db.db.run("DELETE FROM agent_orders WHERE id=? AND state='running'",order);
    const why=e instanceof WriterOff?e.why:undefined;
    if(why==='answer')return reply(422,{error:'not_made',message:'The words did not pass the checks twice: they must fit and may only use numbers found in the news. Nothing was charged. Say the news in a simpler way and send it again with the same payment.',charged:false});
    return reply(503,{error:'not_made',message:(why==='busy'||why==='daily'||why==='budget'?'Blew has reached its limit for today.':'The post could not be made right now.')+' Nothing was charged.',charged:false},{'Retry-After':why==='busy'||why==='daily'?'3600':'60'});
  }
  await db.db.run("UPDATE agent_orders SET state='settling',output=? WHERE id=?",JSON.stringify(made),order);
  return collect(made);
}
