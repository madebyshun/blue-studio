'use client';
import {useMemo,useState} from 'react';
import Link from 'next/link';
import type {ModelEntry,Task} from '../../../../../packages/agents/models';

const NAMES:Record<Task,string>={image:'Image',edit:'Edit',video:'Video',upscale:'Upscale',speech:'Speech',music:'Music',transcribe:'Transcribe',text:'Text',embedding:'Embedding'};
const ORDER:Task[]=['image','edit','video','upscale','speech','music','transcribe','text','embedding'];
function price(m:ModelEntry){
  const p=m.price as {credits?:number;credits_from?:number;per?:string;listed_usd?:unknown}|undefined;
  if(p?.credits!==undefined)return `${p.credits} ${p.credits===1?'credit':'credits'} per ${p.per}`;
  if(p?.credits_from!==undefined)return `from ${p.credits_from} credits per ${p.per}`;
  if(m.task==='video')return 'quoted per clip';
  if(p?.listed_usd&&typeof p.listed_usd==='object'){
    const [key,value]=Object.entries(p.listed_usd)[0]??[];
    if(typeof value==='number')return `$${value} ${key==='input'?'per million tokens in':String(key).replaceAll('_',' ')}`;
  }
  return 'see Venice';
}
/** The whole catalog, filtered in the browser. What runs here is listed first. */
export default function ModelList({models,counts}:{models:ModelEntry[];counts:Partial<Record<Task,number>>}){
  const [task,setTask]=useState<Task|'here'>('here'),[query,setQuery]=useState('');
  const shown=useMemo(()=>{
    const words=query.toLowerCase().split(/\s+/).filter(Boolean);
    return models.filter(m=>(task==='here'?m.runs_here:m.task===task)&&words.every(w=>(m.name+' '+m.id+' '+m.about).toLowerCase().includes(w)));
  },[models,task,query]);
  return <>
    <div className="md-bar">
      <button aria-pressed={task==='here'} onClick={()=>setTask('here')}>Runs here <small>{models.filter(m=>m.runs_here).length}</small></button>
      {ORDER.filter(t=>counts[t]).map(t=><button key={t} aria-pressed={task===t} onClick={()=>setTask(t)}>{NAMES[t]} <small>{counts[t]}</small></button>)}
      <input type="search" aria-label="Search models" placeholder="Search models" value={query} onChange={e=>setQuery(e.target.value)}/>
    </div>
    {shown.length?<ul className="md-list">{shown.map(m=><li key={m.task+m.id}>
      <div><h2>{m.name}</h2><p>{m.about||'No description from Venice.'}</p><code>{m.id}</code></div>
      <dl>
        <div><dt>For</dt><dd>{NAMES[m.task]}{m.made_for&&m.made_for!==m.task?`, ${m.made_for.replaceAll('-',' ')}`:''}</dd></div>
        <div><dt>Price</dt><dd>{price(m)}</dd></div>
        <div><dt>Privacy</dt><dd>{m.privacy}</dd></div>
      </dl>
      {m.runs_here&&(m.task==='image'||m.task==='edit')?<Link className="ag-btn" href={`/create?model=${encodeURIComponent(m.id)}`} prefetch={false}>Use it</Link>
        :m.runs_here&&m.task==='upscale'?<Link className="ag-btn" href="/create?mode=upscale" prefetch={false}>Use it</Link>
        :m.runs_here?<Link className="ag-btn line" href="/mcp" prefetch={false}>Use it from your assistant</Link>:<span className="md-off">Not switched on yet</span>}
    </li>)}</ul>:<p className="md-none">No model matches that.</p>}
  </>;
}
