import {createHmac,randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import {PURCHASES_DDL} from '../storage/db';
import {CREDIT_MICROS} from './accounts';
import {isValidBaseAddress} from './auth';

/**
 * Buying credits. Two ways to pay, each off until the operator sets its own keys:
 * a card through Stripe Checkout, and USDC on Base sent to the operator's address.
 * Credit is only ever added by grant(), once per payment reference, after the money is confirmed by the
 * payment provider (a signed Stripe event) or by the chain (a confirmed transfer). Never by a browser redirect.
 */
export const CREDITS_PER_USD=50;
export type Pack={id:string;usd:number;credits:number};
export const PACKS:Pack[]=[5,10,25,50].map(usd=>({id:'pack-'+usd,usd,credits:usd*CREDITS_PER_USD}));
export const packOf=(id:unknown)=>PACKS.find(p=>p.id===id);

// Circle's own USDC contracts, checked against developers.circle.com/stablecoins/usdc-contract-addresses on 2026-12-14.
const USDC={8453:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',84532:'0x036CbD53842c5426634e7929541eC2318f3dCF7e'} as const;
const TRANSFER='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const CONFIRMATIONS=5,INTENT_MS=30*60_000;
type Env=Record<string,string|undefined>;
export type Chain={payTo:string;chainId:8453|84532;network:string;token:string;rpc:string};
export type Methods={card:boolean;usdc?:Chain};
/** Which ways to pay are switched on. The receiving address is the operator's; it is never invented here. */
export function methods(env:Env=process.env):Methods{
  const payTo=env.BASE_USDC_PAY_TO||env.X402_PAY_TO_ADDRESS||'',test=env.BASE_NETWORK==='sepolia',chainId=test?84532:8453;
  return {card:Boolean(env.STRIPE_SECRET_KEY&&env.STRIPE_WEBHOOK_SECRET),
    usdc:isValidBaseAddress(payTo)?{payTo,chainId,network:test?'Base Sepolia':'Base',token:USDC[chainId],rpc:env.BASE_RPC_URL||(test?'https://sepolia.base.org':'https://mainnet.base.org')}:undefined};
}
export const open=(m:Methods=methods())=>m.card||!!m.usdc;

export class PayError extends Error{}
type Fetcher=typeof fetch;
export type Purchase={provider:string;usd:number;credits:number;at:number};
export type Intent={intent:string;amount:string;address:string;network:string;chain_id:number;token:string;credits:number;expires_at:string};

export class Payments{
  constructor(private db:DatabaseSync,private clock:()=>number=()=>Date.now()){
    db.exec(PURCHASES_DDL+`CREATE TABLE IF NOT EXISTS pay_intents(id TEXT PRIMARY KEY,account TEXT NOT NULL,pack TEXT NOT NULL,units INTEGER NOT NULL,chain INTEGER NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,used_ref TEXT);`);
  }
  private tx<T>(work:()=>T):T{this.db.exec('BEGIN IMMEDIATE');try{const v=work();this.db.exec('COMMIT');return v;}catch(e){this.db.exec('ROLLBACK');throw e;}}

  /**
   * Adds the credits for one confirmed payment. The reference is unique, so the same payment can arrive any
   * number of times and is counted once. A payment for an account that no longer exists is recorded with no
   * credit, so the operator can find it and refund it.
   */
  grant(account:string,provider:'stripe'|'base-usdc',ref:string,usdCents:number):{granted:boolean;credits:number}{
    if(!Number.isSafeInteger(usdCents)||usdCents<=0||usdCents>100_000)throw new PayError('Invalid amount');
    return this.tx(()=>{
      const exists=!!this.db.prepare('SELECT 1 FROM accounts WHERE id=?').get(account),micros=exists?usdCents*CREDITS_PER_USD*CREDIT_MICROS/100:0;
      const added=this.db.prepare('INSERT OR IGNORE INTO purchases VALUES(?,?,?,?,?,?,?)').run(randomBytes(12).toString('hex'),account,provider,ref,usdCents,micros,this.clock());
      if(added.changes!==1||!exists)return {granted:false,credits:0};
      this.db.prepare('UPDATE accounts SET credit=credit+? WHERE id=?').run(micros,account);
      return {granted:true,credits:micros/CREDIT_MICROS};
    });
  }
  purchases(account:string):Purchase[]{
    return (this.db.prepare('SELECT provider,usd_cents,micros,at FROM purchases WHERE account=? ORDER BY at DESC LIMIT 50').all(account) as Record<string,unknown>[])
      .map(r=>({provider:String(r.provider),usd:Number(r.usd_cents)/100,credits:Number(r.micros)/CREDIT_MICROS,at:Number(r.at)}));
  }

  /** A signed Stripe event that says a checkout was paid. Anything else is ignored. */
  settleStripe(event:unknown){
    const e=event as {type?:string;data?:{object?:Record<string,any>}},o=e?.data?.object;
    if(!o||!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(String(e.type)))return {granted:false,credits:0};
    const pack=packOf(o.metadata?.pack),account=o.metadata?.account;
    if(o.mode!=='payment'||o.payment_status!=='paid'||o.currency!=='usd'||!pack||o.amount_total!==pack.usd*100||typeof account!=='string'||typeof o.id!=='string')return {granted:false,credits:0};
    return this.grant(account,'stripe','stripe:'+o.id,pack.usd*100);
  }

  /**
   * Asks for an exact USDC amount. The last digits are random, so a transfer of that amount can only belong to
   * the account that was given it: seeing someone else's transfer on the chain is not enough to claim it.
   */
  intent(account:string,pack:Pack,chain:Chain):Intent{
    const now=this.clock();
    return this.tx(()=>{
      this.db.prepare('DELETE FROM pay_intents WHERE expires<? AND used_ref IS NULL').run(now-24*60*60_000);
      if(Number((this.db.prepare('SELECT COUNT(*) n FROM pay_intents WHERE account=? AND expires>? AND used_ref IS NULL').get(account,now) as {n:number}).n)>=5)throw new PayError('You have several payments waiting already. Finish one or wait half an hour.');
      for(let i=0;i<40;i++){
        const tag=randomInt(1,10_000),units=pack.usd*1_000_000+tag;
        if(this.db.prepare('SELECT 1 FROM pay_intents WHERE units=? AND chain=? AND expires>?').get(units,chain.chainId,now-INTENT_MS))continue;
        const id=randomBytes(12).toString('hex');
        this.db.prepare('INSERT INTO pay_intents VALUES(?,?,?,?,?,?,?,NULL)').run(id,account,pack.id,units,chain.chainId,now,now+INTENT_MS);
        return {intent:id,amount:`${pack.usd}.${String(tag).padStart(6,'0')}`,address:chain.payTo,network:chain.network,chain_id:chain.chainId,token:chain.token,credits:pack.credits,expires_at:new Date(now+INTENT_MS).toISOString()};
      }
      throw new PayError('Try again in a moment.');
    });
  }

  /** Checks a transfer on the chain against the amount this account was asked for, then adds the credits once. */
  async claim(account:string,intentId:string,txHash:string,chain:Chain,fetcher:Fetcher=fetch){
    const hash=txHash.trim().toLowerCase();
    if(!/^0x[0-9a-f]{64}$/.test(hash))throw new PayError('That is not a transaction hash. It starts with 0x and has 64 more characters.');
    const it=this.db.prepare('SELECT pack,units,chain,created,expires,used_ref FROM pay_intents WHERE id=? AND account=?').get(intentId,account) as {pack:string;units:number;chain:number;created:number;expires:number;used_ref:string|null}|undefined;
    const pack=it&&packOf(it.pack);
    if(!it||!pack||it.chain!==chain.chainId)throw new PayError('That payment request was not found. Start again.');
    if(it.used_ref)return {granted:false,credits:0,already:true};
    const ref=`base:${chain.chainId}:${hash}`;
    if(this.db.prepare('SELECT 1 FROM purchases WHERE ref=?').get(ref))throw new PayError('That transaction was already used.');
    const rpc=async(method:string,params:unknown[])=>{
      const r=await fetcher(chain.rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(15_000)}).catch(()=>null);
      const body=r?.ok?await r.json().catch(()=>null):null;
      if(!body||body.error)throw new PayError('The Base network is not answering right now. Nothing changed. Try again in a minute.');
      return body.result;
    };
    const receipt=await rpc('eth_getTransactionReceipt',[hash]);
    if(!receipt)throw new PayError('That transaction is not on the chain yet. Wait a few seconds and check again.');
    if(receipt.status!=='0x1')throw new PayError('That transaction failed on the chain, so nothing was received.');
    const to='0x'+'0'.repeat(24)+chain.payTo.slice(2).toLowerCase();
    const paid=(Array.isArray(receipt.logs)?receipt.logs:[]).filter((l:any)=>!l.removed&&String(l.address).toLowerCase()===chain.token.toLowerCase()&&l.topics?.[0]===TRANSFER&&String(l.topics?.[2]).toLowerCase()===to&&/^0x[0-9a-f]+$/i.test(String(l.data))&&BigInt(l.data)===BigInt(it.units));
    if(paid.length!==1)throw new PayError(`That transaction does not send exactly ${pack.usd}.${String(it.units-pack.usd*1_000_000).padStart(6,'0')} USDC to the address shown. Nothing was added.`);
    const head=Number(BigInt(await rpc('eth_blockNumber',[]))),at=Number(BigInt(receipt.blockNumber));
    if(!(head-at>=CONFIRMATIONS))throw new PayError('The transfer is there but not confirmed yet. Check again in a few seconds.');
    const block=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]),when=Number(BigInt(block?.timestamp??0))*1000;
    if(!(when>=it.created-120_000&&when<=it.expires+120_000))throw new PayError('That transfer was not made during this payment request. Write to us and we will sort it out.');
    const done=this.grant(account,'base-usdc',ref,pack.usd*100);
    if(done.granted)this.db.prepare('UPDATE pay_intents SET used_ref=? WHERE id=?').run(ref,intentId);
    return {...done,already:false};
  }
}

/** Opens a Stripe Checkout page for one pack and returns its address. Card details never touch this server. */
export async function stripeCheckout(o:{account:string;pack:Pack;origin:string},env:Env=process.env,fetcher:Fetcher=fetch){
  if(!env.STRIPE_SECRET_KEY)throw new PayError('Paying by card is not open yet.');
  const form=new URLSearchParams({mode:'payment','line_items[0][quantity]':'1','line_items[0][price_data][currency]':'usd','line_items[0][price_data][unit_amount]':String(o.pack.usd*100),
    'line_items[0][price_data][product_data][name]':`${o.pack.credits} Blew credits`,client_reference_id:o.account,'metadata[account]':o.account,'metadata[pack]':o.pack.id,
    success_url:o.origin+'/account?paid=card',cancel_url:o.origin+'/account'});
  const r=await fetcher('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Content-Type':'application/x-www-form-urlencoded'},body:form.toString(),signal:AbortSignal.timeout(20_000)}).catch(()=>null);
  const data=r?.ok?await r.json().catch(()=>null):null;
  let host='';try{const u=new URL(String(data?.url));if(u.protocol==='https:')host=u.hostname;}catch{/* not a link */}
  if(host!=='checkout.stripe.com'&&!host.endsWith('.stripe.com'))throw new PayError('The card page could not be opened. Nothing was charged.');
  return String(data.url);
}

/** Returns the event only if Stripe signed this exact body with the webhook secret in the last five minutes. */
export function stripeEvent(raw:string,header:string|null,secret:string|undefined,nowMs=Date.now()):unknown{
  if(!secret||!header)return;
  const parts=header.split(',').map(p=>p.trim().split('=')),t=Number(parts.find(p=>p[0]==='t')?.[1]);
  if(!Number.isFinite(t)||Math.abs(nowMs/1000-t)>300)return;
  const want=createHmac('sha256',secret).update(`${t}.${raw}`).digest();
  const ok=parts.filter(p=>p[0]==='v1'&&/^[0-9a-f]{64}$/.test(p[1]??'')).some(p=>timingSafeEqual(Buffer.from(p[1],'hex'),want));
  if(!ok)return;
  try{return JSON.parse(raw);}catch{return;}
}
