'use client';
import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {post} from './account-api';

// Only the fact that this browser joined is kept here, never the email.
const JOINED='blew-joined';
/** One field: an email for the list. No code, no password. The server answers the same whether or not it knew the email. */
export default function Join({listed=false,id}:{listed?:boolean;id?:string}){
  const [email,setEmail]=useState(''),[done,setDone]=useState(listed),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{try{if(localStorage.getItem(JOINED))setDone(true);}catch{/* private mode */}},[]);
  async function submit(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{await post('join',{email});setDone(true);try{localStorage.setItem(JOINED,'1');}catch{/* private mode */}}
    catch(x){setError((x as Error).message);}
    setBusy(false);
  }
  if(done)return <div className="cl-done" role="status"><p><b>You’re on the list.</b> We’ll email you once, when your credits are ready.</p>
    {!listed&&<button type="button" className="cr-link" onClick={()=>{setDone(false);setEmail('');try{localStorage.removeItem(JOINED);}catch{/* private mode */}}}>Use another email</button>}</div>;
  return <form className="cl-join" id={id} onSubmit={submit}>
    <input aria-label="Email" placeholder="you@example.com" type="email" autoComplete="email" required maxLength={200} value={email} onChange={e=>setEmail(e.target.value)}/>
    <button className="ag-btn" disabled={busy}>{busy?'Joining…':'Join the list'}</button>
    <p className="gal-error" role="alert">{error}</p>
  </form>;
}
/** What to do while waiting. Everything here is free and needs no account. */
export function Meanwhile(){
  return <p className="cl-mean">Free today, with no account: <Link href="/inspiration">remake a real post</Link> or <Link href="/kit">draw a brand kit</Link>.</p>;
}
