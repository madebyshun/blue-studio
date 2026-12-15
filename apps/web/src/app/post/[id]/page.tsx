import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {FRAME_NAMES,FRAME_SAY} from '../../../../../../packages/agents/frames';
import {alike,PICTURED,TOPIC_NAMES,brandPath} from '../../../../../../packages/agents/references';
import {TOPIC_KIND,topicPath} from '../../../../../../packages/agents/topics';
import AgentNav,{AgentFoot} from '../../../components/AgentNav';
import PostTile from '../../../components/PostTile';
import Remake from './Remake';
import Stage from './Stage';
import Count from '../../../components/Count';

// One page per post on the wall, so a post has a link to share and to hand to an assistant.
export const dynamicParams=false;
export function generateStaticParams(){return PICTURED.map(r=>({id:r.id}));}
type Props={params:Promise<{id:string}>};
const find=async(p:Props['params'])=>{const {id}=await p;return PICTURED.find(r=>r.id===id);};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const r=await find(params);
  return r?{title:`${r.name}: a post worth studying (${TOPIC_KIND[r.topic]}) — Blew`,description:`${r.notice} ${r.borrow}`}:{};
}
export default async function Post({params}:Props){
  const r=await find(params);
  if(!r)notFound();
  const same=PICTURED.filter(x=>x.name===r.name&&x.id!==r.id),like=alike(r),shownAbove=new Set(like.map(x=>x.id)),more=PICTURED.filter(x=>x.topic===r.topic&&x.name!==r.name&&!shownAbove.has(x.id)).slice(0,9);
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav/></div><Count step="post"/>
    <div className="post">
      <div className="wall-stage"><Stage r={r}/></div>
      <div className="wall-info">
        <header>{r.shot?.avatar&&<img src={r.shot.avatar} alt="" width={44} height={44} referrerPolicy="no-referrer"/>}<p><b><Link href={brandPath(r.name)} prefetch={false} title={`Every post from ${r.name}`}>{r.name}</Link></b><span>@{r.handle}</span></p><Link href="/inspiration">All posts</Link></header>
        <h1>{r.notice}</h1>
        <p className="wall-borrow"><b>Borrow this</b>{r.borrow}</p>
        <Remake r={r}/>
      </div>
    </div>
    {r.frame&&like.length>0&&<section className="post-more"><h2><Link href={'/inspiration?look='+r.frame} prefetch={false}>More that look like this</Link></h2><p><b>{FRAME_NAMES[r.frame]}.</b> {FRAME_SAY[r.frame]}</p><div>{like.map(x=><PostTile key={x.id} r={x}/>)}</div></section>}
    {same.length>0&&<section className="post-more"><h2><Link href={brandPath(r.name)} prefetch={false}>More from {r.name}</Link></h2><div>{same.map(x=><PostTile key={x.id} r={x}/>)}</div></section>}
    {more.length>0&&<section className="post-more"><h2><Link href={topicPath(r.topic)}>More {TOPIC_KIND[r.topic]} posts</Link></h2><div>{more.map(x=><PostTile key={x.id} r={x}/>)}</div></section>}
    <AgentFoot note="Posts belong to their authors and load from X. Being here is not an endorsement of Blew. Notes are ours."/>
  </main>;
}
