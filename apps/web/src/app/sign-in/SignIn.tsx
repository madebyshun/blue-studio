'use client';
import {useState,type FormEvent} from 'react';
import {post} from '../../components/account-api';
export default function SignIn({next,early}:{next:string;early?:boolean}){
  const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState<{id:string;localCode?:string}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      if(!sent)setSent(await post('start',{email}));
      else{await post('verify',{id:sent.id,code});location.assign(next);return;}
    }catch(x){setError((x as Error).message);}
    setBusy(false);
  }
  return <form onSubmit={submit} className="door-form">
    <h1>{!sent?(early?'Join the list':'Sign in'):sent.localCode?'Enter your code':'Check your email'}</h1>
    {sent?<>
      <p>{sent.localCode?<>This server runs on your computer and sends no email. Your code is <strong>{sent.localCode}</strong>.</>:<>We sent a six digit code to {email}. It works for ten minutes.</>}</p>
      <label>Code<input key="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={code} onChange={e=>setCode(e.target.value)}/></label>
    </>:<>
      <p>{early?'Blew is opening in small groups. Enter your email to join the list. If you already joined, the same box signs you in. Posts, logos and brand kits are free today. We email you once, when your credits for pictures are ready. No password, no card.':'Enter your email and we’ll send a code. New accounts start with trial credits. No password, no card.'}</p>
      <label>Email<input key="email" type="email" autoComplete="email" required maxLength={200} value={email} onChange={e=>setEmail(e.target.value)}/></label>
    </>}
    <p className="gal-error" role="alert">{error}</p>
    <button className="ag-btn" disabled={busy}>{sent?'Continue':'Send code'}</button>
    {sent&&<button type="button" className="door-link" onClick={()=>{setSent(undefined);setCode('');setError('');}}>Use another email</button>}
  </form>;
}
