'use client';
import {useEffect,useRef,useState} from 'react';

/** Two versions of one picture behind a handle: what went in on the left, what came back on the right. */
export function Split({before,after,alt,label,checks=false}:{before:string;after:string;alt:string;label:string;checks?:boolean}){
  const [at,setAt]=useState(50);
  return <div className={checks?'cl-split checks':'cl-split'} style={{'--at':at+'%'} as React.CSSProperties}>
    <img className="a" src={after} width={1280} height={800} alt={alt} loading="lazy"/><img className="b" src={before} width={1280} height={800} alt="" loading="lazy"/>
    <span className="cl-mark l">Before</span><span className="cl-mark r">After</span>
    <input type="range" min={0} max={100} value={at} onChange={e=>setAt(Number(e.target.value))} aria-label={label}/>
  </div>;
}
/** A silent clip that plays only while it is on screen, and never by itself for people who ask for less motion. */
export function Clip({src,poster,alt}:{src:string;poster:string;alt:string}){
  const film=useRef<HTMLVideoElement>(null);
  useEffect(()=>{
    const v=film.current;if(!v||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const seen=new IntersectionObserver(([e])=>{if(e.isIntersecting)void v.play().catch(()=>{});else v.pause();},{threshold:.4});
    seen.observe(v);return()=>seen.disconnect();
  },[]);
  return <video ref={film} src={src} poster={poster} width={1280} height={716} aria-label={alt} controls muted loop playsInline preload="none"/>;
}
