import {useState,useRef} from 'react';
import {evidence,repair,reviewPacket,reviewSchema,strategy,critic,type Review,type Rival} from '../../../../../packages/agents/agency';
import {blindQuestions} from '../../../../../packages/agents/director';
import type {Brief} from '../../../../../packages/agents/pack';
import type {Intent} from '../../../../../packages/agents/deliverables';

type Props={draft:Brief;intent:Intent;rivals:Rival[];setRivals:(r:Rival[])=>void;proof:string;files:string[];
  feedback?:Review;receive:(r:Review)=>void;approved:boolean;approve:(s:string)=>void;apply:(b:Brief)=>void;valid:boolean};
export default function Agency({draft,intent,rivals,setRivals,proof,files,feedback,receive,approved,approve,apply,valid}:Props){
 const [note,setNote]=useState(''),[r,edit]=useState<Rival>({name:'',source:'',claim:''});
 const [scanning,scan]=useState(false),[status,tell]=useState('');
 const key=JSON.stringify([draft.reference,draft.brand,rivals]);
 const latest=useRef(key);latest.current=key;
 async function discover(){
  scan(true);tell('');
  try{
   if(location.protocol==='file:')throw Error();
   const res=await fetch('/api/v1/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:draft.reference})});
   if(!res.ok)throw Error();
   const result=await res.json();
   if(latest.current!==key){tell('Sources changed. Scan again.');return;}
   const found:Rival[]=result.rivals.map((r:unknown)=>evidence.parse(r));
   const added=found.filter(f=>!rivals.some(r=>r.source===f.source)).slice(0,6-rivals.length);
   if(added.length)setRivals([...rivals,...added]);
   tell(found.length+' sites read · '+added.length+' added · existing notes kept. '+(result.unavailable.length?'Unavailable · '+result.unavailable.join(', '):'')+' '+new Date(result.checkedAt).toLocaleTimeString());
  }catch{tell('Research unavailable. Use the local server or add sources manually.');}
  finally{scan(false);}
 }
 const report=strategy(draft,intent,rivals);
 const crit=draft.composition?critic(draft,draft.composition,intent):null;
 const passed=!!(crit&&!crit.issues.length&&valid);
 function download(){
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([reviewPacket(proof,files)],{type:'text/html'}));
   link.download='first-impressions.html';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }
 return <div className="agencyReview">
  <details><summary>01 &nbsp; Strategy & research · {rivals.length} sources</summary>
   <p>{report.positioning}</p>
   <button disabled={scanning||rivals.length>=6} onClick={discover}>{scanning?'Reading sources…':'Research category online'}</button>
   <p>Checks two curated sites for this category. Only the category ID leaves the browser. Verify descriptions before use.</p>
   <small role="status">{status}</small>
   {report.comparisons.map((item,k)=><div key={item.source} className="rival">
    <a href={item.source} target="_blank" rel="noreferrer">{item.name} ↗</a>
    <p>{item.claim}</p>{item.sharedTerms.length>0&&<small>Also in your brief · {item.sharedTerms.join(', ')}</small>}
    <button onClick={()=>setRivals(rivals.filter((_,j)=>j!==k))}>Remove</button>
   </div>)}
   <p>Compare supplied observations. Verify claims at the source. Add a competitor color to compare swatches.</p>
   {(['name','source','claim','color'] as const).map(key=><label key={key}>{({name:'Competitor',source:'Source URL · HTTPS',claim:'Observed message',color:'Optional #hex'})[key]}<input maxLength={key==='name'?60:key==='source'?300:key==='color'?7:240} value={r[key]||''} onChange={e=>edit({...r,[key]:e.target.value})}/></label>)}
   <button disabled={rivals.length>=6} onClick={()=>{
     const parsed=evidence.safeParse({...r,color:r.color||undefined});
     if(!parsed.success||rivals.some(o=>o.source===r.source)){setNote('Add a name, unique HTTPS source, description and valid optional color.');return;}
     setRivals([...rivals,parsed.data]);edit({name:'',source:'',claim:''});setNote('');
   }}>Add source</button>
   {report.suggested&&<button onClick={()=>apply({...draft,color:report.suggested!,composition:draft.composition?{...draft.composition,paper:report.suggested!}:undefined})}>Use most distinct swatch · {report.suggested}</button>}
  </details>
  <details><summary>02 &nbsp; Design critic · {crit?crit.issues.length?crit.issues.length+' issues':'Checked 3 formats':'Select a direction'}</summary>
   {crit?<><p>{crit.scope}</p>{crit.checks.map(c=><p key={c.format}>{c.format} · {c.headline}px · {c.contrast}:1</p>)}
   {crit.issues.map(issue=><p key={issue}>{issue}</p>)}
   {crit.issues.length>0&&<button onClick={()=>{
     const fixed=repair(draft,intent,draft.composition!);
     apply({...draft,composition:fixed});setNote('Rechecked the layout. Copy and product facts stay unchanged.');
   }}>Optimize readability</button>}</>:<p>Use Explore 3 layouts or choose a Venice direction.</p>}
  </details>
  <details><summary>03 &nbsp; Blind review · {approved?'Approved':feedback?'Response received':'Pending'}</summary>
    <p>Send the standalone file to a reviewer. It contains all three artworks and five questions, without your brief. Import their response below.</p>
    <button disabled={!proof||!valid} onClick={download}>Export review HTML ↓</button>
    <label>Import reviewer JSON<input type="file" accept=".json" onChange={async e=>{
      const f=e.target.files?.[0];e.target.value='';if(!f)return;
      try{if(f.size>20000)throw Error();const reply=reviewSchema.parse(JSON.parse(await f.text()));
        if(!proof||reply.proof!==proof)throw Error();
        receive(reply);setNote('');
      }catch{setNote('Response is invalid or belongs to a different version.');}
    }}/></label>
    {feedback&&<>{feedback.answers.map((a,k)=><div key={k}><b>{blindQuestions[k]}</b><p>{a}</p></div>)}
    <button disabled={!passed||!rivals.length} onClick={()=>approve(approved?'':proof)}>{approved?'Reopen review':'Accept feedback & approve this proof'}</button>
    {(!passed||!rivals.length)&&<p>Resolve critic issues and provide at least one competitor source for final approval.</p>}</>}
  </details>
  <small role="status">{note}</small>
 </div>;
}
