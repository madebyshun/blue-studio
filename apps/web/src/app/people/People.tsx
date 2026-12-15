'use client';
import {useRef,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';

type Line={waiting:number;granted:number};
type Look={people:{id:string;email:string}[];credits:number;most:number;left:number;over:boolean};
type Done={people:string[];credits:number;already:number;sent:number;failed:string[]};
async function call<T>(action:'look'|'let-in',body:object):Promise<T>{
  const r=await fetch('/api/people/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);
  if(!r)throw new Error(action==='look'?'No connection. Try again.':'No answer came back. Pressing again is safe: nobody gets credits twice.');
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'Something went wrong. Try again.');
  return data;
}
const usd=(n:number)=>n.toFixed(2)+' USD',people=(n:number)=>n===1?'1 person':n+' people';
const day=(v:number)=>new Date(v).toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'});
/** Pick who and how many credits, see exactly what that does, then say yes. */
export default function People({line,waiting,money,mail,mine}:{line:Line;waiting:{id:string;email:string;joined:number}[];money:{cap:number;used:number;unused:number};mail:boolean;mine:string}){
  const router=useRouter(),form=useRef<HTMLFormElement>(null),sending=useRef(false),[one,setOne]=useState(true),[email,setEmail]=useState(mine),[next,setNext]=useState('10'),[credits,setCredits]=useState('100'),[notify,setNotify]=useState(mail);
  const [seen,setSeen]=useState<Look>(),[done,setDone]=useState<Done>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  // Any change to the form makes the shown list out of date, so it goes away and has to be looked at again.
  const edit=<T,>(set:(v:T)=>void)=>(v:T)=>{set(v);setSeen(undefined);setError('');};
  async function look(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');setDone(undefined);setSeen(undefined);
    try{setSeen(await call<Look>('look',{...(one?{email}:{next:Number(next)}),credits:Number(credits)}));}catch(x){setError((x as Error).message);}
    setBusy(false);
  }
  async function yes(){
    // The ref stops a double press at once; the busy state only arrives with the next draw.
    if(!seen||sending.current)return;
    sending.current=true;setBusy(true);setError('');
    try{setDone(await call<Done>('let-in',{ids:seen.people.map(p=>p.id),credits:seen.credits,notify}));setSeen(undefined);setEmail('');router.refresh();}catch(x){setError((x as Error).message);}
    sending.current=false;setBusy(false);
  }
  return <div className="st pp">
    <header><h1>Let people in</h1><p>Only you can open this page. Credits open Create for people on the list, and each credit is a promise to pay Venice up to one US cent.</p></header>
    <ul className="hm-facts">
      <li><b>{line.waiting}</b><span>waiting</span></li>
      <li><b>{line.granted}</b><span>let in</span></li>
      <li><b>{money.used.toFixed(2)}</b><span>USD spent or set aside, of {money.cap.toFixed(2)}</span></li>
      <li><b>{money.unused.toFixed(2)}</b><span>USD in credits not used yet</span></li>
    </ul>
    <section>
      <h2>Who gets in</h2>
      <form className="pp-form" ref={form} onSubmit={look}>
        <div className="pp-who" role="group" aria-label="Who"><button type="button" aria-pressed={one} onClick={()=>edit(setOne)(true)}>One person</button><button type="button" aria-pressed={!one} onClick={()=>edit(setOne)(false)}>Next in line</button></div>
        {one?<label key="email">Email<input type="email" required maxLength={200} autoComplete="off" value={email} onChange={e=>edit(setEmail)(e.target.value)} placeholder="name@example.com"/></label>
          :<label key="next">How many people<input type="number" required min={1} max={50} inputMode="numeric" value={next} onChange={e=>edit(setNext)(e.target.value)}/></label>}
        <label>Credits each<input type="number" required min={1} max={500} inputMode="numeric" value={credits} onChange={e=>edit(setCredits)(e.target.value)}/></label>
        <label className="pp-tick"><input type="checkbox" checked={notify} disabled={!mail} onChange={e=>setNotify(e.target.checked)}/>{mail?'Email them that their credits are ready':'This server can’t send email yet'}</label>
        {!seen&&<button className="ag-btn" disabled={busy}>{busy?'Looking…':'Check before letting in'}</button>}
      </form>
      {seen&&<div className="pp-sure" role="status">
        <p><b>{people(seen.people.length)}, {seen.credits} credits each.</b> Up to {usd(seen.most)} of Venice’s price.{notify?' Each gets one email.':' No email is sent.'}</p>
        <ul>{seen.people.map(p=><li key={p.id}>{p.email}</li>)}</ul>
        {seen.over&&<p className="pp-warn">All credits together would be more than the {usd(seen.left)} left under this server’s limit. When the limit is reached, pictures stop for everyone.</p>}
        <p className="pp-go"><button className="ag-btn" onClick={yes} disabled={busy}>{busy?'Letting in…':`Let ${seen.people.length===1?'this person':'these '+seen.people.length} in`}</button><button className="ag-btn line" onClick={()=>setSeen(undefined)} disabled={busy}>Cancel</button></p>
      </div>}
      {done&&<div className="pp-sure" role="status">
        <p><b>{done.people.length?`${people(done.people.length)} let in with ${done.credits} credits${done.people.length===1?'':' each'}.`:'Nobody new was let in.'}</b>{done.already>0&&` ${people(done.already)} ${done.already===1?'was':'were'} in already.`}{done.sent>0&&` ${done.sent===1?'1 email':done.sent+' emails'} sent.`}</p>
        {done.failed.length>0&&<><p className="pp-warn">These have their credits, but no email went out. Tell them yourself:</p><ul>{done.failed.map(e=><li key={e}>{e}</li>)}</ul></>}
      </div>}
      <p className="gal-error" role="alert">{error}</p>
    </section>
    <section>
      <h2>Waiting</h2>
      {waiting.length?<ol className="pp-list">{waiting.map(p=><li key={p.id}><span><b>{p.email}</b>Joined {day(p.joined)}</span><button type="button" onClick={()=>{setOne(true);setDone(undefined);edit(setEmail)(p.email);form.current?.scrollIntoView({block:'center'});}} aria-label={'Pick '+p.email}>Pick</button></li>)}</ol>:<p>Nobody is waiting.</p>}
      {line.waiting>waiting.length&&<p className="st-note">The first {waiting.length} of {line.waiting}, in the order they joined.</p>}
    </section>
  </div>;
}
