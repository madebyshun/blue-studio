import type {Metadata} from 'next';
import {findInput,findModels} from '../../../../../packages/agents/models';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import ModelList from './ModelList';

export const metadata:Metadata={
  title:'Models — every model Blew can reach through Venice — Blew',
  description:'Image, edit, video, speech, music and text models served by Venice, with prices and privacy levels, and which ones run in Blew today.'
};
export const dynamic='force-dynamic';
export default async function Page(){
  // Read live from Venice's public catalog. If it does not answer, the page says so and shows nothing made up.
  const found=await Promise.race([findModels({...findInput.parse({}),all:true}).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,6000))]);
  const here=found?Object.values(found.runs_here).flat().length:0;
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="models"/></div>
    <div className="md">
      <header><h1>Models</h1>
        <p>{found?`${found.venice_catalog} models served by Venice, read live from its catalog. ${here} run in Blew today; the rest are listed so you can see what is coming.`:'Venice’s catalog is not answering right now. Try again in a minute.'}</p></header>
      {found&&<ModelList models={found.models} counts={found.by_task}/>}
    </div>
    <AgentFoot note="Models are served by Venice and made by different companies. Prices are Venice’s and can change. Adult models are not listed. Venice does not endorse Blew."/>
  </main>;
}
