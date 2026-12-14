import type {Metadata} from 'next';
import Link from 'next/link';
import {store} from '../../../../../packages/storage/db';
import {usageByDay,usageByModel,usageTotals} from '../../../../../packages/storage/usage';
import AgentNav,{AgentFoot} from '../../components/AgentNav';

export const metadata:Metadata={
  title:'Stats — what Blew has run on Venice — Blew',
  description:'Live counts of the pictures, edits, clips and text tokens Blew has run on models served by Venice, by day and by model.'
};
export const dynamic='force-dynamic';
const count=(n:number)=>n.toLocaleString('en'),one=(n:number,single:string,many:string)=>n===1?single:many;
const WHAT={text:'Writing',image:'Pictures',edit:'Edits',upscale:'Enlarging',cutout:'Cut-outs',video:'Clips'} as const;

/** Real counts only, read from the ledger on every visit. No account, prompt or file is in them. */
export default function Stats(){
  const db=store(),total=usageTotals(db),days=usageByDay(db,14),models=usageByModel(db);
  const made=(d:{images:number;edits:number;upscales:number;cutouts:number;videos:number})=>d.images+d.edits+d.upscales+d.cutouts+d.videos;
  const most=Math.max(1,...days.map(made)),mostTokens=Math.max(1,...days.map(d=>d.tokens));
  const week=days.slice(7),before=days.slice(0,7),sum=(list:typeof days)=>list.reduce((n,d)=>n+made(d),0);
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav/></div>
    <div className="st">
      <header><h1>Stats</h1>
        <p>What this server has run on models served by Venice. Counted when a call finishes, and read live each time this page opens.</p></header>
      <ul className="hm-facts">
        <li><b>{count(total.images)}</b><span>{one(total.images,'picture','pictures')} made</span></li>
        <li><b>{count(total.edits)}</b><span>{one(total.edits,'picture','pictures')} edited</span></li>
        <li><b>{count(total.upscales)}</b><span>{one(total.upscales,'picture','pictures')} enlarged</span></li>
        <li><b>{count(total.cutouts)}</b><span>{one(total.cutouts,'background','backgrounds')} removed</span></li>
        <li><b>{count(total.videos)}</b><span>{one(total.videos,'short clip','short clips')}</span></li>
        <li><b>{count(total.tokens)}</b><span>tokens on Venice text models</span></li>
        <li><b>{total.models}</b><span>{one(total.models,'model','models')} used</span></li>
      </ul>
      <section><h2>The last 14 days</h2>
        <p>Pictures, edits, enlargements, cut-outs and clips per day, with text tokens beside them. In the last seven days: {count(sum(week))}. In the seven before: {count(sum(before))}.</p>
        <table className="st-days"><thead><tr><th>Day</th><th>Made</th><th aria-hidden="true"></th><th>Tokens</th><th aria-hidden="true"></th></tr></thead>
          <tbody>{days.map(d=><tr key={d.day}>
            <td>{new Date(d.day+'T00:00:00Z').toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'})}</td>
            <td>{count(made(d))}</td><td aria-hidden="true"><i style={{width:`${made(d)/most*100}%`}}/></td>
            <td>{count(d.tokens)}</td><td aria-hidden="true"><i className="tok" style={{width:`${d.tokens/mostTokens*100}%`}}/></td>
          </tr>)}</tbody></table>
        <p className="st-note">Days are in UTC.</p>
      </section>
      <section><h2>By model</h2>
        {models.length?<table className="st-models"><thead><tr><th>Model</th><th>Used for</th><th>Calls</th><th>Made</th><th>Tokens</th></tr></thead>
          <tbody>{models.map(m=><tr key={m.model+m.kind}><td><code>{m.model}</code></td><td>{WHAT[m.kind]??m.kind}</td><td>{count(m.calls)}</td><td>{m.kind==='text'?'':count(m.units)}</td><td>{m.kind==='text'?count(m.tokens):''}</td></tr>)}</tbody></table>
          :<p>Nothing has run yet.</p>}
      </section>
      <section><h2>How this is counted</h2>
        <p>One row is written when a call to Venice finishes: the kind of work, the model, the number of pictures and the tokens Venice reported. Prompts, pictures and replies are never written. Work from before this count existed was carried over from the job list without its token counts, because they were not recorded then. See the <Link href="/models">models</Link> these ran on.</p>
      </section>
    </div>
    <AgentFoot note="Models are served by Venice and made by different companies. Venice does not endorse Blew."/>
  </main>;
}
