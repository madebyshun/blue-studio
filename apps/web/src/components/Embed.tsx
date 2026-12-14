'use client';
import {useEffect,useRef,useState} from 'react';
// X draws the post, so it stays current, credited and unmodified. The script loads once, when a post is near the screen.
type Widgets={widgets:{createTweet:(id:string,el:HTMLElement,o:object)=>Promise<HTMLElement|undefined>}};
let loading:Promise<Widgets>|undefined;
function widgets(){
  return loading??=new Promise((done,fail)=>{
    const w=window as unknown as {twttr?:Widgets&{ready:(f:(t:Widgets)=>void)=>void}};
    const s=document.createElement('script');s.src='https://platform.twitter.com/widgets.js';s.async=true;
    s.onload=()=>w.twttr?w.twttr.ready(done):fail();s.onerror=()=>{loading=undefined;fail();};
    document.head.append(s);
  });
}
export default function Embed({id,url,by}:{id:string;url:string;by:string}){
  const box=useRef<HTMLDivElement>(null),[state,setState]=useState<'waiting'|'shown'|'failed'>('waiting');
  useEffect(()=>{
    const el=box.current!;let live=true;
    const seen=new IntersectionObserver(([e])=>{
      if(!e.isIntersecting)return;
      seen.disconnect();
      widgets().then(t=>{if(live)return t.widgets.createTweet(id,el,{dnt:true,conversation:'none',align:'center',theme:'dark'}).then(x=>{if(live)setState(x?'shown':'failed');});}).catch(()=>{if(live)setState('failed');});
    },{rootMargin:'500px'});
    seen.observe(el);
    return ()=>{live=false;seen.disconnect();el.replaceChildren();};
  },[id]);
  return <div className="ref-embed" data-state={state}>
    {state!=='shown'&&<p>{state==='failed'?'This post can’t be shown here.':'Loading the post from X.'} <a href={url} target="_blank" rel="noreferrer">Open it on X</a></p>}
    <div ref={box} aria-label={'Post by '+by}/>
  </div>;
}
