'use client';
import {useState} from 'react';
import {postUrl,type Reference} from '../../../../../../packages/agents/references';
import Embed from '../../../components/Embed';
import Shot from '../../../components/Shot';

/** The picture first. A clip only loads X's player when the visitor asks for it. */
export default function Stage({r}:{r:Reference}){
  const [play,setPlay]=useState(false);
  if(play)return <Embed id={r.id} url={postUrl(r)} by={r.name}/>;
  return <>
    <Shot shot={r.shot!} alt={r.notice}/>
    {r.media==='video'&&<button className="ag-btn line" onClick={()=>setPlay(true)}>Play the clip from X</button>}
  </>;
}
