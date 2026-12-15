import type {Metadata} from 'next';
import {cookies,headers} from 'next/headers';
import {creditsLeft,listFiles} from '../../../../../packages/agents/creative';
import {findInput,findModels,type ModelEntry} from '../../../../../packages/agents/models';
import {earlyAccess,trialCredits} from '../../../../../packages/platform/accounts';
import {SESSION_COOKIE,accounts,mailReady,publicOrigin,siteOrigin} from '../../../../../packages/platform/site';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import Create from './Create';
import Closed from './Closed';
import Count from '../../components/Count';
import {cutoutModel} from '../../../../../packages/venice/client';

export function generateMetadata():Metadata{
  return {title:earlyAccess()?'Create — AI creative tools, run on Venice — Blew':'Create — make and edit images on Venice’s models — Blew',
    description:earlyAccess()?'Make, change, animate, cut out and enlarge pictures in one place, on models served by Venice. You see the price before anything runs. Join the list with your email.':'Describe a picture or change one thing in a photo. Pick a model served by Venice, see the price, then run it.'};
}
// What one background removal costs in credits here, or nothing when the operator has not switched it on.
const cutoutPrice=()=>{const m=cutoutModel();return m?Math.round(m.model_spec!.pricing!.cutout.usd*105*10)/10:undefined;};
export const dynamic='force-dynamic';
export default async function Page(){
  const account=await accounts().session((await cookies()).get(SESSION_COOKIE)?.value),origin=siteOrigin((await headers()).get('host'))??'http://localhost:3107';
  const c=account?{account,scopes:['design','generate'],origin}:undefined;
  // Only the models switched on here can run. If Venice's catalog does not answer, the page still opens and says so.
  const found=await Promise.race([findModels(findInput.parse({runs_here:true,limit:25})).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,3000))]);
  const models=(found?.models??[]).filter((m):m is ModelEntry=>m.task==='image'||m.task==='edit'||m.task==='upscale'||m.task==='video');
  const left=c?await creditsLeft(c):0;
  // Register-first: the tool itself is only for people who have been let in. Everyone else gets the page about it, with the list.
  if(earlyAccess()&&(!account||!!account.waiting&&left<=0))return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="create"/></div><Count step="offer"/>
    <Closed models={models} cutout={cutoutPrice()} listed={!!account} canSignIn={!publicOrigin()||mailReady()}/>
    <AgentFoot note="The pictures and the clip on this page are real runs in Blew, on models served by Venice. Prices follow Venice’s and can change."/>
  </main>;
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="create"/></div><Count step="offer"/>
    <Create signedIn={!!account} waiting={!!account?.waiting} credits={left} trial={trialCredits()} files={c?(await listFiles(c,24)).filter(f=>f.type==='image'):[]} models={models} catalog={found?.venice_catalog??0} cutout={cutoutPrice()}/>
    <AgentFoot note="Pictures are made by models served by Venice. You see the price before anything runs."/>
  </main>;
}
