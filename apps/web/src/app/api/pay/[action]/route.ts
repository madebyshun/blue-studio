import {cookies} from 'next/headers';
import {SESSION_COOKIE,accounts,allow,payments,siteOrigin} from '../../../../../../../packages/platform/site';
import {PayError,methods,packOf,polarCheckout} from '../../../../../../../packages/platform/payments';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
/** Starts a payment for the signed-in account, or checks a USDC transfer. Credits are added only after the money is confirmed. */
export async function POST(req:Request,ctx:{params:Promise<{action:string}>}){
  const base=siteOrigin(req.headers.get('host')),{action}=await ctx.params;
  if(!base||req.headers.get('origin')!==base)return reply({error:'This request came from another site.'},403);
  if(Number(req.headers.get('content-length')||Infinity)>2048)return reply({error:'Request too large.'},413);
  const account=await accounts().session((await cookies()).get(SESSION_COOKIE)?.value);
  if(!account)return reply({error:'Sign in first.'},401);
  // The page looks for a transfer every few seconds while it waits, so looking is counted apart from starting a payment.
  if(!allow((action==='usdc-look'?'look:':'pay:')+account.id,action==='usdc-look'?40:20))return reply({error:'Too many tries. Wait a minute.'},429);
  const body=await req.json().catch(()=>({})) as Record<string,unknown>,m=methods();
  try{
    if(action==='card'){
      const pack=packOf(body.pack);
      if(!m.card)return reply({error:'Paying by card is not open yet.'},503);
      if(!pack)return reply({error:'Choose one of the packs.'},400);
      return reply({url:await polarCheckout({account:account.id,pack,origin:base,ip:req.headers.get('x-forwarded-for')?.split(',')[0].trim()})});
    }
    if(action==='usdc'){
      const pack=packOf(body.pack);
      if(!m.usdc)return reply({error:'Paying with USDC is not open yet.'},503);
      if(!pack)return reply({error:'Choose one of the packs.'},400);
      return reply(await payments().intent(account.id,pack,m.usdc));
    }
    if(action==='usdc-check'){
      if(!m.usdc)return reply({error:'Paying with USDC is not open yet.'},503);
      return reply(await payments().claim(account.id,String(body.intent??''),String(body.tx??''),m.usdc));
    }
    if(action==='usdc-look'){
      if(!m.usdc)return reply({error:'Paying with USDC is not open yet.'},503);
      return reply(await payments().look(account.id,String(body.intent??''),m.usdc));
    }
    return reply({error:'Not found'},404);
  }catch(e){return reply({error:e instanceof PayError?e.message:'Something went wrong. Nothing was charged.'},400);}
}
