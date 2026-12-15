'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {render,type Post} from '../../../../packages/agents/posts';
import {BRANDS,MEDIA,PICTURED,TOPICS,TOPIC_NAMES,brandPath,findReferences,starter,type Media,type Reference,type Topic} from '../../../../packages/agents/references';
import AgentNav,{AgentFoot} from './AgentNav';
import {drawable,uri,useBrand,useLetters,withLogo} from './brand';
import PostTile from './PostTile';

/** Fill the shortest column first. Height is relative to width, and taller pictures take more room. */
function wall(list:Reference[],columns:number){
  const cols=Array.from({length:columns},()=>({height:0,items:[] as Reference[]}));
  for(const r of list){const c=cols.reduce((a,b)=>b.height<a.height?b:a);c.items.push(r);c.height+=r.shot!.h/r.shot!.w;}
  return cols.map(c=>c.items);
}
function useColumns(){
  const [n,set]=useState(3);
  useEffect(()=>{const read=()=>set(innerWidth<640?1:innerWidth<1000?2:innerWidth<1900?3:4);read();addEventListener('resize',read);return()=>removeEventListener('resize',read);},[]);
  return n;
}
// Three real posts beside what Blew draws from their structure. The words on our side are examples.
const PAIRS:[id:string,words:Partial<Post>][]=[
  ['2112574570553393254',{figure:'$12M',headline:'Series A',detail:'To build the calm inbox.',points:['Lead investor','Second investor','Third investor']}],
  ['2026725015606186414',{detail:'One inbox for both teams.'}],
  ['2069833416246473123',{headline:'Open studio night',label:'Free entry',detail:'Day, place and city'}]
];
const pairs=PAIRS.map(([id,words])=>({r:PICTURED.find(r=>r.id===id),words})).filter((p):p is {r:Reference;words:Partial<Post>}=>!!p.r);
/** The three real posts with the same structure redrawn for the visitor's own brand, or for "Your brand" until one is set. */
export function useRemade(gone:string[]=[]){
  const [brand]=useBrand(),letters=useLetters(brand);
  const shown=useMemo(()=>pairs.filter(({r})=>!gone.includes(r.id)).map(({r,words})=>{const [post,l]=drawable(withLogo({...starter(r,brand.name.trim()||'Your brand',brand.color),...words},brand),letters);return {r,mine:uri(render(post,['wide'],undefined,l)[0].svg)};}),[brand,letters,gone]);
  return {brand,shown};
}
// The count in the headline is the brand list itself, so it can never drift from the wall.
const FACES=BRANDS.filter(b=>b.avatar).slice(0,12);
const ABOUT:[string,string][]=[
  ['How are posts picked?','By hand. A post has to come from a brand or studio people recognise, and its picture has to be strong enough to learn from. Screenshots, charts and people talking to a camera are left out.'],
  ['Can I reuse a post?','No. Each post belongs to the team that made it. Borrow its structure: where the number sits, how much is left empty, what is cropped. Make it yours then draws a new post with your own words.'],
  ['What does Make it yours give me?','A post with your name, color and logo in three sizes, as PNG and as SVG you can still edit. It is free and needs no account.'],
  ['What needs an account?','Connecting your assistant, and making pictures or video with Venice. Those always show a price before anything runs.'],
  ['Where do the pictures load from?','From X. Blew keeps the link and its own notes, not a copy, so credit stays with the author.']
];
/** Home: a wall of real posts, the way posts.design shows them. Each one opens on its own page. */
export default function Landing(){
  const [query,setQuery]=useState(''),[who,setWho]=useState<string>(),[topic,setTopic]=useState<Topic>(),[media,setMedia]=useState<Media>(),[gone,setGone]=useState<string[]>([]),columns=useColumns();
  // A look on a post page links here with ?q=, so one tag opens every post that shares it.
  // A brand name on a post page links here with ?brand=, which opens every post from that brand.
  // The search and the filters live in the address, so going back from a post, reloading or sharing the link keeps them.
  const [ready,setReady]=useState(false);
  useEffect(()=>{const at=new URLSearchParams(location.search),q=at.get('q'),b=at.get('brand'),t=at.get('topic'),m=at.get('type');if(q)setQuery(q.slice(0,60));if(b&&BRANDS.some(x=>x.name===b))setWho(b);if(t&&(TOPICS as readonly string[]).includes(t))setTopic(t as Topic);if(m&&(MEDIA as readonly string[]).includes(m))setMedia(m as Media);setReady(true);},[]);
  useEffect(()=>{if(!ready)return;const p=new URLSearchParams();if(query)p.set('q',query);if(who)p.set('brand',who);if(topic)p.set('topic',topic);if(media)p.set('type',media);const s=p.toString();window.history.replaceState(null,'',location.pathname+(s?'?'+s:'')+location.hash);},[ready,query,who,topic,media]);
  const found=useMemo(()=>findReferences({query,topic,media}).filter(r=>r.shot&&!gone.includes(r.id)&&(!who||r.name===who)),[query,who,topic,media,gone]);
  const pages=useMemo(()=>wall(found,columns),[found,columns]);
  // Real counts of what this server has run on Venice, read after the page loads so the page itself stays static.
  const [burn,setBurn]=useState<{tokens:number;images:number;edits:number;videos:number;calls:number}>();
  useEffect(()=>{fetch('/api/v1/status').then(r=>r.json()).then(s=>{if(s?.venice?.usage?.calls)setBurn(s.venice.usage);}).catch(()=>{});},[]);
  const {brand,shown}=useRemade(gone),chosen=BRANDS.find(b=>b.name===who),mine=brand.name.trim();
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="posts" skip="#wall"><input className="wall-search" type="search" aria-label="Search posts" placeholder="Search brands, topics, looks" value={query} onChange={e=>setQuery(e.target.value)}/></AgentNav></div>
    <div className="wall-hero">
      <h1>See what <em>{BRANDS.length}&nbsp;brands</em> actually&nbsp;post.</h1>
      <p>{PICTURED.length} real launch, UI and UX, funding, hiring and brand posts from X. Open one to see why it works, then make it yours with your own name and logo.</p>
      <div className="wall-faces" aria-hidden="true">{FACES.map(b=><img key={b.name} src={b.avatar} width={40} height={40} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display='none';}}/>)}<span>+{BRANDS.length-FACES.length}</span></div>
      <p><Link className="ag-btn" href="/mcp">Connect your assistant</Link><Link className="ag-btn line" href="/create">Make a picture</Link></p>
    </div>
    <ol className="wall-steps">
      <li><a href="#wall"><b>1 · Study</b><span>{PICTURED.length} real posts from {BRANDS.length} brands, each with a note on why it works.</span></a></li>
      <li><Link href="/kit"><b>2 · Set your brand</b><span>{mine?`${mine} is set. Change its color or logo any time.`:'Your name, color and logo, once. Start from a brand you like.'}</span></Link></li>
      <li><a href="#remade"><b>3 · Remake</b><span>Open any post and get it back in the same structure, with your brand on it.</span></a></li>
    </ol>
    {shown.length>0&&<div className="wall-pairs" id="remade">{shown.map(({r,mine})=><Link key={r.id} href={'/post/'+r.id} prefetch={false} aria-label={`${r.name}’s post, and the same structure with your name`}>
      <figure><img src={r.shot!.src} width={r.shot!.w} height={r.shot!.h} alt="" referrerPolicy="no-referrer" onError={()=>setGone(g=>[...g,r.id])}/><figcaption>{r.name}’s post</figcaption></figure>
      <figure><img src={mine} width={1200} height={630} alt=""/><figcaption>Yours, same structure</figcaption></figure>
    </Link>)}</div>}
    <div className="wall-bar" id="wall">
      <button aria-pressed={!topic} onClick={()=>setTopic(undefined)}>Everything</button>
      {TOPICS.map(t=><button key={t} aria-pressed={topic===t} onClick={()=>setTopic(t)}>{TOPIC_NAMES[t]}</button>)}
      <select aria-label="Type" value={media??''} onChange={e=>setMedia((e.target.value||undefined) as Media|undefined)}><option value="">Any type</option><option value="video">Video</option><option value="image">Image</option><option value="link">Link preview</option></select>
    </div>
    <div className="wall-brands" role="group" aria-label="Brands">{BRANDS.map(b=><button key={b.name} aria-pressed={who===b.name} onClick={()=>setWho(who===b.name?undefined:b.name)}>
      {b.avatar&&<img src={b.avatar} width={28} height={28} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display='none';}}/>}{b.name}<small>{b.posts.length}</small>
    </button>)}</div>
    {chosen&&<div className="wall-who">
      {chosen.avatar&&<img src={chosen.avatar} width={48} height={48} alt="" referrerPolicy="no-referrer"/>}
      <p><b><Link href={brandPath(chosen.name)} prefetch={false}>{chosen.name}</Link></b><span>{chosen.posts.length} {chosen.posts.length===1?'post':'posts'} on the wall</span></p>
      <span className="wall-who-colors" aria-hidden="true">{chosen.colors.slice(0,5).map(c=><i key={c} style={{background:c}}/>)}</span>
      <Link className="ag-btn" href={`/kit?from=${encodeURIComponent(chosen.name)}#real`}>Start your kit from {chosen.name}</Link>
      <button onClick={()=>setWho(undefined)}>Show all brands</button>
    </div>}
    {found.length?<div className="wall" style={{gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`}}>{pages.map((col,c)=><div key={c}>{col.map(r=><PostTile key={r.id} r={r} onGone={()=>setGone(g=>[...g,r.id])}/>)}</div>)}</div>:
    <div className="gal-none"><h2>Nothing here yet</h2><p>No post matches that search{who?` from ${who}`:''}.</p><button className="ag-btn" onClick={()=>{setQuery('');setWho(undefined);setTopic(undefined);setMedia(undefined);}}>Show everything</button></div>}
    <section className="wall-faq"><h2>About this wall</h2><div>{ABOUT.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    {burn&&<p className="wall-burn">Run on Venice so far: <b>{burn.tokens.toLocaleString('en')}</b> tokens · <b>{burn.images.toLocaleString('en')}</b> {burn.images===1?'image':'images'} · <b>{burn.edits.toLocaleString('en')}</b> {burn.edits===1?'edit':'edits'} · <b>{burn.videos.toLocaleString('en')}</b> {burn.videos===1?'clip':'clips'}. <Link href="/mcp">How Blew uses Venice</Link></p>}
    <div className="mc"><div className="mc-end"><h2>Let your assistant search these</h2><Link className="ag-btn light" href="/mcp">Connect it</Link></div></div>
    <AgentFoot note="Posts belong to their authors and load from X. Being here is not an endorsement of Blew. Notes are ours."/>
  </main>;
}
