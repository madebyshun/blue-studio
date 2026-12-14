'use client';
import Link from 'next/link';
import {useState} from 'react';
import {TOPIC_NAMES,type Reference} from '../../../../packages/agents/references';

const short=(d:string)=>new Date(d).toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'});
/** One real post on the wall. The picture loads from X; if X no longer has it, the tile goes away. */
export default function PostTile({r,onGone}:{r:Reference;onGone?:()=>void}){
  const [gone,setGone]=useState(false);
  if(!r.shot||gone)return null;
  return <Link className="wall-tile" href={'/post/'+r.id} prefetch={false} style={{aspectRatio:`${r.shot.w}/${r.shot.h}`}} aria-label={`${r.name}, ${TOPIC_NAMES[r.topic]}. ${r.notice}`}>
    <img src={r.shot.src} width={r.shot.w} height={r.shot.h} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>{setGone(true);onGone?.();}}/>
    {r.media==='video'&&<em>Video</em>}
    <span>{r.shot.avatar&&<img src={r.shot.avatar} alt="" width={32} height={32} loading="lazy" decoding="async" referrerPolicy="no-referrer"/>}<b>{r.name}</b></span>
    <time dateTime={r.date}>{short(r.date)}</time>
  </Link>;
}
