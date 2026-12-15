import Link from 'next/link';
import type {ReactNode} from 'react';
import type {ModelEntry} from '../../../../../packages/agents/models';
import Join,{Meanwhile} from '../../components/Join';
import Reel from './Reel';
import {Clip,Split} from './Shown';

// Create while it is not open to everyone: AI creative tools run on Venice's models, each shown with a real result, and one field for an email.
// Prices are read from the models switched on here and left out when Venice does not answer. No date and no head count: we have neither to give.
const S='/brand/samples/';
// What a run is quoted at: Venice's listed price plus the 5% the quote sets aside, so this page never shows less than the tool does.
const credits=(m:ModelEntry)=>{const p=m.price as {credits?:number;credits_from?:number}|undefined,n=p?.credits??p?.credits_from;return n===undefined?undefined:Math.ceil(Math.round(n*1050)/100)/10;};
const say=(n:number)=>`${n} ${n===1?'credit':'credits'}`;
const least=(models:ModelEntry[],task:string)=>{
  const all=models.filter(m=>m.task===task).map(credits).filter((n):n is number=>n!==undefined);
  return all.length?Math.min(...all):undefined;
};
const WORK:Record<string,string>={image:'Make',edit:'Change',video:'Animate',upscale:'Enlarge'};
const FAQ:[string,string][]=[
  ['What is Create?','A set of AI creative tools in one place: make, change, animate, cut out and enlarge. Venice runs the models. Blew gives each tool its own controls, shows the price first and keeps your files.'],
  ['Which models does it run on?','Models served by Venice, made by different companies. One is switched on here only after a measured run on this server. Venice does not endorse Blew.'],
  ['What does it cost?','Joining is free. Each run uses credits, and one credit covers one US cent. You see the price first, and nothing runs until you accept it.'],
  ['When will I get in?','People are let in from the top of the list, in the order they joined. There is no date yet, so we don’t give one. You get one email when it is your turn.'],
  ['What can I use today?','Everything that needs no credits: the wall of real posts, remaking one with your name, color and logo, and brand kits. It needs no account.'],
  ['What happens to my email?','It is kept for the list and for signing in. You get one email when your credits are ready, and no newsletter.']
];
export default function Closed({models,cutout,listed,canSignIn}:{models:ModelEntry[];cutout?:number;listed:boolean;canSignIn:boolean}){
  // Real runs through Blew, each with the words that were sent and the credits it was priced at. A long request is cut short with “…”.
  const TOOLS:{name:string;what:string;from?:number;shown:ReactNode;run?:string}[]=[
    {name:'Make',what:'Describe a subject, a setting and the light. Pick a model and a shape.',from:least(models,'image'),
      shown:<img src={S+'meadow-door.webp'} width={1280} height={716} alt="A white door standing open in a green meadow, with bright clouds behind it" loading="lazy"/>,
      run:'“A plain white wooden door standing open and alone in a green meadow…” Flux 2 Pro, 3.2 credits'},
    {name:'Change one thing',what:'Say what to change in a photo. The rest stays as it was.',from:least(models,'edit'),
      shown:<Split before={S+'meadow-day.webp'} after={S+'meadow-dusk.webp'} alt="An old computer on a desk in a meadow, by day on one side and under a pink sunset on the other" label="Compare the meadow by day and at dusk"/>,
      run:'“Change the time of day to golden hour with a warm pink and orange sunset sky…” FireRed Image Edit, 4.2 credits'},
    {name:'Animate',what:'Turn a still into a short clip with one real camera move.',from:least(models,'video'),
      shown:<Clip src={S+'field-sky.mp4'} poster={S+'field-sky.webp'} alt="A person on a grassy hilltop under a wide blue sky, hair and clothes moving in the wind"/>,
      run:'“Cinematic crane shot. The camera starts low in the tall grass…” Kling V3 Turbo, 65.1 credits'},
    {name:'Cut out',what:'Remove the background and keep the subject as a PNG.',from:cutout,
      shown:<Split checks before={S+'phone-before.webp'} after={S+'phone-cutout.webp'} alt="A cream telephone on a stool, with the meadow behind it removed" label="Compare the photo and the cut-out"/>,
      run:'No words needed. 3.2 credits'},
    {name:'Enlarge',what:'Make a picture two or four times larger on each side.',from:least(models,'upscale'),
      shown:<div className="cl-grow"><img src={S+'meadow-monitor.webp'} width={1344} height={752} alt="" loading="lazy"/><i><span>1×</span></i><i><span>2×</span></i><i><span>4×</span></i></div>,
      run:'No words needed. The price depends on the size'}
  ];
  const rows=[...models].sort((a,b)=>Object.keys(WORK).indexOf(a.task)-Object.keys(WORK).indexOf(b.task));
  return <div className="cl">
    <section className="cl-top">
      <Reel/>
      <div className="cl-say">
        <h1>AI creative tools, run on Venice.</h1>
        <p className="cl-lead">Make, change, animate, cut out and enlarge in one place. You see the price before anything runs.</p>
        <Join listed={listed} id="join"/>
        <p className="cl-in"><span>Opening in small groups.</span>{canSignIn&&!listed&&<span>Already let in? <Link href="/sign-in?next=/create">Sign in</Link></span>}</p>
      </div>
    </section>
    <section className="cl-sec">
      <h2>Five tools. <span>Real results, with what they cost.</span></h2>
      <ul className="cl-tools">{TOOLS.map(t=><li key={t.name}>
        <div className="cl-shown">{t.shown}</div>
        <p className="cl-name"><b>{t.name}</b>{t.from!==undefined&&<em>from {say(t.from)}</em>}</p>
        <p>{t.what}</p>{t.run&&<small>{t.run}</small>}
      </li>)}</ul>
    </section>
    <section className="cl-sec cl-engine">
      <div>
        <h2>Venice runs the inference. <span>Blew runs the tools.</span></h2>
        <ul>
          <li><b>One route for every model</b>Each request goes through the Venice API. There is no second AI provider behind it.</li>
          <li><b>Measured before it is offered</b>A model is switched on here after a real run on this server, not from its description.</li>
          <li><b>A price, then a yes</b>The price follows Venice’s own list, and nothing runs until you accept it. If Venice refuses a request, the credits come back.</li>
          <li><b>In a chat too</b>The same tools work from Claude, ChatGPT, Codex or Cursor through <Link href="/mcp">Blew MCP</Link>.</li>
        </ul>
      </div>
      {rows.length>0&&<div className="cl-list"><p>{rows.length} models switched on</p><ul>{rows.map(m=>{const n=credits(m);return <li key={m.task+m.id}><b>{m.name}</b><span>{WORK[m.task]}</span><em>{n!==undefined?say(n):'quoted per clip'}</em></li>;})}</ul></div>}
    </section>
    <section className="cl-sec">
      <h2>How it opens. <span>In the order people join.</span></h2>
      <ol className="mk-steps">
        <li><b>Join with your email</b><span>One field. No password, no card and no newsletter.</span></li>
        <li><b>Get one email</b><span>It comes when your credits are ready, and says how many you have.</span></li>
        <li><b>Open the tools</b><span>Pick one, see its price, then run it. Your results stay in your account until you delete them.</span></li>
      </ol>
    </section>
    <section className="wall-faq split"><h2>Questions about Create.</h2><div>{FAQ.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    <div className="fr-end"><h2>{listed?'While you wait.':'Get your place on the list.'}</h2>
      {!listed&&<><p>People are let in from the top, so joining today puts you ahead of everyone who joins later.</p><a className="ag-btn" href="#join">Join the list</a></>}
      <Meanwhile/></div>
  </div>;
}
