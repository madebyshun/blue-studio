import Link from 'next/link';
import {findInput,findModels} from '../../../../packages/agents/models';
import {PICTURED} from '../../../../packages/agents/references';
import {trialCredits} from '../../../../packages/platform/accounts';
import {store} from '../../../../packages/storage/db';
import {usageTotals} from '../../../../packages/storage/usage';
import AgentNav,{AgentFoot} from './AgentNav';
import PostTile from './PostTile';

// What Blew does, in the order a visitor needs it: make, edit, choose a model, then the ready-made workflows.
const DOES:[string,string,string,string][]=[
  ['Make a picture','Describe a subject, a setting and the light. Pick a model and a shape, see the price, then run it.','/create','Open Create'],
  ['Edit or enlarge a picture','Add a photo or use one you made. Say the one thing to change and the rest stays as it is, or make it two or four times larger.','/create?mode=edit','Edit a picture'],
  ['Choose a model','Every model Venice serves, with its price and privacy level, and which ones run here today.','/models','Browse models'],
  ['Use it from your assistant or your code','Claude, ChatGPT, Codex and Cursor get the same tools over MCP, and your own code can call them with a key.','/mcp','Connect it']
];
const WORKFLOWS:[string,string,string][]=[
  ['Launch posts','Start from a real post by a team you know. A Venice text model writes yours from one sentence of news, with your exact numbers.','/inspiration'],
  ['Brand kit','A logo, a brand board, a profile picture and an X cover. Say what you do and Venice drafts the first version.','/kit']
];
// Real runs on this server, with the prompt that made each one. Clicking one opens Create with that prompt filled in.
const MADE:[string,string,string,string?][]=[
  ['cursor-cloud','A cloud shaped like a mouse pointer over green hills','One white cloud shaped like a computer mouse arrow pointer floating in a deep clear blue sky above smooth rolling green hills, playful and surreal, bright clean daylight, minimal composition, wide photograph'],
  ['crt-hill','An old television alone on a green hill','An old beige CRT television with a softly glowing pale blue screen sitting alone on top of a smooth rounded green hill, deep saturated blue sky with a few small puffy white clouds, clean minimal composition, bright midday light, nostalgic and calm, wide photograph'],
  ['monitor-garden','Old monitors in a meadow, each showing the sky','A small pile of old beige computer monitors overgrown with wildflowers and tall grass in a sunny green meadow, each screen showing blue sky and clouds, soft daylight, hopeful and nostalgic, wide photograph'],
  ['pixel-hill','A green hill breaking into small squares','A smooth green grassy hill under a deep blue sky, the right edge of the hill breaking apart into small square green and white blocks that float up into the air, surreal digital dissolve, clean and minimal, wide picture','Z-Image Turbo, 1.1 credits'],
  ['yellow-cabin','A small yellow cabin under one huge cloud','A tiny butter yellow wooden cabin with a red door standing alone on a wide windswept green slope, one enormous soft white cumulus cloud filling the sky behind it, pastel dreamy light, wide photograph','Z-Image Turbo, 1.1 credits'],
  ['phone-meadow','A rotary telephone on a stool in an endless meadow','A vintage cream rotary telephone resting on a small wooden stool in the middle of an endless green meadow, its curly cord trailing into the grass, deep blue sky with small clouds, quiet and surreal, wide photograph','Z-Image Turbo, 1.1 credits'],
  ['field-sky','A figure in tall grass under a wide open sky','A lone person seen from behind standing in tall green grass on a hilltop, looking up at an enormous deep blue sky with drifting white clouds, wind moving the grass, soft morning light, cinematic wide shot, quiet and hopeful'],
  ['cloud-sea','Sunrise over a sea of clouds, one tree on the ridge','Sunrise breaking over a sea of clouds seen from a grassy mountain ridge, long golden rays of light, one small tree on the ridge, vast and peaceful, soft haze, wide landscape photograph'],
  ['meadow-door','An open door in a meadow, sky beyond it','A plain white wooden door standing open and alone in a green meadow, and through the doorway a bright sky full of soft glowing clouds, surreal and calm, clear daylight, wide photograph'],
  ['mirror-lake','A rowboat on a still lake at dawn','A still mountain lake at dawn reflecting a pink and pale blue sky like a mirror, thin mist drifting over the water, one small wooden rowboat floating alone, dreamy pastel light, wide landscape photograph'],
  ['moon-hill','Someone sitting on a hill before a rising moon','A person sitting cross-legged on a grassy hill seen from behind, facing an enormous glowing full moon rising at dusk, deep blue and violet sky, soft silhouettes of distant hills, still and quiet, wide photograph'],
  ['forest-light','Morning light through a misty forest path','A narrow footpath through a quiet forest with broad beams of morning sunlight falling through mist between tall trees, moss and ferns on the ground, calm and sacred mood, wide photograph'],
  ['firefly-field','Fireflies over wildflowers at blue hour','A meadow of tall wildflowers at blue hour filled with hundreds of tiny glowing fireflies, a faint band of stars above, deep blue and violet tones, dreamy soft focus, wide landscape photograph'],
  ['hill-laptop','A laptop on a hill of wildflowers under a wide blue sky','Rolling green hills covered in small wildflowers under a huge clear gradient blue sky, one open laptop glowing softly on top of the nearest hill, dreamy soft focus in the foreground, bright spring light, wide banner composition with empty sky on the left'],
  ['chrome-chair','A chrome chair in a field of daisies','A polished chrome chair standing alone in a sunlit grassy field dotted with tiny white daisies, the blue sky and clouds reflected on the metal, soft blurred background, editorial photograph, calm and surreal, wide composition']
];
const count=(n:number)=>n.toLocaleString('en');

/** The front page: what Blew is, what it runs on, and the real numbers so far. */
export default async function Home(){
  // Both are read live. If Venice's catalog is slow, the numbers that depend on it are left out, never guessed.
  const venice=await Promise.race([findModels(findInput.parse({runs_here:true,limit:25})).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,2500))]);
  const used=usageTotals(store()),here=venice?.models.filter(m=>m.runs_here)??[];
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav/></div>
    <section className="hm-hero">
      <div>
        <p className="hm-kicker">Images on Venice’s models</p>
        <h1>Make the picture. <em>Change one thing.</em></h1>
        <p>Blew makes and edits images on models served by Venice. Pick a model, see the price, then run it, from this site or from your assistant.</p>
        <p className="hm-cta"><Link className="ag-btn" href="/create">Start creating</Link><Link className="ag-btn line" href="/mcp">Connect your assistant</Link></p>
        <p className="hm-small">New accounts start with {trialCredits()} credits. No password, no card, no API key.</p>
      </div>
      <div className="hm-pair">
        <figure><img src="/brand/samples/meadow-day.webp" width={1280} height={716} alt="An old beige computer on a wooden desk in a green meadow under a blue sky"/><figcaption><b>Made</b> with Flux 2 Pro on Venice. 3.2 credits.</figcaption></figure>
        <figure><img src="/brand/samples/meadow-dusk.webp" width={1280} height={720} alt="The same computer and desk in the same meadow, now under a pink sunset sky"/><figcaption><b>One change:</b> “golden hour, pink and orange sky”. FireRed on Venice. 4.2 credits.</figcaption></figure>
      </div>
    </section>
    <ul className="hm-facts">
      {venice&&<li><b>{count(venice.venice_catalog)}</b><span>models in Venice’s catalog</span></li>}
      {venice&&<li><b>{here.length}</b><span>switched on here</span></li>}
      <li><b>{count(used.images+used.edits+used.upscales+used.cutouts)}</b><span>pictures made, edited and enlarged</span></li>
      <li><b>{count(used.tokens)}</b><span>tokens run on Venice text models</span></li>
      <li><b>{count(used.videos)}</b><span>short clips</span></li>
    </ul>
    <p className="hm-more"><Link href="/stats">See the numbers by day and by model</Link><Link href="/docs">Call it from your code</Link></p>
    <section className="hm-sec"><h2>What you can do</h2>
      <div className="hm-does">{DOES.map(([title,body,href,go])=><Link key={title} href={href}><h3>{title}</h3><p>{body}</p><span>{go}</span></Link>)}</div>
    </section>
    <section className="hm-sec"><h2>Made in Blew</h2>
      <p className="hm-lead">Open skies, still water, first light. Every picture here was made on this server with a model served by Venice. Open one to start from its prompt.</p>
      <div className="hm-made">{MADE.map(([file,alt,prompt,made])=><Link key={file} href={'/create?prompt='+encodeURIComponent(prompt)} prefetch={false}><img src={`/brand/samples/${file}.webp`} width={1280} height={716} alt={alt} loading="lazy"/><span>{alt}. <small>{made??'Flux 2 Pro, 3.2 credits'}</small></span></Link>)}</div>
    </section>
    {here.length>0&&<section className="hm-sec"><h2>Running here today</h2>
      <p className="hm-lead">A model is switched on only after a measured run on this server. The price below is Venice’s, shown in credits. One credit covers one US cent of it.</p>
      <ul className="hm-models">{here.map(m=>{const p=m.price as {credits?:number;credits_from?:number}|undefined;return <li key={m.task+m.id}><b>{m.name}</b><span>{m.task==='image'?'Makes pictures':m.task==='edit'?'Edits pictures':m.task==='upscale'?'Enlarges pictures':'Makes short clips'}</span><span>{p?.credits!==undefined?`${p.credits} ${p.credits===1?'credit':'credits'}`:p?.credits_from!==undefined?`from ${p.credits_from} credits`:'quoted per clip'}</span><span>{m.privacy}</span></li>;})}</ul>
      <Link className="ag-btn line" href="/models">See all {count(venice!.venice_catalog)} models</Link>
    </section>}
    <section className="hm-sec"><h2>Ready-made workflows</h2>
      <div className="hm-does two">{WORKFLOWS.map(([title,body,href])=><Link key={title} href={href}><h3>{title}</h3><p>{body}</p><span>Open</span></Link>)}</div>
    </section>
    <section className="hm-sec"><h2>Learn from real posts</h2>
      <p className="hm-lead">{PICTURED.length} posts from teams you know, each with a note on why it works.</p>
      <div className="hm-wall">{PICTURED.slice(0,6).map(r=><PostTile key={r.id} r={r}/>)}</div>
      <Link className="ag-btn line" href="/inspiration">See all {PICTURED.length} posts</Link>
    </section>
    <section className="hm-sec hm-money"><h2>You see the price first</h2>
      <p className="hm-lead">Every picture, edit and clip starts as a quote. Nothing runs until you accept it, and the server checks your credits again at that moment. If Venice refuses a request, the credits come back.</p>
    </section>
    <AgentFoot note="Models are served by Venice and made by different companies. Venice does not endorse Blew. Posts in the wall belong to their authors."/>
  </main>;
}
