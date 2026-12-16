import Link from 'next/link';
import {findInput,findModels} from '../../../../packages/agents/models';
import {BRANDS,PICTURED} from '../../../../packages/agents/references';
import {earlyAccess,trialCredits} from '../../../../packages/platform/accounts';
import AgentNav,{AgentFoot} from './AgentNav';
import {Demo,Remade} from './Front';
import Tabs from './Tabs';

type Found=Awaited<ReturnType<typeof findModels>>;
const KINDS:[task:'image'|'edit'|'video'|'upscale',tab:string][]=[['image','Pictures'],['edit','Edits'],['video','Clips'],['upscale','Enlarge']];
const count=(n:number)=>n.toLocaleString('en');
const cost=(p:unknown)=>{const v=p as {credits?:number;credits_from?:number}|undefined;return v?.credits!==undefined?`${v.credits} ${v.credits===1?'credit':'credits'}`:v?.credits_from!==undefined?`from ${v.credits_from} credits`:'quoted per run';};

/** The front page is the marketing page: what Blew is, what it costs and how to start. The wall of posts has its own page, Inspiration. */
export default async function Home(){
  const early=earlyAccess(),trial=trialCredits();
  // Read live from Venice's public catalog, one list for each kind of work. If Venice is slow, the model section and its numbers are left out, never guessed.
  const lists=await Promise.race([Promise.all(KINDS.map(([task])=>findModels(findInput.parse({task,limit:8})))).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,2500))]) as Found[]|undefined;
  const catalog=lists?.[0].venice_catalog,here=lists?Object.values(lists[0].runs_here).flat().length:undefined;
  const FAQ:[string,string][]=[
    ['What is Blew?','Two things in one place. Inspiration keeps real posts from teams people recognise and redraws any of them with your name, color and logo. Create is a set of AI creative tools that run on models served by Venice: make, change, animate, cut out and enlarge.'],
    ['What is free?','Browsing the posts, remaking one with your brand, logos and brand kits. None of that needs an account.'],
    ['What costs credits?','Everything in Create: pictures, edits, clips, cut-outs and larger copies. Each one shows its price first and nothing runs until you accept it. One credit covers one US cent.'],
    ['Do I need an assistant?','No. Everything works on this site. Connecting Claude, ChatGPT, Codex or Cursor lets you ask for the same things in a chat.'],
    early?['When can I use Create?','Create is opening in small groups, in the order people join its list. You get one email when your credits are ready.']
      :['How do I start making pictures?',trial>0?`Sign in with your email. New accounts start with ${trial} credits. There is no password and no card.`:'Sign in with your email. There is no password and no card.'],
    ['Which models does it use?','Models served by Venice, made by different companies. A model is switched on here only after a measured run on this server. Venice does not endorse Blew.'],
    ['Whose are the posts?','Each post belongs to the team that made it and loads from X. Being shown here is not an endorsement of Blew.']
  ];
  return <main className="ag wall-page mk">
    <div className="wall-top"><AgentNav/></div>
    <section className="mk-hero">
      <img src="/brand/samples/meadow-monitor.webp" width={1344} height={752} alt="An old beige computer overgrown with wildflowers in a spring meadow, its screen showing blue sky" fetchPriority="high"/>
      <div className="mk-hero-in">
        <Link className="mk-pill" href="/inspiration">{PICTURED.length} real posts from {BRANDS.length} teams</Link>
        <h1>Make posts like the teams you follow.</h1>
        <Tabs className="mk-start" label="Where to start" labels={['On the web','From your assistant']} panels={[
          <p key="web"><b>Start from a real post</b><Link className="ag-btn" href="/inspiration">See the posts</Link></p>,
          <p key="mcp"><b>Blew MCP</b><Link className="ag-btn" href="/mcp">Connect your assistant</Link></p>
        ]}/>
        <p className="mk-also">{!early&&trial>0?`Browsing and remaking are free. New accounts start with ${trial} credits for pictures.`:'Browsing and remaking are free, with no account.'}</p>
      </div>
      <p className="mk-credit">Made in Blew with Flux 2 Pro on Venice, 3.2 credits</p>
    </section>
    <ul className="mk-stats">
      <li><span>Real posts</span><b>{count(PICTURED.length)}</b></li>
      <li><span>Teams on the wall</span><b>{count(BRANDS.length)}</b></li>
      {catalog!==undefined&&<li><span>Models at Venice</span><b>{count(catalog)}</b></li>}
      {here!==undefined&&<li><span>Switched on here</span><b>{count(here)}</b></li>}
    </ul>
    {lists&&<section className="mk-sec" id="models">
      <h2>{count(catalog!)} models. <span>The price first.</span></h2>
      <Tabs className="mk-models" label="Kind of work" labels={KINDS.map(k=>k[1])} panels={lists.map((l,i)=><ul key={KINDS[i][0]}>{l.models.map(m=><li key={m.id}>
        <span className={m.runs_here?'on':undefined}>{m.runs_here?'Runs here':'In the catalog'}</span>
        <b>{m.name}</b><small>{cost(m.price)} · {m.privacy}</small>
      </li>)}</ul>)}/>
      <p className="mk-more">Prices are Venice’s, shown in credits. One credit covers one US cent. Your assistant can search all {count(catalog!)} with <code>find_models</code>. <Link href="/pricing">See the pricing</Link></p>
    </section>}
    <section className="mk-split">
      <div>
        <Link className="mk-eye" href="/inspiration">Inspiration</Link>
        <h2>Start from a real post. <span>Then make it yours.</span></h2>
        <p>Blew keeps launch, funding and hiring posts from teams people recognise. Pick one and get it back with your own name on it.</p>
        <ul>
          <li>{PICTURED.length} posts picked by hand, each with a note on why it works</li>
          <li>Search by brand, topic or look</li>
          <li>The same structure with your name, color and logo</li>
          <li>Five sizes, from 16:9 to story, as PNG and as SVG you can still edit</li>
        </ul>
        <p className="mk-go"><Link className="ag-btn" href="/inspiration">See the posts</Link><Link className="ag-btn line" href="/kit">Set your brand</Link></p>
      </div>
      <div className="mk-panel"><Remade/></div>
    </section>
    <section className="mk-split flip">
      <div>
        <Link className="mk-eye" href="/create">{early?'Create, opening in small groups':'Create'}</Link>
        <h2>AI creative tools. <span>Run on Venice.</span></h2>
        <p>Create gives each tool its own controls and runs it on a model served by Venice. You see what it costs before it runs.</p>
        <ul>
          <li>Make a picture: pick the model and a shape, from wide to story</li>
          <li>Change one thing in a photo and keep the rest</li>
          <li>Turn a still into a short clip</li>
          <li>Cut out the subject, or make a picture up to four times larger</li>
        </ul>
        <p className="mk-go"><Link className="ag-btn" href="/create">{early?'Get early access':'Open Create'}</Link><a className="ag-btn line" href="#models">See the models</a></p>
      </div>
      <div className="mk-panel"><div className="mk-pair">
        <figure><img src="/brand/samples/meadow-day.webp" width={1280} height={716} alt="An old beige computer on a wooden desk in a green meadow under a blue sky" loading="lazy"/><figcaption><b>Made</b> with Flux 2 Pro. 3.2 credits.</figcaption></figure>
        <figure><img src="/brand/samples/meadow-dusk.webp" width={1280} height={720} alt="The same computer and desk in the same meadow, now under a pink sunset sky" loading="lazy"/><figcaption><b>One change:</b> “golden hour, pink and orange sky”. FireRed, 4.2 credits.</figcaption></figure>
      </div></div>
    </section>
    <section className="mk-dark">
      <Link className="mk-eye" href="/privacy">Price and privacy</Link>
      <h2>The price, <span>before anything runs.</span></h2>
      <p>Paid work starts as a quote. That holds on this site, from an assistant and from your own code.</p>
      <div className="mk-dark-in">
        <ul>
          <li><b>A quote first</b><span>Every picture, edit and clip starts as a price in credits. One credit covers one US cent.</span></li>
          <li><b>Nothing runs until you say yes</b><span>The server checks your credits again at that moment, also when an assistant asks.</span></li>
          <li><b>Credits come back</b><span>If Venice refuses a request, the credits are returned.</span></li>
          <li><b>Your files stay yours</b><span>Links to them expire, and you can delete single files or the whole account.</span></li>
        </ul>
        <div className="mk-quote" aria-label="An example quote">
          <small>Example quote</small>
          <b>1 wide picture</b>
          <dl><dt>Model</dt><dd>Flux 2 Pro, served by Venice</dd><dt>Price</dt><dd>3.2 credits</dd><dt>Status</dt><dd>Nothing has run yet</dd></dl>
          <p><span>Approve</span><span>Cancel</span></p>
        </div>
      </div>
    </section>
    <section className="mk-sec">
      <Link className="mk-eye" href="/mcp">Blew MCP</Link>
      <h2>Ask for it in plain words. <span>From the assistant you already use.</span></h2>
      <p className="mk-lead">Connect Claude, ChatGPT, Codex or Cursor once. Your assistant gets the same posts, the same tools and the same price check.</p>
      <Demo/>
      <div className="mk-two">
        <Link href="/mcp"><b>Connect an assistant</b><span>One address, then you sign in with your email. There is no API key to paste.</span><i>Open the connect page</i></Link>
        <Link href="/docs"><b>Call it from your code</b><span>One address and one key. Find a model, get a price, make or edit a picture, fetch the result.</span><i>Read the API page</i></Link>
      </div>
    </section>
    <section className="mk-sec">
      <h2>From a real post to yours. <span>Three steps.</span></h2>
      <ol className="mk-steps">
        <li><b>Study</b><span>Open a post from a team you follow and read why it works: where the number sits, what is left empty, what is cropped.</span></li>
        <li><b>Set your brand</b><span>Your name, color and logo, once. A brand kit gives you a logo, a profile picture and a cover if you have none.</span></li>
        <li><b>Remake</b><span>Get the post back in the same structure with your words, then make the picture for it if you want one.</span></li>
      </ol>
    </section>
    <section className="wall-faq split"><h2>Frequently asked questions.</h2><div>{FAQ.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}{q==='Whose are the posts?'&&<> <Link href="/about-posts">About the posts</Link></>}{q==='What costs credits?'&&<> <Link href="/pricing">See the pricing</Link></>}{q==='When can I use Create?'&&<> <Link href="/create">Join the list</Link></>}</p></details>)}</div></section>
    <div className="fr-end"><h2>Make posts like the teams you follow.</h2><p>Start from {PICTURED.length} real posts. Browsing and remaking are free.</p><p className="mk-go"><Link className="ag-btn" href="/inspiration">See the posts</Link><Link className="ag-btn line" href="/mcp">Connect your assistant</Link></p></div>
    <AgentFoot note="Posts belong to their authors and load from X. Models are served by Venice and made by different companies. Venice does not endorse Blew."/>
  </main>;
}
