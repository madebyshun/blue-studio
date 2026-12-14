import type {Metadata} from 'next';
import {cookies,headers} from 'next/headers';
import {creditsLeft,listFiles} from '../../../../../packages/agents/creative';
import {findInput,findModels,type ModelEntry} from '../../../../../packages/agents/models';
import {earlyAccess,trialCredits} from '../../../../../packages/platform/accounts';
import {SESSION_COOKIE,accounts,siteOrigin} from '../../../../../packages/platform/site';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import Create from './Create';
import {cutoutModel} from '../../../../../packages/venice/client';

export const metadata:Metadata={
  title:'Create — make and edit images on Venice’s models — Blew',
  description:'Describe a picture or change one thing in a photo. Pick a model served by Venice, see the price, then run it.'
};
// What one background removal costs in credits here, or nothing when the operator has not switched it on.
const cutoutPrice=()=>{const m=cutoutModel();return m?Math.round(m.model_spec!.pricing!.cutout.usd*105*10)/10:undefined;};
export const dynamic='force-dynamic';
export default async function Page(){
  const account=await accounts().session((await cookies()).get(SESSION_COOKIE)?.value),origin=siteOrigin((await headers()).get('host'))??'http://localhost:3107';
  const c=account?{account,scopes:['design','generate'],origin}:undefined;
  // Only the models switched on here can run. If Venice's catalog does not answer, the page still opens and says so.
  const found=await Promise.race([findModels(findInput.parse({runs_here:true,limit:25})).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,3000))]);
  const models=(found?.models??[]).filter((m):m is ModelEntry=>m.task==='image'||m.task==='edit'||m.task==='upscale'||m.task==='video');
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="create"/></div>
    <Create signedIn={!!account} early={earlyAccess()} waiting={!!account?.waiting} credits={c?await creditsLeft(c):0} trial={trialCredits()} files={c?(await listFiles(c,24)).filter(f=>f.type==='image'):[]} models={models} catalog={found?.venice_catalog??0} cutout={cutoutPrice()}/>
    <AgentFoot note="Pictures are made by models served by Venice. You see the price before anything runs."/>
  </main>;
}
