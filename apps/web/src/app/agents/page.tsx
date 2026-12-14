'use client';
import {motionPlan} from '../../../../../packages/agents/motion';
import {workspace} from '../../../../../packages/agents/handoff';
import {useState,useEffect,useMemo} from 'react';
import {campaign,deliver,services,type Role} from '../../../../../packages/agents/deliverables';
import JSZip from 'jszip';
import Agency from './Agency';
import yuzu from '../../../../../packages/agents/yuzu.json';
import {proposals,type Composition} from '../../../../../packages/agents/director';
import {agencyPlan,demoResearch,critic,strategy,type Rival,type Review} from '../../../../../packages/agents/agency';
import Director from './Director';
import Exhibition from './Exhibition';
import {brief,pack,type Brief} from '../../../../../packages/agents/pack';
import {example,editorial,colors} from '../../../../../packages/agents/editorial';
import {collection,styleDNA,type Ref} from '../../../../../packages/agents/directions';
import './agents.css';

const memoryKey='blue-studio:workspaces:1';
const storageKey='blue-studio:profiles:1';
const uri=(svg:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
async function raster(src:string,width:number,height:number,jpeg=false){
  const img=new Image();img.src=src;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d')!;
  const scale=Math.max(width/img.width,height/img.height);
  ctx.drawImage(img,(width-img.width*scale)/2,(height-img.height*scale)/2,img.width*scale,img.height*scale);
  return canvas.toDataURL(jpeg?'image/jpeg':'image/png',.95).split(',')[1];
}
export default function Agents(){
  const [draft,set]=useState<Brief>({...example('drink'),fact:'Sparkling yuzu sold in a six-pack.'});
  const [role,choose]=useState<Role>('Designer');
  const [intent,change]=useState(campaign('drink'));
  const [rivals,setRivals]=useState<Rival[]>(demoResearch);
  const [proofData,bind]=useState({signature:'',hash:''});
  const [review,receive]=useState<Review>();
  const [accepted,approve]=useState('');
  const [initial,preview]=useState<Composition[]>([]);
  const [run,record]=useState(0);
  const [message,notify]=useState('');
  const [notes,write]=useState('');
  const [profiles,remember]=useState<Brief[]>([]);
  const [local,setLocal]=useState('');
  const [shots,saveShots]=useState<Record<string,string>>({});
  const shotKey=(c:Composition)=>JSON.stringify([draft.brand,draft.reference,c.art]);
  const shot=(c:Composition)=>local||shots[shotKey(c)]||'';
  const photo=draft.composition?shot(draft.composition):local;
  const generated=!!photo&&!local;
  function upload(s:string){setLocal(s);saveShots({});}
  const [gray,desaturate]=useState(false);
  const [busy,lock]=useState(false);
  const [index,focus]=useState(0);
  const id=draft.reference||'drink';
  const result=useMemo(()=>{
    const validation=brief.safeParse(draft);
    if(!validation.success)return null;
    const r=pack(validation.data);
    if(photo)r.files=editorial(validation.data,id,photo);
    return r;
  },[draft,photo,id]);
  const valid=!!result&&Object.values(intent).every(s=>s.trim())&&intent.alternative.trim().toLowerCase()!==draft.headline.trim().toLowerCase()&&brief.safeParse({...draft,headline:intent.alternative,detail:intent.cta}).success;
  const extra=useMemo(()=>valid?deliver(draft,intent,role,photo||undefined):null,[valid,draft,intent,role,photo]);
  const signature=useMemo(()=>JSON.stringify([draft,intent,role,rivals,photo,generated]),[draft,intent,role,rivals,photo,generated]);
  const proof=signature===proofData.signature?proofData.hash:'';
  const feedback=review&&review.proof===proof?review:undefined;
  const approved=!!(proof&&feedback&&accepted===proof&&draft.composition&&valid&&rivals.length&&!critic(draft,draft.composition,intent).issues.length);
  useEffect(()=>{
    let active=true;
    if(result&&crypto.subtle){
      const bytes=new TextEncoder().encode(signature+result.files.map(f=>f.svg).join('')+extra?.ads.map(f=>f.svg).join(''));
      crypto.subtle.digest('SHA-256',bytes).then(buffer=>{
        if(active)bind({signature,hash:Array.from(new Uint8Array(buffer),n=>n.toString(16).padStart(2,'0')).join('')});
      }).catch(()=>{if(active)notify('Proof verification unavailable. Draft export only.');});
    }
    return ()=>{active=false;};
  },[signature,result,extra]);
  useEffect(()=>{try{
    const data=JSON.parse(localStorage.getItem(storageKey)||'[]').filter((b:unknown)=>brief.safeParse(b).success).slice(0,25) as Brief[];
    remember(data.filter(b=>b.reference));
  }catch{notify('Browser storage unavailable. You can still export the pack.');}},[]);
  useEffect(()=>{
    if(location.hash==='#import'){
      try{
        const raw=sessionStorage.getItem('blue:transfer');
        if(raw){restore(JSON.parse(raw));sessionStorage.removeItem('blue:transfer');}
      }catch{notify('Could not import the campaign.');}
    }
    if(location.hash==='#yuzu')document.getElementById('loadYuzu')?.click();
  },[]);
  function update(b:Brief){if(!b.composition)preview([]);set(b);notify('');}
  function restore(raw:unknown){
    const {input,ideas}=workspace.parse(raw);
    upload('');choose(input.role);setRivals(input.rivals);write(input.notes);
    change({audience:input.audience,cta:input.cta,alternative:input.alternative});
    preview(ideas);record(v=>v+1);update(input.brief);receive(undefined);approve('');
    notify('Draft restored. Verify copy and reference imagery before production.');
  }
  function loadProfile(p:Brief){
    try{
      const found=JSON.parse(localStorage.getItem(memoryKey)||'[]').find((v:any)=>v.input?.brief?.brand===p.brand);
      if(found&&p.composition){restore(found);return;}
    }catch{notify('Saved direction unavailable.');}
    upload('');setRivals([]);write('');change(campaign(p.reference!));update(p);
  }
  function snapshot(){
    if(!draft.composition)return;
    return workspace.parse({version:1,input:{brief:draft,role,...intent,rivals,notes},
      ideas:[draft.composition,...initial.filter(v=>v.name!==draft.composition?.name)].slice(0,3)});
  }
  function store(remove=false){
    if(!result)return;
    const values=profiles.filter(p=>p.brand!==result.brand.brand);
    if(!remove)values.unshift(brief.parse(draft));
    if(values.length>25){notify('Remove a profile before saving another.');return;}
    try{
      const memories=JSON.parse(localStorage.getItem(memoryKey)||'[]').filter((v:any)=>v.input?.brief?.brand!==draft.brand);
      if(!remove&&draft.composition)memories.unshift(snapshot());
      localStorage.setItem(memoryKey,JSON.stringify(memories.slice(0,25)));
      localStorage.setItem(storageKey,JSON.stringify(values));remember(values);notify(remove?'Removed from this browser.':'Saved brief and style locally. Photos are excluded.');}
    catch{notify('Could not save to browser storage.');}
  }
  async function save(){
    if(!result||!extra)return;
    lock(true);notify('Preparing artwork…');
    try{
      const zip=new JSZip();
      zip.file('Motion-plan.json',JSON.stringify(motionPlan(draft),null,2));
      if(draft.composition)zip.file('campaign.json',JSON.stringify(snapshot()));
      for(const [name,data] of Object.entries(extra.docs))zip.file(name,name==='Design-review.json'?JSON.stringify({...JSON.parse(data),review:approved?'Approved for this proof':feedback?'Response received':'Pending'},null,2):data);
      for(const f of [...result.files,...extra.ads]){
        zip.file(f.name,f.svg);
        zip.file(f.name.replace('.svg','.png'),await raster(uri(f.svg),f.width,f.height),{base64:true});
      }
      zip.file('Agency-report.json',JSON.stringify({status:approved?'approved':'draft',proof,strategy:strategy(draft,intent,rivals),critic:draft.composition?critic(draft,draft.composition,intent):null,review:feedback||'pending'},null,2));
      zip.file('brief.json',JSON.stringify({brief:draft,intent,role,dna:styleDNA(id),source:generated?'Venice edit':photo?'Local upload':'AI reference study',caption:result.caption},null,2));
      const a=document.createElement('a');a.download='blue-'+id+'-'+role+(approved?'-final':'-draft')+'-'+(proof?.slice(0,12)||Date.now())+'.zip';a.href=URL.createObjectURL(await zip.generateAsync({type:'blob'}));a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);notify(role+' ZIP prepared. Extract the entire folder before opening.');
    }catch{notify('PNG export unavailable. Click the artwork to save its SVG.');}finally{lock(false);}
  }
  const request=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'run_agency',arguments:{role,brief:draft,rivals,...intent}}},null,2);
  const file=result?.files[index];
  return <main className="agentRoom">
    <div className="exhibition"><nav><strong>blue <i>studio</i><b>✳</b></strong><a href="#index">Taste library</a><a href="/mcp">MCP guide ↗</a></nav></div>
    <div className="roles">{(Object.keys(services) as Role[]).map(r=><button key={r} aria-pressed={role===r} onClick={()=>{choose(r);notify('');}}>{r}<span>{r==='Designer'?'Art direction & mockups':r==='Agency'?'Client deck & handoff':'Launch ads & calendar'}</span></button>)}</div>
    <div className="runAgency"><div><b>{approved?'Approved for handoff':feedback?'Review received':draft.composition?'Direction selected':'Start with the brief'}</b><span>{rivals.length} sources · {draft.composition?'3 placements checked':'Choose a direction'} · {approved?'Approved':feedback?'Review imported':'Review pending'}</span></div>
    <button disabled={!valid||busy} onClick={()=>{
      const plan=agencyPlan({brief:draft,rivals,role,...intent,notes,seed:run+1});
      preview(plan.ranked.map(x=>x.idea));record(run+1);update({...draft,composition:plan.ranked[0].idea});
      notify('Selected '+plan.ranked[0].idea.name+' from 3 local studies. '+(plan.ranked[0].issues[0]||'Inspect all formats before review.'));
    }}>Run agency · local ↗</button>
    <button id="loadYuzu" disabled={busy} onClick={()=>{
      const ideas=proposals.parse(yuzu.ideas);
      const sample={...example('drink'),fact:'Sparkling yuzu sold in a six-pack.',composition:ideas[0]};
      write('');setLocal('');saveShots(Object.fromEntries(ideas.map((c,i)=>[JSON.stringify([sample.brand,sample.reference,c.art]),yuzu.photos[i]])));
      choose('Agency');setRivals(demoResearch);change(yuzu.intent);preview(ideas);record(run+1);update(sample);
      notify('Three saved Venice photos · select a direction below the artwork. No new charges.');
    }}>Load YUZU · 3 Venice scenes</button></div>
    <div className="workbench"   id="make">
      <div className="proof">
        <header><small>CAMPAIGN PROOF &nbsp; / &nbsp; {generated?'VENICE':photo?'LOCAL IMAGE':'AI STUDY'}</small>
          <div>{['Link','Post','Story'].map((n,i)=><button key={n} aria-pressed={index===i} onClick={()=>focus(i)}>{n}</button>)}</div>
        </header>
        {file?<a className="sheet" style={{filter:gray?'grayscale(1)':undefined}} download={file.name} href={uri(file.svg)}><img src={uri(file.svg)} alt={draft.brand+' campaign proof'}/></a>:<p>Complete the brief using plain text to see your proof.</p>}
        <header><button aria-pressed={gray} onClick={()=>desaturate(!gray)}>{gray?'Restore color':'Grayscale check'}</button><small>{file&&file.width+' × '+file.height+' / SVG ↓'}</small><small>{generated?'Venice':photo?'Your image':collection.find(v=>v.id===id)?.name}</small></header>
        {result&&<Director notes={notes} write={write} onIdeas={preview} key={id+run} initial={initial.filter(o=>draft.composition&&initial.some(v=>v.name===draft.composition?.name))} rivals={rivals} draft={draft} role={role} intent={intent} index={index} photo={photo} select={composition=>update({...draft,composition})} shot={shot} applyImage={src=>{if(draft.composition){const k=shotKey(draft.composition);saveShots(prev=>({...prev,[k]:src}));}}}/>}
        <div className="roll">{collection.map(v=><button key={v.id} aria-label={v.name} title={v.name} aria-pressed={v.id===id} onClick={()=>{upload('');write('');setRivals(v.id==='drink'?demoResearch:[]);change(campaign(v.id));update(example(v.id));}}><img src={v.image} alt={v.alt}/></button>)}</div>
        <small>Select a sample to load its artwork and brief.</small>
        <div className="kit"><b>{role} / Included in ZIP</b><p>{services[role].join(' · ')}</p>
          {extra&&result&&(role==='Marketer'?<div className="adpair">{extra.ads.map(ad=><a key={ad.name} href={uri(ad.svg)} download={ad.name}><img src={uri(ad.svg)} alt={ad.name}/>{ad.name}</a>)}</div>:<iframe title={role+' preview'} sandbox="" srcDoc={Object.values(extra.docs)[0].replace('campaign-1200x630.png',uri(result.files[0].svg)).replace('campaign-1080x1920.png',uri(result.files[2].svg))}/>)}
        </div>
      </div>
      <div className="briefPane"><h1>Creative <em>agency</em></h1>
        <p>Brief → strategy → art direction → review → delivery</p>
        <label>Brand<input value={draft.brand} maxLength={26} onChange={e=>{if(draft.brand==='YUZU'&&rivals===demoResearch)setRivals([]);update({...draft,brand:e.target.value,fact:undefined});}}/></label>
        <label>One fact about this brand<input placeholder="What can the customer actually verify?" maxLength={180} value={draft.fact||''} onChange={e=>update({...draft,fact:e.target.value})}/></label>
        <label>Headline<input value={draft.headline} maxLength={52} onChange={e=>update({...draft,headline:e.target.value})}/></label>
        <label>Detail<input value={draft.detail} maxLength={60} onChange={e=>update({...draft,detail:e.target.value})}/></label>
        <details className="target" key={role} open={role!=='Designer'||!valid}><summary>Audience &amp; offer</summary>
        {(['audience','cta','alternative'] as const).map(k=><label key={k}>{k==='cta'?'Call to action':k==='alternative'?'Headline B':k}<input value={intent[k]} maxLength={k==='alternative'?52:60} onChange={e=>change({...intent,[k]:e.target.value})}/></label>)}</details>
        <div className="duo"><label>Art direction<select value={id} onChange={e=>{const ref=e.target.value as Ref;update({...draft,reference:ref,color:colors[ref],composition:undefined});}}>{collection.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label>Accent<input type="color" value={draft.composition?.paper||draft.color||colors[id]} onChange={e=>update({...draft,color:e.target.value,composition:draft.composition?{...draft.composition,paper:e.target.value}:undefined})}/></label></div>
        <div className="memory">
        <label className="filepick">Use your image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
          const f=e.target.files?.[0];e.target.value='';if(!f)return;
          if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>12000000){notify('Use a JPG, PNG or WebP under 12 MB.');return;}
          const src=URL.createObjectURL(f);try{upload(await raster(src,1440,960,true));notify('Local image only. Cropped to 3:2.');}catch{notify('Cannot decode image.');}finally{URL.revokeObjectURL(src);}
        }}/></label>
        {photo&&<button onClick={()=>upload('')}>Reset all photos</button>}
         {photo&&<button onClick={()=>{
          try{
            if(location.protocol==='file:')throw Error();
            sessionStorage.setItem('blue:motion',JSON.stringify({photo,brand:draft.brand,plan:motionPlan(draft)}));
            const w=window.open('/studio#motion','_blank');
            sessionStorage.removeItem('blue:motion');
            if(!w)throw Error();
            w.opener=null;
          }catch{notify('Open the local server, enable new tabs or upload your image in Studio.');}
        }}>Prepare video in Studio ↗</button>}
        <label>Import campaign.json · replaces current draft<input aria-label="Import campaign" type="file" accept=".json" onChange={async e=>{
          const f=e.target.files?.[0];e.target.value='';if(!f)return;
          try{if(f.size>64000)throw Error();const raw=JSON.parse(await f.text());restore(raw.handoff??raw);}
          catch{notify('Invalid campaign. Export a new handoff from run_agency.');}
        }}/></label>
        <button disabled={!result} onClick={()=>store()}>Save brand</button>
        </div>
        {profiles.length>0&&<div className="memory"><select aria-label="Load saved brand" value="" onChange={e=>{loadProfile(profiles[Number(e.target.value)]);}}><option value="" disabled>Saved brands ({profiles.length})</option>{profiles.map((p,i)=><option key={p.brand} value={i}>{p.brand}</option>)}</select>
        {profiles.some(p=>p.brand===draft.brand)&&<button onClick={()=>store(true)}>Forget</button>}</div>}
        <Agency draft={draft} intent={intent} rivals={rivals} setRivals={setRivals} proof={proof} files={result?.files.map(f=>uri(f.svg))||[]} feedback={feedback} receive={r=>{receive(r);approve('');}} approved={approved} approve={approve} apply={update} valid={valid}/>
        <button disabled={!valid||busy} onClick={save}>{busy?'Rendering…':'Download '+role+(approved?' final':' draft')+' ZIP ↓'}</button>
        <button className="secondary" disabled={!valid||!!photo} onClick={async()=>{try{await navigator.clipboard.writeText(request);notify('Copied MCP request.');}catch{notify('Clipboard unavailable. See the MCP guide.');}}}>Copy MCP plan request</button>
        <p role="status">{message||(!valid?'Complete all fields and use different plain-text headlines.':generated?'Venice photo · download to keep it.':photo?'Uploaded photos stay on this device.':'Free preview · editable SVG + PNG. Paid Venice edits are disabled by default.')}</p>
      </div>
    </div>
    <Exhibition apply={ref=>{upload('');update({...draft,reference:ref,color:colors[ref],composition:undefined});}}/>
    <footer>BLEW / CAMPAIGNS <a href="/api/v1/status">Service status ↗</a></footer>
  </main>;
}
