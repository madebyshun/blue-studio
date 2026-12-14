'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import type {ModelEntry} from '../../../../../packages/agents/models';

type File={id:string;type:string;label:string;created:string;link:string;png?:string};
type Quote={quote_id:string;kind?:string;credits:number;credits_left:number;model:string;privacy:string;summary:string};
type Mode='image'|'edit'|'upscale'|'cutout'|'video';
// The waiting frame takes the shape that was asked for.
const RATIO:Record<string,string>={wide:'16/9',square:'1/1',story:'9/16',portrait:'4/5',photo:'3/2',poster:'2/3',print:'3/4',cinema:'21/9'},RUNNING='blew-running';
const SHAPES:[string,string][]=[['wide','Wide 16:9'],['square','Square 1:1'],['story','Story 9:16'],['portrait','Portrait 4:5'],['photo','Photo 3:2'],['poster','Poster 2:3'],['print','Print 3:4'],['cinema','Cinema 21:9']];
const IDEAS:[string,string][]=[['A pointer in the sky','One white cloud shaped like a computer mouse arrow pointer floating in a deep clear blue sky above smooth rolling green hills, playful and surreal, bright clean daylight, minimal composition, wide photograph'],['Old screens, new flowers','A small pile of old beige computer monitors overgrown with wildflowers and tall grass in a sunny green meadow, each screen showing blue sky and clouds, soft daylight, hopeful and nostalgic, wide photograph'],['Open sky','A lone person seen from behind standing in tall green grass on a hilltop, looking up at an enormous deep blue sky with drifting white clouds, soft morning light, cinematic wide shot, quiet and hopeful'],['Still water','A still mountain lake at dawn reflecting a pink and pale blue sky like a mirror, thin mist over the water, one small wooden rowboat floating alone, dreamy pastel light'],['A door in a meadow','A plain white wooden door standing open and alone in a green meadow, and through the doorway a bright sky full of soft glowing clouds, surreal and calm, clear daylight'],['A hero banner','Rolling green hills under a huge clear blue sky with a few soft clouds, one small glowing laptop on the nearest hill, dreamy soft focus, wide banner composition with empty sky for a headline']];
// Starting points for a clip. Each names one real camera move, what moves in the scene, and the light.
const MOVES:[string,string][]=[
  ['Rise and reveal','Crane shot. The camera starts low near the ground and rises smoothly, revealing the whole landscape and sky. Wind moves through the scene in waves, clouds drift fast. Golden light, soft lens flare, film look.'],
  ['Orbit','The camera circles slowly around the subject, a quarter turn to the right, keeping it centered. The background slides past with strong depth. Wind moves everything light. Shallow depth of field, film look.'],
  ['Fly through','A low tracking shot glides forward just above the ground toward the subject, the foreground rushing past the lens. Then it tilts up to the sky. Smooth and steady, wide lens, film look.'],
  ['Time passes','Locked camera. Time-lapse: clouds race across the sky, their shadows sweep over the ground, and the light shifts from bright day to warm sunset.']
];
async function call<T=any>(tool:string,args:object={}):Promise<T>{
  const r=await fetch('/api/v1/create',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args})}).catch(()=>null);
  if(!r)throw new Error('No connection. Try again.');
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'Something went wrong. Nothing was charged.');
  return data;
}
const priceOf=(m:ModelEntry)=>{const p=m.price as {credits?:number;credits_from?:number}|undefined;return p?.credits!==undefined?`about ${p.credits} credits`:p?.credits_from!==undefined?`from ${p.credits_from} credits`:'priced when you ask';};

/** Make a picture or change one thing in a picture. The price is fetched first and nothing runs until it is accepted. */
export default function Create({signedIn,early,waiting,credits,trial,files:first,models,catalog,cutout}:{signedIn:boolean;early?:boolean;waiting?:boolean;credits:number;trial:number;files:File[];models:ModelEntry[];catalog:number;cutout?:number}){
  const makers=models.filter(m=>m.task==='image'),editors=models.filter(m=>m.task==='edit'),enlargers=models.filter(m=>m.task==='upscale'),movers=models.filter(m=>m.task==='video');
  const [mode,setMode]=useState<Mode>('image'),[prompt,setPrompt]=useState(''),[change,setChange]=useState(''),[shape,setShape]=useState('wide'),[count,setCount]=useState(1);
  const [maker,setMaker]=useState(makers[0]?.id??''),[editor,setEditor]=useState(editors[0]?.id??''),[enlarger,setEnlarger]=useState(enlargers[0]?.id??''),[mover,setMover]=useState(movers[0]?.id??''),[motion,setMotion]=useState(''),[scale,setScale]=useState<2|4>(2),[source,setSource]=useState<File>();
  const [files,setFiles]=useState(first),[left,setLeft]=useState(credits),[quote,setQuote]=useState<Quote>(),[made,setMade]=useState<File[]>([]);
  const [avoid,setAvoid]=useState(''),[busy,setBusy]=useState<''|'price'|'run'|'upload'>(''),[said,setSaid]=useState(''),pick=useRef<HTMLInputElement>(null);
  // asked: every change to the form makes an earlier price request stale, so its late answer is dropped.
  const asked=useRef(0),stopped=useRef(false),[secs,setSecs]=useState(0),[jobId,setJobId]=useState<string>();
  // A link from the model list can preselect a model and a mode.
  useEffect(()=>{
    const at=new URLSearchParams(location.search),m=at.get('model'),p=at.get('prompt'),sh=at.get('shape');
    if(p)setPrompt(p.slice(0,1500));
    if(sh&&SHAPES.some(([id])=>id===sh))setShape(sh);
    if(at.get('mode')==='edit')setMode('edit');
    // A picture that was still being made when the page was left is picked up again, never started again.
    try{const r=JSON.parse(sessionStorage.getItem(RUNNING)||'null');if(signedIn&&r&&typeof r.id==='string'){setSaid('Picking up the creation you started.');void watch(r.id,!!r.clip);}}catch{/* nothing to pick up */}
    if(at.get('mode')==='upscale')setMode('upscale');
    if(at.get('mode')==='cutout')setMode('cutout');
    if(at.get('mode')==='video')setMode('video');
    if(m&&makers.some(x=>x.id===m)){setMaker(m);setMode('image');}
    if(m&&editors.some(x=>x.id===m)){setEditor(m);setMode('edit');}
  },[]);
  const can=mode==='image'?prompt.trim().length>=3&&!!maker:mode==='edit'?change.trim().length>=3&&!!source&&!!editor:mode==='upscale'?!!source&&!!enlarger:mode==='video'?motion.trim().length>=3&&!!source&&!!mover:!!source&&cutout!==undefined;
  useEffect(()=>{if(busy!=='run')return;const t=setInterval(()=>setSecs(s=>s+1),1000);return()=>clearInterval(t);},[busy]);
  const reset=()=>{asked.current++;setQuote(undefined);setSaid('');};
  async function price(){
    if(busy||!can)return;
    setBusy('price');setSaid('');setQuote(undefined);
    const mine=++asked.current;
    try{const q=mode==='image'?await call('create_image',{prompt:prompt.trim(),format:shape,count,model:maker,...(avoid.trim().length>=3?{avoid:avoid.trim()}:{})}):mode==='edit'?await call('edit_image',{image_id:source!.id,change:change.trim(),model:editor}):mode==='upscale'?await call('upscale_image',{image_id:source!.id,scale,model:enlarger}):mode==='video'?await call('create_video',{image_id:source!.id,motion:motion.trim(),model:mover}):await call('remove_background',{image_id:source!.id});if(mine===asked.current)setQuote(q);}
    catch(e){if(mine===asked.current)setSaid((e as Error).message);}
    setBusy('');
  }
  // Follows one creation until it ends. The same creation is only ever checked, never started again.
  async function watch(id:string,clip:boolean){
    stopped.current=false;setJobId(id);setSecs(0);setBusy('run');
    try{
      // The server waits up to twenty seconds per check.
      for(let i=0;i<(clip?45:12);i++){
        const now=await call('check_creation',{creation_id:id,wait_seconds:20});
        if(stopped.current)return;
        if(now.state==='running')continue;
        if(now.state==='ready'){const got:File[]=now.files??[];setMade(got);setFiles(f=>[...got.filter(g=>g.type==='image'),...f.filter(x=>!got.some(g=>g.id===x.id))]);setSaid('');}
        else setSaid(now.state==='failed'?`It did not work, and the credits were returned. ${now.reason??''}`:'Venice did not confirm the result. The credits stay reserved until it is checked; it was not started again.');
        const me=await call('get_account').catch(()=>null);if(me)setLeft(me.credits_left);
        return;
      }
      setSaid('Still working. Find it in your files in a few minutes.');
    }catch(e){setSaid((e as Error).message);}
    finally{try{sessionStorage.removeItem(RUNNING);}catch{/* private mode */}setJobId(undefined);setBusy('');}
  }
  async function run(){
    if(busy||!quote)return;
    const clip=quote.kind==='video';
    setBusy('run');setSecs(0);setSaid(clip?'Working. A clip takes a few minutes. You can leave this page; it will be in your files.':'Working. Images take under a minute.');
    let job;
    try{job=await call('approve_quote',{quote_id:quote.quote_id});}
    catch(e){setSaid((e as Error).message);setBusy('');return;}
    setLeft(job.credits_left);setQuote(undefined);
    try{sessionStorage.setItem(RUNNING,JSON.stringify({id:job.creation_id,clip}));}catch{/* private mode */}
    await watch(job.creation_id,clip);
  }
  // Only work that Venice has not started can be stopped. Otherwise the server says so and the wait goes on.
  async function stop(){
    if(!jobId)return;
    try{const r=await call('cancel_creation',{creation_id:jobId});stopped.current=true;setLeft(r.credits_left);setSaid(r.state==='cancelled'?`Stopped. ${r.credits_returned} credits are back.`:r.next);}
    catch(e){setSaid((e as Error).message);}
  }
  const need=mode==='image'?(maker?'Describe the picture to see its price.':''):!source?'Pick a picture first.':mode==='edit'?'Say the one thing to change.':mode==='video'?'Say how it should move.':'';
  async function upload(file?:globalThis.File){
    if(!file||busy)return;
    setBusy('upload');setSaid('');
    try{
      const {upload_api}=await call('add_photo'),form=new FormData();form.set('file',file);
      const r=await fetch(new URL(upload_api).pathname,{method:'POST',body:form}),body=await r.json().catch(()=>({}));
      if(!r.ok||!body.image_id)throw new Error(body.error||'That file could not be used. Try a PNG, JPEG or WebP under 8 MB.');
      const all:File[]=(await call('list_creations',{limit:24})).files.filter((f:File)=>f.type==='image');
      setFiles(all);setSource(all.find(f=>f.id===body.image_id));
    }catch(e){setSaid((e as Error).message);}
    setBusy('');
  }
  const picked=mode==='image'?maker:mode==='edit'?editor:mode==='video'?mover:enlarger,list=mode==='image'?makers:mode==='edit'?editors:mode==='video'?movers:enlargers,chosen=list.find(m=>m.id===picked);
  return <div className="cr">
    <div className="cr-side" onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!quote){e.preventDefault();void price();}}}>
      <h1>Create</h1>
      <div className="cr-tabs" role="group" aria-label="What to make">
        <button aria-pressed={mode==='image'} onClick={()=>{setMode('image');reset();}}>Make</button>
        <button aria-pressed={mode==='edit'} onClick={()=>{setMode('edit');reset();}}>Edit</button>
        <button aria-pressed={mode==='upscale'} onClick={()=>{setMode('upscale');reset();}}>Enlarge</button>
        <button aria-pressed={mode==='cutout'} onClick={()=>{setMode('cutout');reset();}}>Cut out</button>
        <button aria-pressed={mode==='video'} onClick={()=>{setMode('video');reset();}}>Animate</button>
      </div>
      {mode==='image'?<>
        <label htmlFor="cr-prompt">Describe the picture</label>
        <textarea id="cr-prompt" rows={5} maxLength={1500} placeholder="Subject, setting, light and framing" value={prompt} onChange={e=>{setPrompt(e.target.value);reset();}}/>
        {!prompt&&<p className="cr-ideas">Try: {IDEAS.map(([name,text])=><button key={name} onClick={()=>setPrompt(text)}>{name}</button>)}</p>}
        <div className="cr-row"><span>Shape</span>{SHAPES.map(([id,name])=><button key={id} aria-pressed={shape===id} onClick={()=>{setShape(id);reset();}}>{name}</button>)}</div>
        <div className="cr-row"><span>How many</span>{[1,2,3,4].map(n=><button key={n} aria-pressed={count===n} onClick={()=>{setCount(n);reset();}}>{n}</button>)}</div>
        <label htmlFor="cr-avoid">Leave out <span className="cr-opt">optional</span></label>
        <input id="cr-avoid" className="cr-line" maxLength={300} placeholder="people, cars, fog" value={avoid} onChange={e=>{setAvoid(e.target.value);reset();}}/>
      </>:<>
        <span className="cr-label">{mode==='edit'?'The picture to change':mode==='upscale'?'The picture to enlarge':mode==='video'?'The picture to animate':'The picture to cut out'}</span>
        {source?<div className="cr-source"><img src={source.link} alt=""/><button onClick={()=>{setSource(undefined);reset();}}>Choose another</button></div>
          :<p className="cr-hint">Pick one from your pictures{signedIn?', or':'.'} {signedIn&&<button className="cr-link" onClick={()=>pick.current?.click()} disabled={!!busy}>{busy==='upload'?'Adding…':'add a photo'}</button>}{signedIn&&'.'}</p>}
        <input ref={pick} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{upload(e.target.files?.[0]);e.target.value='';}}/>
        {mode==='edit'?<><label htmlFor="cr-change">The one thing to change</label>
        <textarea id="cr-change" rows={3} maxLength={1000} placeholder="Make the sky a pink sunset. Keep everything else." value={change} onChange={e=>{setChange(e.target.value);reset();}}/></>
        :mode==='video'?<><label htmlFor="cr-motion">How it should move</label>
        <textarea id="cr-motion" rows={3} maxLength={800} placeholder="One camera move, what moves in the scene, and the light." value={motion} onChange={e=>{setMotion(e.target.value);reset();}}/>
        {!motion&&<p className="cr-ideas">Try: {MOVES.map(([name,text])=><button key={name} onClick={()=>{setMotion(text);reset();}}>{name}</button>)}</p>}</>
        :mode==='upscale'?<div className="cr-row"><span>How much</span>{([2,4] as const).map(n=><button key={n} aria-pressed={scale===n} onClick={()=>{setScale(n);reset();}}>{n} times</button>)}</div>
        :<p className="cr-hint">The background is removed and the subject is kept, as a PNG you can place on anything.</p>}
      </>}
      {mode==='cutout'?<p className="cr-about">{cutout!==undefined?`Runs on Venice’s background remover. About ${cutout} credits a picture.`:'Removing backgrounds is not switched on yet.'}</p>:<><label htmlFor="cr-model">Model</label>
      {list.length?<select id="cr-model" value={picked} onChange={e=>{(mode==='image'?setMaker:mode==='edit'?setEditor:mode==='video'?setMover:setEnlarger)(e.target.value);reset();}}>{list.map(m=><option key={m.id} value={m.id}>{m.name} · {priceOf(m)}</option>)}</select>
        :<p className="cr-hint">No model is switched on for this yet.</p>}</>}
      {chosen&&mode!=='cutout'&&<p className="cr-about">{chosen.about} Served by Venice, {chosen.privacy==='private'?'private: not stored or seen by the model’s maker':chosen.privacy==='anonymized'?'anonymized: sent to the model’s maker without your identity':chosen.privacy}. <Link href="/models">All {catalog||''} models</Link></p>}
      {!signedIn?<Link className="ag-btn" href={'/sign-in?next='+encodeURIComponent('/create?mode='+mode+(mode==='image'?'&shape='+shape:'')+(prompt.trim()?'&prompt='+encodeURIComponent(prompt.trim().slice(0,600)):''))}>{early?'Join the list to create':'Sign in to create'}</Link>
        :quote?<div className="cr-quote" role="status"><p><b>{quote.credits} credits</b> on {quote.model}. {quote.summary} You have {quote.credits_left}.</p><button className="ag-btn" onClick={run} disabled={!!busy}>{busy==='run'?'Working…':`Make it for ${quote.credits} credits`}</button><button className="cr-link" onClick={reset} disabled={!!busy}>Cancel</button></div>
        :<button className="ag-btn" onClick={price} disabled={!can||!!busy} title="Cmd or Ctrl + Enter">{busy==='price'?'Getting the price…':'See the price'}</button>}
      {signedIn&&!quote&&!can&&!busy&&need&&<p className="cr-hint">{need}</p>}
      <p className="cr-said" aria-live="polite">{said||(signedIn?(waiting&&!left?'You’re on the list. We’ll email you once, when your credits are ready. You can still see what a picture would cost.':`${left} ${left===1?'credit':'credits'} left. Nothing runs until you accept the price.`):early?'Blew is opening in small groups. Join the list with your email. No password and no card.':trial?`New accounts start with ${trial} credits. No password and no card.`:'Sign in with your email. No password and no card.')}</p>
    </div>
    <div className="cr-main">
      {made.length?<div className={'cr-made'+(made.length>1?' many':'')}>{made.map(f=>f.type==='video'?<figure key={f.id}><video src={f.link} controls loop muted playsInline autoPlay/><figcaption><a className="ag-btn line" href={f.link+'&save'}>Save MP4</a></figcaption></figure>:<figure key={f.id}><img src={f.link} alt={f.label}/><figcaption><a className="ag-btn line" href={f.link} download={`blew-${f.id.slice(0,8)}.png`}>Save PNG</a><button className="ag-btn line" onClick={()=>{setSource(f);setMode('edit');reset();scrollTo({top:0,behavior:'smooth'});}}>Edit this</button><button className="ag-btn line" onClick={()=>{setSource(f);setMode('upscale');reset();scrollTo({top:0,behavior:'smooth'});}}>Enlarge</button><button className="ag-btn line" onClick={()=>{setSource(f);setMode('cutout');reset();scrollTo({top:0,behavior:'smooth'});}}>Cut out</button><button className="ag-btn line" onClick={()=>{setSource(f);setMode('video');reset();scrollTo({top:0,behavior:'smooth'});}}>Animate</button></figcaption></figure>)}</div>
        :<div className="cr-empty">{busy==='run'?<><div className="cr-wait" style={{aspectRatio:mode==='image'?RATIO[shape]:'16/9'}} aria-hidden="true"/><p><span role="status">{mode==='video'?'Working on Venice. A clip takes a few minutes.':'Working on Venice.'}</span> <span aria-hidden="true">{secs>0&&`${secs} s`}</span></p>{jobId&&<button className="cr-link" onClick={stop}>Stop</button>}</>:<><h2>{mode==='image'?'Your picture appears here':mode==='edit'?'Your edit appears here':mode==='upscale'?'The larger picture appears here':mode==='video'?'Your clip appears here':'The cut-out appears here'}</h2><p>{mode==='image'?'Describe it, pick a model and see the price first.':mode==='edit'?'Choose a picture, say the one thing to change, and see the price first.':mode==='upscale'?'Choose a picture and how much larger, and see the price first.':mode==='video'?'Choose a picture, say how it should move, and see the price first. A clip is five seconds, without sound.':'Choose a picture and see the price first.'}</p></>}</div>}
      {signedIn&&<section className="cr-files"><h2>Your pictures</h2>
        {files.length?<div>{files.map(f=><button key={f.id} aria-pressed={source?.id===f.id} aria-label={`Use this picture: ${f.label.slice(0,60)}`} onClick={()=>{setSource(f);if(mode==='image')setMode('edit');reset();}}><img src={f.link+'&thumb'} alt="" loading="lazy"/></button>)}</div>:<p>Nothing yet. Pictures you make or add show up here, and in <Link href="/account">your account</Link>.</p>}
      </section>}
    </div>
  </div>;
}
