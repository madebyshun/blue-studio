'use client';
import {useId,useState,type ReactNode} from 'react';

/** A row of tabs over one panel. The panels are rendered by the page and passed in, so they can be server content. */
export default function Tabs({labels,panels,label,className}:{labels:string[];panels:ReactNode[];label:string;className?:string}){
  const [at,setAt]=useState(0),id=useId();
  return <div className={className}>
    <div className="mk-tabs" role="tablist" aria-label={label}>{labels.map((t,i)=><button key={t} role="tab" id={`${id}t${i}`} aria-selected={at===i} aria-controls={`${id}p`} onClick={()=>setAt(i)}>{t}</button>)}</div>
    <div role="tabpanel" id={`${id}p`} aria-labelledby={`${id}t${at}`}>{panels[at]}</div>
  </div>;
}
