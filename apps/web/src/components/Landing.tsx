'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {render,type Post} from '../../../../packages/agents/posts';
import {FRAMES,FRAME_FACE,FRAME_NAMES,FRAME_SAY,type Frame} from '../../../../packages/agents/frames';
import {BRANDS,MEDIA,PICTURED,TOPICS,TOPIC_NAMES,brandPath,findReferences,mixed,starter,type Media,type Reference,type Topic} from '../../../../packages/agents/references';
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
  // Two is what a phone keeps, so the pictures do not jump there once the page wakes up.
  const [n,set]=useState(2);
  useEffect(()=>{const read=()=>set(innerWidth<640?2:innerWidth<1100?3:innerWidth<1700?4:5);read();addEventListener('resize',read);return()=>removeEventListener('resize',read);},[]);
  return n;
}
// Three real posts beside what Blew draws from their structure. The words on our side are examples.
const PAIRS:[id:string,words:Partial<Post>][]=[
  ['2112574570553393254',{figure:'$12M',headline:'Series A',detail:'To build the calm inbox.',points:['Lead investor','Second investor','Third investor']}],
  ['2084638932025975027',{detail:'One inbox for both teams.'}],
  ['2069833416246473123',{headline:'Open studio night',label:'Free entry',detail:'Day, place and city'}]
];
const pairs=PAIRS.map(([id,words])=>({r:PICTURED.find(r=>r.id===id),words})).filter((p):p is {r:Reference;words:Partial<Post>}=>!!p.r);
/** The three real posts with the same structure redrawn for the visitor's own brand, or for "Your brand" until one is set. */
export function useRemade(gone:string[]=[]){
  const [brand]=useBrand(),letters=useLetters(brand);
  const shown=useMemo(()=>pairs.filter(({r})=>!gone.includes(r.id)).map(({r,words})=>{const [post,l]=drawable(withLogo({...starter(r,brand.name.trim()||'Your brand',brand.color),...words},brand),letters);return {r,mine:uri(render(post,['wide'],undefined,l)[0].svg)};}),[brand,letters,gone]);
  return {brand,shown};
}
// The wall opens with this many and grows by the same amount, so the brands, the questions and the footer stay within reach.
const STEP=120,SEEN='blew-wall-shown';
/** X serves the same picture in several sizes. The smallest is enough for a filter. */
const small=(src:string)=>src.replace('name=medium','name=small');
const ABOUT:[string,string][]=[
  ['How are posts picked?','By hand, against a written standard. The picture has to be a graphic you could build yourself, carry one idea, stay within two colors, and read at the size of a phone. Photos, portraits, webinar cards and cluttered screenshots are left out. No brand has more than five posts.'],
  ['Can I reuse a post?','No. Each post belongs to the team that made it. Borrow its structure: where the number sits, how much is left empty, what is cropped. Make it yours then draws a new post with your own words.'],
  ['What does Make it yours give me?','A post with the layout, the background and the shape of the one beside it, in your name, color and logo. Change any of it, pick one of five sizes, and save it as PNG and as SVG you can still edit. It is free and needs no account.'],
  ['What needs an account?','Connecting your assistant, and making pictures or video with Venice. Those always show a price before anything runs.'],
  ['Where do the pictures load from?','From X. Blew keeps the link and its own notes, not a copy, so credit stays with the author.']
];
/** Inspiration: a wall of real posts, the way posts.design shows them. Each one opens on its own page. */
export default function Landing(){
  const [query,setQuery]=useState(''),[who,setWho]=useState<string>(),[topic,setTopic]=useState<Topic>(),[media,setMedia]=useState<Media>(),[frame,setFrame]=useState<Frame>(),[gone,setGone]=useState<string[]>([]),columns=useColumns();
  // A look on a post page links here with ?look=, and a brand name with ?brand=, so one tap opens every post that shares it.
  // The search and the filters live in the address, so going back from a post, reloading or sharing the link keeps them.
  const [ready,setReady]=useState(false);
  useEffect(()=>{const at=new URLSearchParams(location.search),q=at.get('q'),b=at.get('brand'),t=at.get('topic'),m=at.get('type'),l=at.get('look');if(q)setQuery(q.slice(0,60));if(b&&BRANDS.some(x=>x.name===b))setWho(b);if(t&&(TOPICS as readonly string[]).includes(t))setTopic(t as Topic);if(m&&(MEDIA as readonly string[]).includes(m))setMedia(m as Media);if(l&&(FRAMES as readonly string[]).includes(l))setFrame(l as Frame);setReady(true);},[]);
  useEffect(()=>{if(!ready)return;const p=new URLSearchParams();if(query)p.set('q',query);if(who)p.set('brand',who);if(topic)p.set('topic',topic);if(frame)p.set('look',frame);if(media)p.set('type',media);const s=p.toString();window.history.replaceState(null,'',location.pathname+(s?'?'+s:'')+location.hash);},[ready,query,who,topic,media,frame]);
  // Everything but the look, so each look can say how many posts it would leave.
  const before=useMemo(()=>findReferences({query,topic,media}).filter(r=>r.shot&&!gone.includes(r.id)&&(!who||r.name===who)),[query,who,topic,media,gone]);
  const open=!query&&!who&&!topic&&!media&&!frame;
  const found=useMemo(()=>frame?before.filter(r=>r.frame===frame):open?mixed(before):before,[before,frame,open]);
  // On the open wall, what Blew does with a post comes after two dozen of them: late enough to have seen the point, early enough to be seen.
  const [limit,setLimit]=useState(STEP);
  // Coming back from a post finds the wall as long as it was left.
  useEffect(()=>{try{const n=Number(sessionStorage.getItem(SEEN));if(n>STEP)setLimit(n);}catch{}},[]);
  const more=()=>setLimit(n=>{try{sessionStorage.setItem(SEEN,String(n+STEP));}catch{}return n+STEP;});
  const cut=open?24:limit,left=found.length-limit;
  const top=useMemo(()=>wall(found.slice(0,cut),columns),[found,cut,columns]),rest=useMemo(()=>wall(open?found.slice(cut,limit):[],columns),[found,open,cut,limit,columns]);
  // Real counts of what this server has run on Venice, read after the page loads so the page itself stays static.
  const [burn,setBurn]=useState<{tokens:number;images:number;edits:number;videos:number;calls:number}>();
  useEffect(()=>{fetch('/api/v1/status').then(r=>r.json()).then(s=>{if(s?.venice?.usage?.calls)setBurn(s.venice.usage);}).catch(()=>{});},[]);
  const {brand,shown}=useRemade(gone),chosen=BRANDS.find(b=>b.name===who),mine=brand.name.trim();
  const reset=()=>{setQuery('');setWho(undefined);setTopic(undefined);setMedia(undefined);setFrame(undefined);};
  const posts=(pages:Reference[][])=><div className="wall" style={{gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`}}>{pages.map((col,c)=><div key={c}>{col.map(r=><PostTile key={r.id} r={r} onGone={()=>setGone(g=>[...g,r.id])}/>)}</div>)}</div>;
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="posts" skip="#wall"><input className="wall-search" type="search" aria-label="Search posts" placeholder="Search brands, topics, looks" value={query} onChange={e=>setQuery(e.target.value)}/></AgentNav></div>
    <div className="wall-hero short">
      <h1>See what <em>{BRANDS.length}&nbsp;brands</em> actually&nbsp;post.</h1>
      <p>{PICTURED.length} real posts from X. Open one to see why it works, then make it yours.</p>
    </div>
    <div className="wall-bar" id="wall">
      <button aria-pressed={!topic} onClick={()=>setTopic(undefined)}>Everything</button>
      {TOPICS.map(t=><button key={t} aria-pressed={topic===t} onClick={()=>setTopic(t)}>{TOPIC_NAMES[t]}</button>)}
      <select aria-label="Brand" value={who??''} onChange={e=>setWho(e.target.value||undefined)}><option value="">Brand</option>{[...BRANDS].sort((a,b)=>a.name.localeCompare(b.name)).map(b=><option key={b.name} value={b.name}>{b.name} ({b.posts.length})</option>)}</select>
      <select aria-label="Type" value={media??''} onChange={e=>setMedia((e.target.value||undefined) as Media|undefined)}><option value="">Type</option><option value="video">Video</option><option value="image">Image</option><option value="link">Link preview</option></select>
    </div>
    <div className="wall-kinds" role="group" aria-label="Look">{FRAMES.map(f=>{const face=PICTURED.find(r=>r.id===FRAME_FACE[f]),n=before.filter(r=>r.frame===f).length;
      return <button key={f} aria-pressed={frame===f} disabled={!n&&frame!==f} title={FRAME_SAY[f]} onClick={()=>setFrame(frame===f?undefined:f)}>
        <i aria-hidden="true">{face?.shot&&<img src={small(face.shot.src)} width={face.shot.w} height={face.shot.h} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display='none';}}/>}</i><span>{FRAME_NAMES[f]}<small>{n}</small></span>
      </button>;})}</div>
    {chosen&&<div className="wall-who">
      {chosen.avatar&&<img src={chosen.avatar} width={48} height={48} alt="" referrerPolicy="no-referrer"/>}
      <p><b><Link href={brandPath(chosen.name)} prefetch={false}>{chosen.name}</Link></b><span>{chosen.posts.length} {chosen.posts.length===1?'post':'posts'} on the wall</span></p>
      <span className="wall-who-colors" aria-hidden="true">{chosen.colors.slice(0,5).map(c=><i key={c} style={{background:c}}/>)}</span>
      <Link className="ag-btn" href={`/kit?from=${encodeURIComponent(chosen.name)}#real`}>Start your kit from {chosen.name}</Link>
      <button onClick={()=>setWho(undefined)}>Show all brands</button>
    </div>}
    {found.length?posts(top):
    <div className="gal-none"><h2>Nothing here yet</h2><p>No post matches that search{who?` from ${who}`:''}.</p><button className="ag-btn" onClick={reset}>Show everything</button></div>}
    {shown.length>0&&<section className="wall-yours" id="remade">
      <h2>Like one? Get it back with your name on it.</h2>
      <p>Open any post and type your brand. Blew redraws the structure with your words, color and logo. Free, no account.</p>
      <div className="wall-pairs">{shown.map(({r,mine})=><Link key={r.id} href={'/post/'+r.id+'#yours'} prefetch={false} aria-label={`${r.name}’s post, and the same structure with your name`}>
        <figure><img src={r.shot!.src} width={r.shot!.w} height={r.shot!.h} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setGone(g=>[...g,r.id])}/><figcaption>{r.name}’s post</figcaption></figure>
        <figure><img src={mine} width={1200} height={630} alt=""/><figcaption>Yours</figcaption></figure>
      </Link>)}</div>
      <Link className="ag-btn" href="/kit">{mine?`Change the ${mine} kit`:'Set your brand once'}</Link>
    </section>}
    {rest.some(col=>col.length>0)&&posts(rest)}
    {left>0&&<p className="wall-more"><button className="ag-btn" onClick={more}>Show {Math.min(STEP,left)} more</button><span>{limit} of {found.length} posts</span></p>}
    <section className="wall-all"><h2>Every brand on the wall</h2><div className="tp-chips">{BRANDS.map(b=><Link key={b.name} href={brandPath(b.name)} prefetch={false}>{b.avatar&&<img src={b.avatar} width={28} height={28} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display='none';}}/>}{b.name}<small>{b.posts.length}</small></Link>)}</div></section>
    <section className="wall-faq"><h2>About this wall</h2><div>{ABOUT.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    {burn&&<p className="wall-burn">Run on Venice so far: <b>{burn.tokens.toLocaleString('en')}</b> tokens · <b>{burn.images.toLocaleString('en')}</b> {burn.images===1?'image':'images'} · <b>{burn.edits.toLocaleString('en')}</b> {burn.edits===1?'edit':'edits'} · <b>{burn.videos.toLocaleString('en')}</b> {burn.videos===1?'clip':'clips'}. <Link href="/mcp">How Blew uses Venice</Link></p>}
    <div className="mc"><div className="mc-end"><h2>Let your assistant search these</h2><Link className="ag-btn light" href="/mcp">Connect it</Link></div></div>
    <AgentFoot note="Posts belong to their authors and load from X. Being here is not an endorsement of Blew. Notes are ours."/>
  </main>;
}
