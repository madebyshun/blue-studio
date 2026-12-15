import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {BRANDS,PICTURED,TOPICS,TOPIC_NAMES,brandPath,type Topic} from '../../../../../../packages/agents/references';
import {TOPIC_KIND,topicPath} from '../../../../../../packages/agents/topics';
import {LESSONS,postsOf} from '../../../../../../packages/agents/patterns';
import AgentNav,{AgentFoot} from '../../../components/AgentNav';
import Count from '../../../components/Count';
import PostTile from '../../../components/PostTile';
import Wire from '../../../components/Wire';

// One page per topic on the wall, so "funding posts" has an address of its own to share, search for and hand to an assistant.
// The words are ours; every count comes from the wall itself.
const LEAD:Record<Topic,string>={
  launch:'How teams show a new product in one picture or clip: what goes in the frame, what is left out, and where the name sits.',
  'ui-ux':'How teams show an interface so people understand it: which screen, how much of it, and what sits around it.',
  update:'How teams announce a new feature or version without a wall of text.',
  funding:'How teams announce a round: where the number sits, who is named, and how little else is on the picture.',
  milestone:'How teams mark a number worth sharing, from users to years.',
  hiring:'How teams ask for people: the role, the tone, and what the picture says about the place.',
  brand:'New logos, new looks and identity work, shown the way the studios and teams posted them.',
  event:'How teams invite people to a day and a place, and what they show afterwards.',
  partnership:'How two names share one picture without either one getting lost.'
};
const FAQ:[string,string][]=[
  ['Can I reuse one of these posts?','No. Each post belongs to the team that made it. Borrow its structure: where the number sits, how much is left empty, what is cropped. Open a post and Make it yours draws a new one with your own words.'],
  ['How are they picked?','By hand. A post has to come from a brand or studio people recognise, and its picture has to be strong enough to learn from.'],
  ['Can my assistant search these?','Yes. Connect Blew to your assistant and ask for posts by topic, brand or look. Searching and remaking are free.']
];
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
const of=(t:Topic)=>PICTURED.filter(r=>r.topic===t);
const names=(t:Topic)=>new Set(of(t).map(r=>r.name));

export const dynamicParams=false;
export function generateStaticParams(){return TOPICS.map(topic=>({topic}));}
type Props={params:Promise<{topic:string}>};
const find=async(p:Props['params'])=>{const {topic}=await p;return (TOPICS as readonly string[]).includes(topic)?topic as Topic:undefined;};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const t=await find(params);
  if(!t)return {};
  const n=of(t).length,b=names(t).size;
  return {title:`${cap(TOPIC_KIND[t])} post examples: ${n} real posts from ${b} brands — Blew`,description:`${n} real ${TOPIC_KIND[t]} posts from ${b} brands on X. ${LEAD[t]}`,alternates:{canonical:topicPath(t)}};
}
export default async function TopicPage({params}:Props){
  const t=await find(params);
  if(!t)notFound();
  const posts=of(t),who=names(t),brands=BRANDS.filter(b=>who.has(b.name)),kind=TOPIC_KIND[t],lesson=LESSONS[t];
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="posts"/></div><Count step="wall"/>
    <div className="wall-hero tp-hero">
      <p className="tp-crumb"><Link href="/inspiration">Inspiration</Link><span aria-hidden="true">/</span>{TOPIC_NAMES[t]}</p>
      <h1>{cap(kind)} posts <em>worth&nbsp;studying.</em></h1>
      <p>{posts.length} real {posts.length===1?'post':'posts'} from {brands.length} {brands.length===1?'brand':'brands'}. {LEAD[t]}</p>
      <p><Link className="ag-btn" href={'/post/'+(lesson?.patterns[0].ids[0]??posts[0].id)+'#yours'}>Make yours</Link><Link className="ag-btn line" href="/mcp">Connect your assistant</Link></p>
    </div>
    <nav className="wall-bar" aria-label="Topics">
      <Link href="/inspiration">Everything</Link>
      {TOPICS.map(x=><Link key={x} href={topicPath(x)} aria-current={x===t?'page':undefined}>{TOPIC_NAMES[x]}</Link>)}
    </nav>
    {lesson&&<section className="ls"><h2>{lesson.hook}</h2><p>{lesson.fact}</p>
      <ul>{lesson.patterns.map(p=><li key={p.name}><div className="ls-wire"><Wire kind={p.wire} width={100} unit="cqw" radius={18}/></div><h3>{p.name}</h3><p>{p.say}</p>
        <p className="ls-who">{postsOf(p).map(r=><Link key={r.id} href={'/post/'+r.id} prefetch={false}>{r.name}</Link>)}</p></li>)}</ul></section>}
    <div className="post-more tp-grid"><div>{posts.map(r=><PostTile key={r.id} r={r}/>)}</div></div>
    <section className="tp-sec">
      <h2>Brands with {kind} posts</h2>
      <div className="tp-chips">{brands.map(b=><Link key={b.name} href={brandPath(b.name)} prefetch={false}>
        {b.avatar&&<img src={b.avatar} width={28} height={28} alt="" loading="lazy" referrerPolicy="no-referrer"/>}{b.name}<small>{b.posts.filter(p=>p.topic===t).length}</small>
      </Link>)}</div>
    </section>
    <section className="wall-faq"><h2>About these posts</h2><div>{FAQ.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    <section className="tp-sec">
      <h2>Other topics</h2>
      <div className="tp-chips">{TOPICS.filter(x=>x!==t).map(x=><Link key={x} href={topicPath(x)}>{TOPIC_NAMES[x]}<small>{of(x).length}</small></Link>)}</div>
    </section>
    <AgentFoot note="Posts belong to their authors and load from X. Being here is not an endorsement of Blew. Notes are ours."/>
  </main>;
}
