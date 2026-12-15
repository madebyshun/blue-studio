'use client';
import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import Join from './Join';
import {post} from './account-api';

type Who={signedIn:boolean;early:boolean};
/**
 * Asks for an email at the moment someone has just saved a graphic: they have something worth coming back for.
 * Saving never waits for it. Signed-in people see nothing.
 */
export default function JoinList(){
  const [who,setWho]=useState<Who>(),[email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState<{id:string;localCode?:string}>();
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[joined,setJoined]=useState(false);
  useEffect(()=>{post<Who>('me').then(setWho).catch(()=>{});},[]);
  if(!who||who.signedIn&&!joined)return null;
  // While Create is closed the list takes just the email. Once it is open, the same spot signs people in.
  if(who.early)return <div className="join"><p><b>Saved.</b> Want a picture to go with it? Create is opening in small groups. Leave your email and we’ll tell you once, when your credits are ready.</p><Join/></div>;
  async function submit(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      if(!sent)setSent(await post('start',{email}));
      else{await post('verify',{id:sent.id,code});setJoined(true);}
    }catch(x){setError((x as Error).message);}
    setBusy(false);
  }
  if(joined)return <div className="join" role="status"><p><b>You’re signed in.</b> Make a picture to go with it on <Link href="/create">Create</Link>.</p></div>;
  return <div className="join">
    {sent?<p>{sent.localCode?<>This server runs on your computer and sends no email. Your code is <b>{sent.localCode}</b>.</>:<>We sent a six digit code to {email}. It works for ten minutes.</>}</p>
      :<p><b>Saved.</b> Want a picture to go with it? Sign in with your email. No password, no card.</p>}
    <form onSubmit={submit}>
      {sent?<input key="code" aria-label="Six digit code" placeholder="Six digit code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={code} onChange={e=>setCode(e.target.value)}/>
        :<input key="email" aria-label="Email" placeholder="you@example.com" type="email" autoComplete="email" required maxLength={200} value={email} onChange={e=>setEmail(e.target.value)}/>}
      <button className="ag-btn" disabled={busy}>{sent?'Continue':'Send code'}</button>
      <p className="gal-error" role="alert">{error}</p>
    </form>
  </div>;
}
