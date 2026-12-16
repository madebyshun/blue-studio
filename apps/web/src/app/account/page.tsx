import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {cookies,headers} from 'next/headers';
import {trialCredits} from '../../../../../packages/platform/accounts';
import {SESSION_COOKIE,accounts,operates,payments,siteOrigin} from '../../../../../packages/platform/site';
import {CREDITS_PER_USD,PACKS,methods,packOf} from '../../../../../packages/platform/payments';
import {creditsLeft,listFiles} from '../../../../../packages/agents/creative';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import Account from './Account';
export const metadata:Metadata={title:'Your account — Blew',robots:{index:false}};
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{pack?:string;paid?:string}>}){
  const {pack,paid}=await searchParams;
  const account=await accounts().session((await cookies()).get(SESSION_COOKIE)?.value),host=(await headers()).get('host'),origin=siteOrigin(host);
  if(!account||!origin)redirect('/sign-in');
  const c={account,scopes:[],origin},m=methods();
  return <main className="ag"><AgentNav here="account"/>
    <Account operator={operates(account,host)} email={account.email} waiting={!!account.waiting} credits={await creditsLeft(c)} trial={account.listed?0:trialCredits()} files={await listFiles(c,50)} connections={await accounts().connections(account.id)} keys={await accounts().keys(account.id)}
      back={m.card&&paid==='card'} pay={{first:packOf(pack)?.id,card:m.card,usdc:m.usdc?.network,rate:CREDITS_PER_USD,packs:PACKS,purchases:await payments().purchases(account.id)}}/>
    <AgentFoot/></main>;
}
