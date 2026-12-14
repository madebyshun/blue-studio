'use client';
import {useState} from 'react';
export default function Upload({token}:{token:string}){
  const [state,setState]=useState<'ready'|'sending'>('ready'),[done,setDone]=useState<{image_id:string;label:string}>(),[error,setError]=useState('');
  async function send(file?:File){
    if(!file)return;
    setState('sending');setError('');
    const body=new FormData();body.set('file',file);
    try{const r=await fetch('/api/v1/upload/'+encodeURIComponent(token),{method:'POST',body}),data=await r.json();if(r.ok)setDone(data);else setError(data.error);}
    catch{setError('The upload didn’t finish. Try again.');}
    setState('ready');
  }
  if(done)return <div className="door-form"><h1>Photo added</h1><p>Go back to your assistant and tell it the photo is there. If it asks for an id, use this one.</p><pre>{done.image_id}</pre><button className="door-link" onClick={()=>setDone(undefined)}>Add another</button></div>;
  return <div className="door-form"><h1>Add a photo</h1><p>A product shot or a logo, up to 8 MB. Only your account can see it.</p>
    <label className="door-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void send(e.dataTransfer.files[0]);}}>
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={state==='sending'} onChange={e=>{void send(e.target.files?.[0]);e.target.value='';}}/>
      <span>{state==='sending'?'Uploading':'Drop an image here, or choose one'}</span></label>
    <p className="gal-error" role="alert">{error}</p></div>;
}
