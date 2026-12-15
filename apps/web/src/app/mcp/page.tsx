import type {Metadata} from 'next';
import Link from 'next/link';
import {headers} from 'next/headers';
import {render,type Post} from '../../../../../packages/agents/posts';
import {findInput,findModels} from '../../../../../packages/agents/models';
import {BRANDS,PICTURED} from '../../../../../packages/agents/references';
import {earlyAccess,trialCredits} from '../../../../../packages/platform/accounts';
import {mailReady,publicOrigin,siteOrigin} from '../../../../../packages/platform/site';
import {store} from '../../../../../packages/storage/db';
import {usageTotals} from '../../../../../packages/storage/usage';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import Connect from './Connect';

export const dynamic='force-dynamic';
export const metadata:Metadata={
  title:'Blew MCP — give your assistant real posts to learn from',
  description:'Connect Claude, ChatGPT, Codex or Cursor. Your assistant can search real posts from teams you know, remake one with your brand, and make or edit pictures on models served by Venice, with the price shown first.'
};
// Drawn by the same renderer the MCP server uses.
const first:Post={brand:{name:'Oddly',color:'#ff5a36',style:'signal',url:'oddly.example'},kind:'update',figure:'v3.0',headline:'Builds in half the steps',points:['One config file','Logs you can search','Rollback from your phone']};
const second:Post={...first,headline:'Your builds, now on your phone',brand:{...first.brand,style:'paper'}};
function Trio({post}:{post:Post}){
  return <div className="mc-trio">{render(post).map(f=><img key={f.name} src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(f.svg)} width={f.width} height={f.height} alt={`${post.brand.name}: ${post.headline}, ${f.size}`}/>)}</div>;
}
const CAN:[string,string,string,string][]=[
  ['Make a picture','Generate an image, or change one thing in a photo and keep the rest. Bring your own picture in by link or by upload. Then drop it into a post.','create_image, edit_image, add_photo','Credits'],
  ['Enlarge or cut out','Make a picture two or four times larger, or remove its background and keep the subject as a PNG.','upscale_image, remove_background','Credits'],
  ['Ask it the right way','Before it writes a prompt, your assistant can read a short guide for pictures, edits, clips and posts: what to say, in what order, and what to leave out.','get_guide','Free'],
  ['Pick a model','Search Venice’s live catalog by task. Every model comes with its price, its privacy level and whether this server can run it today.','find_models','Free'],
  ['Make it move','Turn a still into a five second clip for a teaser or a hero.','create_video','Credits'],
  ['Study real posts','Search launches, funding news, rebrands and more from teams on X. Each comes with its link and a note on what to borrow. Give a brief and a Venice text model picks the three that fit.','find_references','Free'],
  ['Let Venice write it','Give one sentence of news. A Venice text model picks the layout and writes the headline, using only the facts and numbers in your sentence.','draft_post','Free'],
  ['Design a post','Your news in wide, square and story sizes, with your exact words. The SVG has named layers, so you can open it and edit it.','create_post, revise_post, save_brand','Free'],
  ['Let Venice start a brand','Give the name and what the business does. A Venice text model writes the one line and picks a symbol, letters, cover and color to start from.','draft_brand','Free'],
  ['Build a brand','One line first, then a logo, a brand board, a profile picture and an X cover. It checks your color against competitors, warns when a choice looks generic, and hands your coding agent a DESIGN.md, tokens and a stylesheet in your brand.','create_brand_kit','Free']
];
// Example requests in a person’s own words, with the tools that answer each.
const ASKS:[string,string,string][]=[
  ['Find inspiration','Show me three funding announcements that feel calm and confident, and tell me what makes each one work.','find_references'],
  ['Remake one','Take the second one and make it ours: Oddly, orange, “$12M Series A to build the calm inbox”. Wide, square and story.','draft_post, create_post'],
  ['Make the picture','Make a wide picture for the post: a field of poppies in the wind at dusk. Show me the price first.','create_image'],
  ['Change one thing','Same picture, but make the sky a clear morning blue. Keep everything else.','edit_image']
];
const SKILLS=[['launch-post','From real posts to three finished graphics'],['brand-kit','One line first, then a logo and a board that fit only you'],['product-photo','Brief, price, shoot, then edit in single steps'],['launch-video','Stills first, then short clips and an end card']];
export default async function MCP(){
  const origin=siteOrigin((await headers()).get('host'))??'http://localhost:3107',trial=trialCredits();
  // Read live from Venice's public catalog. If Venice is slow or down, the section is simply left out.
  const venice=await Promise.race([findModels(findInput.parse({limit:1})).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,2500))]);
  // The count is a nicety. If the database cannot be read, the page still opens and the line is left out.
  const used=await usageTotals(store()).catch(()=>undefined),count=(n:number)=>n.toLocaleString('en');
  const here=venice?[...venice.runs_here.image,...venice.runs_here.edit,...venice.runs_here.video]:[];
  const FAQ=[
    ['My assistant can already make images. Why connect Blew?','It can, but it starts from its own habits. Blew gives it posts picked by hand from teams people recognise, each with a note on what to borrow, so it has something real to learn from. And posts with text are drawn by Blew, not by an image model, so your words and numbers come out exactly as you wrote them.'],
    ['Why not just paste a post link into the chat?','Many assistants can’t open X, and a link or a screenshot only shows what a post looks like. A reference from Blew comes with the link, the kind of post it is, its look, and a note on why it works. Your assistant can then remake that structure with your brand in one step.'],
    ['Do I need an account?',earlyAccess()?'Yes. You sign in with your email when you connect. References, posts and brand kits work at once. Images and video are opening in small groups, and we email you once when your credits for them are ready. There’s no password and no card.':`Yes. You sign in with your email when you connect, and new accounts start with ${trial} trial credits. There’s no password and no card.`],
    ['What does it cost?','Connecting is free. References, posts, brand kits and the model search are free too. Images, edits and video use credits, one credit per US cent.'],
    ['Can my assistant spend without asking?','No. A paid tool only returns a price. Nothing runs until a second tool approves that exact quote, and the server checks your credits again at that moment. The check is in the server, not only in a request to the assistant.'],
    ['Which models can it use?','Your assistant can search Venice’s whole catalog with find_models. A model runs here only after it has been measured on this server; the search marks those. Models are served by Venice and made by different companies.'],
    ['The tools don’t show up. What now?','Finish the browser sign-in, then start a new chat or session. In Claude, enable Blew from the + menu. In a coding agent, list its MCP servers and sign in again if it shows as not authenticated.'],
    ['Can I stop it spending?','Untick image and video generation when you connect, or disconnect the app on your account page. Claude and other clients can also ask you before each use of the approve tool.'],
    ['Where do the real posts come from?','From public posts on X. We keep the link and our own notes, and X shows the post itself, so credit stays with its author. They’re there to learn from, not to copy.'],
    ['Who makes the images and video?','Models served by Venice. Your prompt and the picture you chose are sent there when you approve a price. The graphics with text are drawn by Blew itself, which is why your words come out exactly as written.'],
    ['Who can see my files?','Only you. Links your assistant gets stop working after 15 minutes, or after as long as a day if you ask for longer. You can delete single files or the whole account.'],
    ['Does it work in other languages?','Posts handle Latin scripts, including Vietnamese. Other scripts depend on the fonts where the file is opened.']
  ];
  return <main className="ag">
    <AgentNav here="mcp"/>
    <div className="mc">
      <div className="mc-hero"><h1>Your assistant now knows what brands post</h1><div><p>Connect Blew and your assistant can search {PICTURED.length} real posts from {BRANDS.length} teams, remake one with your name and logo, and make or edit the picture on models served by Venice. The price is shown before anything runs.</p><p className="mc-facts"><span>Free to connect</span><span>No API key</span><span>Posts and brand kits are free</span><span>Pictures show a price first</span></p></div></div>
      <Connect origin={origin} open={!!publicOrigin()} shut={!!publicOrigin()&&!mailReady()}/>
      <section className="mc-sec"><h2>Ask in plain words</h2>
        <p className="home-lead">You don’t need to know the tool names. Here are four things you can ask, and what your assistant uses to answer.</p>
        <ol className="mc-asks">{ASKS.map(([title,ask,tools])=><li key={title}><b>{title}</b><p>{ask}</p><code>{tools}</code></li>)}</ol>
      </section>
      <section className="mc-sec"><h2>Every tool it gets</h2>
        <ul className="mc-tools">{CAN.map(([title,body,code,price])=><li key={code}><h3>{title}</h3><div><p>{body}</p><code>{code}</code></div><b>{price}</b></li>)}</ul>
      </section>
      {venice&&<section className="mc-sec"><h2>Built on Venice’s models</h2>
        <p className="home-lead">Blew draws posts and logos itself. Pictures and video run on models served by Venice, and your assistant can browse that catalog before anything is charged.</p>
        <ul className="mc-stats">
          <li><b>{venice.venice_catalog}</b><span>models in Venice’s catalog today</span></li>
          <li><b>{(venice.by_task.image??0)+(venice.by_task.edit??0)}</b><span>for images and edits</span></li>
          <li><b>{venice.by_task.video??0}</b><span>for video</span></li>
          <li><b>{(venice.by_task.speech??0)+(venice.by_task.music??0)}</b><span>for speech and music</span></li>
          <li><b>{here.length}</b><span>switched on here{here.length>0&&here.length<=4?`: ${here.join(', ')}`:''}</span></li>
        </ul>
        {used&&<p className="mc-burn">{used.calls?<>Run on Venice by this server so far: <b>{count(used.tokens)}</b> tokens, <b>{count(used.images)}</b> {used.images===1?'image':'images'}, <b>{count(used.edits)}</b> {used.edits===1?'edit':'edits'} and <b>{count(used.videos)}</b> {used.videos===1?'clip':'clips'}, across {used.models} {used.models===1?'model':'models'}. Runs from before this count was added are included without their tokens.</>:'Nothing has run on Venice from this server yet.'}</p>}
        <p className="mc-note wide">Counts are read live from Venice’s public catalog and leave out adult models. A model is switched on here only after it has been measured on this server. Venice serves these models; it does not endorse Blew.</p>
      </section>}
      <section className="mc-sec"><h2>Change one thing, keep the rest</h2>
        <p className="mc-say"><b>You ask</b>Post our 3.0 update. Oddly, orange. Builds in half the steps: one config file, logs you can search, rollback from your phone.</p>
        <Trio post={first}/>
        <p className="mc-say"><b>Then you change your mind</b>Make it “Your builds, now on your phone” and try the paper style. Keep the rest.</p>
        <Trio post={second}/>
      </section>
      <section className="mc-sec mc-faq"><div><h2>Skills</h2><p className="mc-note">Short working methods your coding agent can follow. They use the same tools.</p></div>
        <div><ul className="acc-rows">{SKILLS.map(([id,what])=><li key={id}><b>{id}</b><span>{what}</span><a href={`/skills/${id}/SKILL.md`}>Read</a></li>)}</ul></div>
      </section>
      <section className="mc-sec mc-faq"><h2>Questions</h2><div>{FAQ.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
      <div className="mc-end"><h2>{PICTURED.length} real posts to start from</h2><Link className="ag-btn" href="/inspiration">See the posts</Link></div>
    </div>
    <AgentFoot note="Oddly is an invented brand, used to show the tool."/>
  </main>;
}
