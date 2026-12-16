import {createHmac,randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import type {Db} from '../storage/sql';
import {CREDIT_MICROS} from './accounts';
import {isValidBaseAddress} from './auth';

/**
 * Buying credits. Two ways to pay, each off until the operator sets its own keys:
 * a card through Polar (Stripe does not take sellers in Vietnam), and USDC on Base sent to the operator's address.
 * Credit is only ever added by grant(), once per payment reference, after the money is confirmed by the
 * payment provider (a signed Polar event) or by the chain (a confirmed transfer). Never by a browser redirect.
 */
export const CREDITS_PER_USD=50;
export type Pack={id:string;usd:number;credits:number};
export const PACKS:Pack[]=[5,10,25,50].map(usd=>({id:'pack-'+usd,usd,credits:usd*CREDITS_PER_USD}));
export const packOf=(id:unknown)=>PACKS.find(p=>p.id===id);

// Circle's own USDC contracts, checked against developers.circle.com/stablecoins/usdc-contract-addresses on 2026-12-14.
const USDC={8453:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',84532:'0x036CbD53842c5426634e7929541eC2318f3dCF7e'} as const;
const TRANSFER='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
// Base makes a block every 0.2 seconds since the Denim upgrade of 5 November 2026 (it was 2 seconds), so the wait for a transfer
// to settle is counted in seconds on the chain's own clock and not in blocks.
const SETTLE_S=10,BLOCK_MS=200,INTENT_MS=30*60_000;
type Env=Record<string,string|undefined>;
export type Chain={payTo:string;chainId:8453|84532;network:string;token:string;rpc:string;search:string};
export type Methods={card:boolean;usdc?:Chain};
/** Polar removes an API version about nine months after it appears: move on from 2026-10 before April 2027. */
export const POLAR_VERSION='2026-10';
const polarTest=(env:Env)=>env.POLAR_SERVER==='sandbox';
/** Published at an https address. There, pretend money must never buy credits, because credits run real, paid models. */
const published=(env:Env)=>/^https:\/\//i.test(env.BLUE_STUDIO_SITE_URL??'');
/** Which ways to pay are switched on. The receiving address is the operator's; it is never invented here. */
export function methods(env:Env=process.env):Methods{
  const payTo=env.BASE_USDC_PAY_TO||env.X402_PAY_TO_ADDRESS||'',test=env.BASE_NETWORK==='sepolia',live=published(env),chainId=test?84532:8453;
  return {card:Boolean(env.POLAR_ACCESS_TOKEN&&env.POLAR_WEBHOOK_SECRET&&env.POLAR_PRODUCT_ID)&&!(live&&polarTest(env)),
    usdc:isValidBaseAddress(payTo)&&!(live&&test)?{payTo,chainId,network:test?'Base Sepolia':'Base',token:USDC[chainId],rpc:env.BASE_RPC_URL||(test?'https://sepolia.base.org':'https://mainnet.base.org'),
      // Base's own public node refuses to search for transfers, so another one is asked where to look. What it answers is never trusted: claim() checks every transfer again with rpc.
      search:env.BASE_SEARCH_RPC_URL||env.BASE_RPC_URL||(test?'https://base-sepolia-rpc.publicnode.com':'https://base-rpc.publicnode.com')}:undefined};
}
export const open=(m:Methods=methods())=>m.card||!!m.usdc;

export class PayError extends Error{}
/** The money is on its way and only needs a few more seconds. */
export class NotYet extends PayError{}
type Fetcher=typeof fetch;
/** One call to a Base node. Throws a sentence a buyer can read when the node does not answer. */
async function ask(url:string,method:string,params:unknown[],fetcher:Fetcher){
  const r=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(15_000)}).catch(()=>null);
  const body=r?.ok?await r.json().catch(()=>null):null;
  if(!body||body.error)throw new PayError('The Base network is not answering right now. Nothing changed. Try again in a minute.');
  return body.result;
}
const topicOf=(address:string)=>'0x'+'0'.repeat(24)+address.slice(2).toLowerCase();
export type Purchase={provider:string;usd:number;credits:number;at:number};
export type Intent={intent:string;amount:string;address:string;network:string;chain_id:number;token:string;credits:number;expires_at:string};

export class Payments{
  // The tables are in packages/storage/schema.ts.
  constructor(private db:Db,private clock:()=>number=()=>Date.now()){}
  private tx<T>(work:()=>Promise<T>){return this.db.tx(work);}

  /**
   * Adds the credits for one confirmed payment. The reference is unique, so the same payment can arrive any
   * number of times and is counted once. A payment for an account that no longer exists is recorded with no
   * credit, so the operator can find it and refund it.
   */
  async grant(account:string,provider:'polar'|'base-usdc',ref:string,usdCents:number):Promise<{granted:boolean;credits:number}>{
    if(!Number.isSafeInteger(usdCents)||usdCents<=0||usdCents>100_000)throw new PayError('Invalid amount');
    return this.tx(async()=>{
      const exists=!!await this.db.get('SELECT 1 FROM accounts WHERE id=?',account),micros=exists?usdCents*CREDITS_PER_USD*CREDIT_MICROS/100:0;
      const added=await this.db.run('INSERT INTO purchases VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',randomBytes(12).toString('hex'),account,provider,ref,usdCents,micros,this.clock());
      if(added.changes!==1||!exists)return {granted:false,credits:0};
      await this.db.run('UPDATE accounts SET credit=credit+? WHERE id=?',micros,account);
      return {granted:true,credits:micros/CREDIT_MICROS};
    });
  }
  async purchases(account:string):Promise<Purchase[]>{
    return (await this.db.all('SELECT provider,usd_cents,micros,at FROM purchases WHERE account=? ORDER BY at DESC LIMIT 50',account) as Record<string,unknown>[])
      .map(r=>({provider:String(r.provider),usd:Number(r.usd_cents)/100,credits:Number(r.micros)/CREDIT_MICROS,at:Number(r.at)}));
  }

  /** A signed Polar event: an order that was paid adds its pack, a refund or a lost dispute takes it back. Anything else is ignored. */
  async settlePolar(event:unknown):Promise<{granted:boolean;credits:number}>{
    const e=event as {type?:string;data?:Record<string,any>}|null,o=e?.data,none={granted:false,credits:0};
    if(!o)return none;
    const ref=(id:unknown)=>typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id)?'polar:'+id.toLowerCase():'';
    if(e!.type==='order.refunded'&&ref(o.id))return {granted:false,credits:0-await this.takeBack(ref(o.id),o.refunded_amount)};
    if(e!.type==='dispute.updated'&&o.status==='lost'&&ref(o.order_id))return {granted:false,credits:0-await this.takeBack(ref(o.order_id),Infinity)};
    const pack=packOf(o.metadata?.pack),account=o.metadata?.account;
    // The price before tax and with no discount has to be the pack's own price. Tax on top goes to Polar, not into credits.
    if(e!.type!=='order.paid'||!ref(o.id)||o.paid!==true||o.status!=='paid'||o.billing_reason!=='purchase'||o.currency!=='usd'||!pack||o.subtotal_amount!==pack.usd*100||o.discount_amount!==0||typeof account!=='string')return none;
    return this.grant(account,'polar',ref(o.id),pack.usd*100);
  }

  /**
   * Takes back the credits of a refunded payment. Polar reports the total refunded so far, so a message that arrives twice
   * changes nothing. Credits already spent cannot be taken back: the balance stops at zero and the books keep what was really taken.
   */
  private async takeBack(ref:string,refundedCents:unknown):Promise<number>{
    if(typeof refundedCents!=='number'||!(refundedCents>0))return 0;
    return this.tx(async()=>{
      const paid=await this.db.get('SELECT account,usd_cents FROM purchases WHERE ref=?',ref) as {account:string;usd_cents:number}|undefined;
      if(!paid)return 0;
      const total=Math.min(Math.round(refundedCents),Number(paid.usd_cents)),before=-Number((await this.db.get("SELECT COALESCE(SUM(usd_cents),0) n FROM purchases WHERE ref LIKE ?",ref+':refund:%') as {n:number}).n);
      if(total<=before)return 0;
      const a=await this.db.get('SELECT credit FROM accounts WHERE id=?',paid.account) as {credit:number}|undefined;
      const spent=Number((await this.db.get("SELECT COALESCE(SUM(l.reserved),0) n FROM ledger l JOIN spend s ON s.job_id=l.job_id WHERE s.owner=? AND l.state!='released'",paid.account) as {n:number}).n);
      const take=a?Math.min((total-before)*CREDITS_PER_USD*CREDIT_MICROS/100,Math.max(0,Number(a.credit)-spent)):0;
      const added=await this.db.run('INSERT INTO purchases VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',randomBytes(12).toString('hex'),paid.account,'polar-refund',`${ref}:refund:${total}`,before-total,-take,this.clock());
      if(added.changes!==1)return 0;
      if(take)await this.db.run('UPDATE accounts SET credit=credit-? WHERE id=?',take,paid.account);
      return take/CREDIT_MICROS;
    });
  }

  /**
   * Asks for an exact USDC amount. The last digits are random, so a transfer of that amount can only belong to
   * the account that was given it: seeing someone else's transfer on the chain is not enough to claim it.
   */
  async intent(account:string,pack:Pack,chain:Chain):Promise<Intent>{
    const now=this.clock();
    return this.tx(async()=>{
      await this.db.run('DELETE FROM pay_intents WHERE expires<? AND used_ref IS NULL',now-24*60*60_000);
      if(Number((await this.db.get('SELECT COUNT(*) n FROM pay_intents WHERE account=? AND expires>? AND used_ref IS NULL',account,now) as {n:number}).n)>=5)throw new PayError('You have several payments waiting already. Finish one or wait half an hour.');
      for(let i=0;i<40;i++){
        const tag=randomInt(1,10_000),units=pack.usd*1_000_000+tag;
        if(await this.db.get('SELECT 1 FROM pay_intents WHERE units=? AND chain=? AND expires>?',units,chain.chainId,now-INTENT_MS))continue;
        const id=randomBytes(12).toString('hex');
        await this.db.run('INSERT INTO pay_intents VALUES(?,?,?,?,?,?,?,NULL)',id,account,pack.id,units,chain.chainId,now,now+INTENT_MS);
        return {intent:id,amount:`${pack.usd}.${String(tag).padStart(6,'0')}`,address:chain.payTo,network:chain.network,chain_id:chain.chainId,token:chain.token,credits:pack.credits,expires_at:new Date(now+INTENT_MS).toISOString()};
      }
      throw new PayError('Try again in a moment.');
    });
  }

  /** Checks a transfer on the chain against the amount this account was asked for, then adds the credits once. */
  async claim(account:string,intentId:string,txHash:string,chain:Chain,fetcher:Fetcher=fetch){
    const hash=txHash.trim().toLowerCase();
    if(!/^0x[0-9a-f]{64}$/.test(hash))throw new PayError('That is not a transaction hash. It starts with 0x and has 64 more characters.');
    const it=await this.db.get('SELECT pack,units,chain,created,expires,used_ref FROM pay_intents WHERE id=? AND account=?',intentId,account) as {pack:string;units:number;chain:number;created:number;expires:number;used_ref:string|null}|undefined;
    const pack=it&&packOf(it.pack);
    if(!it||!pack||it.chain!==chain.chainId)throw new PayError('That payment request was not found. Start again.');
    if(it.used_ref)return {granted:false,credits:0,already:true};
    const ref=`base:${chain.chainId}:${hash}`;
    if(await this.db.get('SELECT 1 FROM purchases WHERE ref=?',ref))throw new PayError('That transaction was already used.');
    const rpc=(method:string,params:unknown[])=>ask(chain.rpc,method,params,fetcher);
    const receipt=await rpc('eth_getTransactionReceipt',[hash]);
    if(!receipt)throw new PayError('That transaction is not on the chain yet. Wait a few seconds and check again.');
    if(receipt.status!=='0x1')throw new PayError('That transaction failed on the chain, so nothing was received.');
    const to=topicOf(chain.payTo);
    const paid=(Array.isArray(receipt.logs)?receipt.logs:[]).filter((l:any)=>!l.removed&&String(l.address).toLowerCase()===chain.token.toLowerCase()&&l.topics?.[0]===TRANSFER&&String(l.topics?.[2]).toLowerCase()===to&&/^0x[0-9a-f]+$/i.test(String(l.data))&&BigInt(l.data)===BigInt(it.units));
    if(paid.length!==1)throw new PayError(`That transaction does not send exactly ${pack.usd}.${String(it.units-pack.usd*1_000_000).padStart(6,'0')} USDC to the address shown. Nothing was added.`);
    const head=await rpc('eth_getBlockByNumber',['latest',false]),block=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]),when=Number(BigInt(block?.timestamp??0))*1000;
    if(!when||!(Number(BigInt(head?.timestamp??0))*1000-when>=SETTLE_S*1000))throw new NotYet('The transfer is there but not confirmed yet. Check again in a few seconds.');
    if(!(when>=it.created-120_000&&when<=it.expires+120_000))throw new PayError('That transfer was not made during this payment request. Write to us and we will sort it out.');
    const done=await this.grant(account,'base-usdc',ref,pack.usd*100);
    if(done.granted)await this.db.run('UPDATE pay_intents SET used_ref=? WHERE id=?',ref,intentId);
    return {...done,already:false};
  }

  /** Transfers to the operator's address since a moment at most one payment request ago: the exact amount in USDC units, and the transaction. */
  private async arrivals(chain:Chain,since:number,fetcher:Fetcher):Promise<Map<number,string>>{
    const head=Number(BigInt(await ask(chain.search,'eth_blockNumber',[],fetcher)));
    const back=Math.min(9_900,Math.ceil((this.clock()-since)/BLOCK_MS)+600);
    const logs=await ask(chain.search,'eth_getLogs',[{fromBlock:'0x'+Math.max(0,head-back).toString(16),toBlock:'0x'+head.toString(16),address:chain.token,topics:[TRANSFER,null,topicOf(chain.payTo)]}],fetcher);
    const found=new Map<number,string>();
    for(const l of Array.isArray(logs)?logs:[])if(/^0x[0-9a-f]{1,64}$/i.test(String(l?.data))&&/^0x[0-9a-f]{64}$/i.test(String(l?.transactionHash)))found.set(Number(BigInt(l.data)),String(l.transactionHash));
    return found;
  }
  /**
   * Looks for the transfer this account was asked for, so nobody has to paste a transaction hash. The exact amount says
   * which request it belongs to, and claim() then proves it. seen: the money is there, credits follow in a few seconds.
   */
  async look(account:string,intentId:string,chain:Chain,fetcher:Fetcher=fetch):Promise<{granted:boolean;credits:number;already:boolean;seen:boolean}>{
    const it=await this.db.get('SELECT units,created,used_ref FROM pay_intents WHERE id=? AND account=? AND chain=?',intentId,account,chain.chainId) as {units:number;created:number;used_ref:string|null}|undefined;
    if(!it)throw new PayError('That payment request was not found. Start again.');
    if(it.used_ref)return {granted:false,credits:0,already:true,seen:true};
    const hash=(await this.arrivals(chain,Number(it.created),fetcher)).get(Number(it.units));
    if(!hash)return {granted:false,credits:0,already:false,seen:false};
    try{return {...await this.claim(account,intentId,hash,chain,fetcher),seen:true};}
    catch(e){if(e instanceof NotYet)return {granted:false,credits:0,already:false,seen:true};throw e;}
  }
  /** The same for every open request at once. The worker runs it, so someone who sends the money and closes the page still gets their credits. */
  async sweep(chain:Chain,fetcher:Fetcher=fetch):Promise<number>{
    const now=this.clock(),waiting=await this.db.all('SELECT id,account,units,created FROM pay_intents WHERE used_ref IS NULL AND chain=? AND expires>?',chain.chainId,now-5*60_000) as {id:string;account:string;units:number;created:number}[];
    if(!waiting.length)return 0;
    const found=await this.arrivals(chain,Math.min(...waiting.map(w=>Number(w.created))),fetcher);
    let done=0;
    for(const w of waiting){
      const hash=found.get(Number(w.units));
      if(!hash)continue;
      // One payment that cannot be counted must not stop the others. The reason is written down for the operator, with no account in it.
      try{if((await this.claim(w.account,w.id,hash,chain,fetcher)).granted)done++;}
      catch(e){if(!(e instanceof PayError))throw e;if(!(e instanceof NotYet))console.error(`USDC transfer ${hash} was not counted: ${e.message}`);}
    }
    return done;
  }
}

/**
 * Opens a Polar checkout for one pack and returns its address. Polar is the seller on the receipt (merchant of record),
 * so it takes the card, adds the sales tax of the buyer's country and pays the operator out. Card details never touch this server.
 * One product is enough: the price of the pack is set here, per checkout.
 */
export async function polarCheckout(o:{account:string;pack:Pack;origin:string;ip?:string},env:Env=process.env,fetcher:Fetcher=fetch){
  if(!methods(env).card)throw new PayError('Paying by card is not open yet.');
  const product=env.POLAR_PRODUCT_ID!,body={products:[product],currency:'usd',allow_discount_codes:false,
    prices:{[product]:[{amount_type:'fixed',price_amount:o.pack.usd*100,price_currency:'usd',tax_behavior:'exclusive'}]},
    metadata:{account:o.account,pack:o.pack.id},...(o.ip&&isIP(o.ip)?{customer_ip_address:o.ip}:{}),
    success_url:o.origin+'/account?paid=card',return_url:o.origin+'/account'};
  const r=await fetcher(`https://${polarTest(env)?'sandbox-api':'api'}.polar.sh/v1/checkouts/`,{method:'POST',headers:{Authorization:'Bearer '+env.POLAR_ACCESS_TOKEN,'Polar-Version':POLAR_VERSION,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20_000)}).catch(()=>null);
  const data=r?.ok?await r.json().catch(()=>null):null;
  let host='';try{const u=new URL(String(data?.url));if(u.protocol==='https:')host=u.hostname;}catch{/* not a link */}
  if(host!=='polar.sh'&&!host.endsWith('.polar.sh'))throw new PayError('The card page could not be opened. Nothing was charged.');
  return String(data.url);
}

/** Returns the event only if Polar signed this exact body with the webhook secret in the last five minutes (Standard Webhooks). */
export function polarEvent(raw:string,h:{id:string|null;timestamp:string|null;signature:string|null},secret:string|undefined,nowMs=Date.now()):unknown{
  if(!secret||!h.id||!h.timestamp||!h.signature)return;
  const t=Number(h.timestamp),key=Buffer.from(secret.trim().replace(/^whsec_/,''),'base64');
  if(!key.length||!Number.isFinite(t)||Math.abs(nowMs/1000-t)>300)return;
  const want=createHmac('sha256',key).update(`${h.id}.${h.timestamp}.${raw}`).digest();
  const ok=h.signature.split(' ').filter(p=>p.startsWith('v1,')).some(p=>{const got=Buffer.from(p.slice(3),'base64');return got.length===want.length&&timingSafeEqual(got,want);});
  if(!ok)return;
  try{return JSON.parse(raw);}catch{return;}
}
