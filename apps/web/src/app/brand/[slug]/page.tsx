import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {BRANDS,TOPIC_NAMES,brandPath,brandSlug,type Topic} from '../../../../../../packages/agents/references';
import {TOPIC_KIND,topicPath} from '../../../../../../packages/agents/topics';
import AgentNav,{AgentFoot} from '../../../components/AgentNav';
import PostTile from '../../../components/PostTile';

// One page per brand on the wall: every post of theirs we keep a link to, and what we think is worth borrowing from each.
// Nothing here says the brand uses Blew, and the notes are ours.
export const dynamicParams=false;
export function generateStaticParams(){return BRANDS.map(b=>({slug:brandSlug(b.name)}));}
type Props={params:Promise<{slug:string}>};
const find=async(p:Props['params'])=>{const {slug}=await p;return BRANDS.find(b=>brandSlug(b.name)===slug);};
const count=(n:number)=>`${n} ${n===1?'post':'posts'}`;
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const b=await find(params);
  return b?{title:`${b.name} on X: ${count(b.posts.length)} worth studying — Blew`,description:`${count(b.posts.length)} from ${b.name} on X, each with a note on why it works. ${b.posts[0].notice}`,alternates:{canonical:brandPath(b.name)}}:{};
}
export default async function BrandPage({params}:Props){
  const b=await find(params);
  if(!b)notFound();
  const handles=[...new Set(b.posts.map(p=>p.handle))];
  // Topics this brand posts about, most posts first, and other brands that share the first of them.
  const topics=[...b.posts.reduce((m,p)=>m.set(p.topic,(m.get(p.topic)??0)+1),new Map<Topic,number>())].sort((x,y)=>y[1]-x[1]);
  const near=BRANDS.filter(x=>x.name!==b.name&&x.posts.some(p=>p.topic===topics[0][0])).slice(0,14);
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="posts"/></div>
    <header className="br-head">
      <p className="tp-crumb"><Link href="/inspiration">Inspiration</Link><span aria-hidden="true">/</span>Brands</p>
      <div className="br-who">
        {b.avatar&&<img src={b.avatar} width={72} height={72} alt="" referrerPolicy="no-referrer"/>}
        <div><h1>{b.name}</h1><p>{handles.map(h=><a key={h} href={'https://x.com/'+h} target="_blank" rel="noreferrer">@{h}</a>)}<span>{count(b.posts.length)} on the wall</span></p></div>
      </div>
      <div className="tp-chips">{topics.map(([t,n])=><Link key={t} href={topicPath(t)}>{TOPIC_NAMES[t]}<small>{n}</small></Link>)}</div>
      <p className="br-go">
        <Link className="ag-btn" href={`/kit?from=${encodeURIComponent(b.name)}#real`} prefetch={false}>Start your kit from {b.name}</Link>
        <Link className="ag-btn line" href={'/inspiration?brand='+encodeURIComponent(b.name)} prefetch={false}>Search these posts</Link>
        <span className="wall-who-colors" title="Colors a remake of these posts starts from" aria-hidden="true">{b.colors.slice(0,5).map(c=><i key={c} style={{background:c}}/>)}</span>
      </p>
    </header>
    <div className="post-more tp-grid"><div>{b.posts.map(r=><PostTile key={r.id} r={r}/>)}</div></div>
    <section className="tp-sec br-notes">
      <h2>What to borrow from {b.name}</h2>
      <ul>{b.posts.slice(0,5).map(p=><li key={p.id}><Link href={'/post/'+p.id} prefetch={false}><b>{TOPIC_NAMES[p.topic]}</b><span>{p.borrow}</span></Link></li>)}</ul>
    </section>
    {near.length>0&&<section className="tp-sec">
      <h2>More brands with {TOPIC_KIND[topics[0][0]]} posts</h2>
      <div className="tp-chips">{near.map(x=><Link key={x.name} href={brandPath(x.name)} prefetch={false}>
        {x.avatar&&<img src={x.avatar} width={28} height={28} alt="" loading="lazy" referrerPolicy="no-referrer"/>}{x.name}<small>{x.posts.length}</small>
      </Link>)}</div>
    </section>}
    <AgentFoot note={`These posts belong to ${b.name} and load from X. Being here is not an endorsement of Blew. Notes are ours.`}/>
  </main>;
}
