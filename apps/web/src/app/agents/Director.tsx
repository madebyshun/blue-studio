import {recommend,type Rival} from '../../../../../packages/agents/agency';
import {useRef,useState} from 'react';
import type {Brief} from '../../../../../packages/agents/pack';
import type {Role,Intent} from '../../../../../packages/agents/deliverables';
import {blindQuestions,tokens,explore,layout,proposals,type Composition} from '../../../../../packages/agents/director';
import {editorial} from '../../../../../packages/agents/editorial';

type Quote={approval:string;model:string;privacy:string;capMicros:number};
type Props={notes:string;write:(s:string)=>void;onIdeas:(v:Composition[])=>void;shot:(c:Composition)=>string;initial:Composition[];rivals:Rival[];draft:Brief;intent:Intent;role:Role;photo:string;select:(c?:Composition)=>void;applyImage:(s:string)=>void;index:number};
export default function Director({notes,write,onIdeas,shot,initial,rivals,draft,intent,role,photo,select,applyImage,index}:Props){
 const [ideas,show]=useState<Composition[]>(initial),[message,say]=useState('');
 const [quote,review]=useState<{q:Quote;payload:string}|null>(null);
 const [pending,wait]=useState(false);
 const seed=useRef(0),busy=useRef(false);
 const current=draft.composition;
 const [w,h]=[[1200,630],[1080,1080],[1080,1920]][index];
 const report=current&&layout(draft,current,w,h);
 const payload=(operation:string)=>JSON.stringify({operation,rivals,brief:draft,notes,role,audience:intent.audience,cta:intent.cta});
 const signature=payload('')+photo;
 const latest=useRef(signature);latest.current=signature;
 const revise=(patch:Partial<Composition>)=>{if(current)select({...current,...patch});review(null);};
 async function ask(operation:string,approval?:string){
   if(busy.current)return;
   if(!/^https?:$/.test(location.protocol)){say('Venice requires the local Blew server.');return;}
   busy.current=true;wait(true);review(null);say('');const request=payload(operation);
   try{
     const res=await fetch('/api/v1/director',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...JSON.parse(request),approval})});
     const data=await res.json();
     if(!res.ok){say(data.error);return;}
     if(signature!==latest.current){say('The brief changed. Your edits were kept.');return;}
     if(!approval){review({q:data,payload:request});return;}
     if(operation==='image'){applyImage(data.photo);say('Photo saved for this scene. Select another direction to produce it.');}
     else{const options=proposals.parse(data.ideas);show(options);onIdeas(options);select(recommend(draft,intent,options)[0].idea);say('Venice directions ready. The strongest readability score is selected.');}
   }catch{say(approval?'Check the previous Venice run before retrying.':'Quote unavailable. Use local exploration.');}
   finally{wait(false);busy.current=false;}
 }
 const op=quote&&JSON.parse(quote.payload).operation;
 return <div className="director">
   <label>Creative direction<textarea value={notes} maxLength={700} placeholder="e.g. bold sports editorial, cool shadows, quiet typography" onChange={e=>{write(e.target.value);review(null);}}/></label>
   <div className="controlsD"><button disabled={pending} onClick={()=>{
     const options=explore(draft,[notes,draft.fact,role,intent.audience,intent.cta,...rivals.map(r=>r.claim)].join(' '),++seed.current);
     show(options);onIdeas(options);select(recommend(draft,intent,options)[0].idea);review(null);say('Local layouts · same photo and approved copy.');
   }}>Explore 3 layouts</button>
   <button disabled={pending} onClick={()=>ask('concepts')}>Quote AI ideas</button></div>
   {!!ideas.length&&<div className="ideas">{ideas.map((c,i)=>{
     const svg=editorial({...draft,composition:c},draft.reference!,shot(c)||undefined)[index].svg;
     return <button key={i} aria-pressed={current?.name===c.name} onClick={()=>{select(c);review(null);}}><img alt={c.name} src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}/>{c.name}{recommend(draft,intent,ideas)[0].index===i?' · Best fit':''}</button>;
   })}</div>}
   {current&&report&&<>
     <p>{current.reason}</p>
     <div className="scaleD" aria-label="Brand scale">{tokens(draft.color||current.paper,current.paper).scale.map((hex,i)=><span key={i} title={hex} style={{background:hex}}/>)}</div>
     <details><summary>Blind review · show the artwork first</summary><ol>{blindQuestions.map(q=><li key={q}>{q}</li>)}</ol></details>
     <small>Text contrast {report.contrastRatio.toFixed(1)}:1 · {Math.floor(report.headlineSize)}px headline</small>
     {report.warnings.map(t=><p key={t}>{t}</p>)}
     <details><summary>Fine-tune this direction</summary>
       <div className="controlsD">{(['edge','font','align'] as const).map(k=><label key={k}>{k}<select value={current[k]} onChange={e=>revise({[k]:e.target.value})}>{({edge:['left','right','top','bottom'],font:['serif','sans','mono'],align:['start','middle','end']})[k].map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
       {(['share','scale','inset'] as const).map(k=><label key={k}>{k} · {Math.round(current[k]*100)}%<input type="range" min={{share:40,scale:65,inset:0}[k]} max={{share:68,scale:125,inset:7}[k]} value={Math.round(current[k]*100)} onChange={e=>revise({[k]:Number(e.target.value)/100})}/></label>)}
       <label>Scene for Venice<textarea maxLength={520} value={current.art} onChange={e=>{if(e.target.value.trim())revise({art:e.target.value});}}/></label>
     </details>
     <div className="controlsD"><button disabled={pending||!!photo} onClick={()=>ask('image')}>Quote this scene</button><button onClick={()=>{select();show([]);review(null);say('');}}>Reset layout</button></div>
   </>}
   {quote&&quote.payload===payload(op)&&<div className="estimate"><p>{quote.q.model} · {quote.q.privacy} · estimated reserve ${(quote.q.capMicros/1e6).toFixed(5)}</p>
   <p>Venice receives your brief and source notes{op==='image'?' and selected library image':''}. Your uploads stay local. Results are session-only. Save each scene before leaving.</p>
   <button onClick={()=>ask(op,quote.q.approval)}>Approve {op}</button><button onClick={()=>review(null)}>Cancel</button></div>}
   <p role="status">{pending?'Contacting Venice…':message}</p>
 </div>;
}
