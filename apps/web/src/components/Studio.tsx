'use client';
import Markdown from 'react-markdown';
import {LatestIntent,ActionLatch,canUseReference} from '../../../../packages/interaction/guards';
import Bloom from './Bloom';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {Project,Asset,Job,Kind,Brief,Shot} from '../../../../packages/domain/types';
import {STUDIO_FORMATS,TASTE_PRESETS,findTastePreset,findStudioFormat,type StudioFormatId} from '../../../../packages/domain/taste';

type Model={id:string;name:string;type:string;privacy:string};
type State={covers?:Record<string,string>;demoAvailable?:boolean;projects:Project[];jobs:Job[];configured:boolean;budgetMicros:number;protectedMicros:number;defaultModels?:Record<string,string>};
type Quote={projectId?:string;projectTitle?:string;draft?:{prompt:string;dockPrompt:string};id:string;capMicros:number;label:string;kind:Kind;model:string;variants?:number;tastePreset?:string};

async function api(url:string,body?:unknown,method?:string,signal?:AbortSignal){
  const r=await fetch('/api/'+url,{signal,method:method||(body?'POST':'GET'),headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
  const d=await r.json();
  if(!r.ok)throw new Error(d.error||'Something went wrong');
  return d;
}

const usd=(v:number)=>(v/1e6).toFixed(v<10000?4:2);
const fingerprint=(p:Project)=>JSON.stringify([p.title,p.brief,p.audience,p.tone,p.colors,p.format,p.shots]);
const initial:Brief={title:'',brief:'',audience:'Founders and creators',tone:'Confident, fresh, considered',colors:'#0047FF, #DCE7FF, #F8FAFC',format:'1:1'};

export default function Studio(){
  const [state,setState]=useState<State>({projects:[],jobs:[],configured:false,budgetMicros:5e6,protectedMicros:0});
  const [id,setId]=useState<string|null>(null);
  const [project,setProject]=useState<Project|null>(null);
  const [assets,setAssets]=useState<Asset[]>([]);
  const [tab,setTab]=useState('Canvas');
  const [modal,setModal]=useState<'create'|'settings'|null>(null);
  const [form,setForm]=useState<Brief>(initial);
  const [prompt,setPrompt]=useState('');
  const [quickPrompt,setQuickPrompt]=useState('');
  const [dockPrompt,setDockPrompt]=useState('');
  const [models,setModels]=useState<Model[]>([]);
  const [modelType,setModelType]=useState('text');
  const [dockMode,setDockMode]=useState<'image'|'edit'|'video'>('image');
  const [studioFormat,setStudioFormat]=useState<StudioFormatId>('marketing');
  const [tasteId,setTasteId]=useState<string>('cobalt-room');
  const [showAllTastes,setShowAllTastes]=useState(false);
  const [variants,setVariants]=useState<number>(1);
  const [refAssetId,setRefAssetId]=useState<string|null>(null);
  const [choices,setChoices]=useState<Record<string,string>>({});
  const [quote,setQuote]=useState<Quote|null>(null);
  const [busy,setBusy]=useState(false);
  const [toast,setToast]=useState('');
  const [search,setSearch]=useState('');
  const [selected,setSelected]=useState<string|null>(null);
  const [inspect,setInspect]=useState(true);
  const [homeTab,setHomeTab]=useState('Projects');
  const [saved,setSaved]=useState('');
  const [saving,setSaving]=useState(false);
  const [dataStatus,setDataStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [stateError,setStateError]=useState('');
  const [modelStatus,setModelStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [projectLoading,setProjectLoading]=useState(false);
  const [projectError,setProjectError]=useState('');
  const [saveError,setSaveError]=useState('');
  const [actionError,setActionError]=useState('');
  const [operationLabel,setOperationLabel]=useState('');
  const currentProject=useRef<Project|null>(null);currentProject.current=project;
  const targetProject=useRef<string|null>(null);
  const loadGuard=useRef(new LatestIntent());
  const quoteGuard=useRef(new LatestIntent());
  const navGuard=useRef(new LatestIntent());
  const actionLatch=useRef(new ActionLatch());
  const quoteAbort=useRef<AbortController|null>(null);
  const saveCount=useRef(0);
  const dockRef=useRef<HTMLTextAreaElement>(null);
  const lastSavedFocus=useRef<HTMLElement|null>(null);
  type View={tab:string;selected:string|null;ref:string|null;prompt:string;dockPrompt:string;dockMode:'image'|'edit'|'video';taste:string;format:StudioFormatId;variants:number;inspect:boolean};
  const viewMemory=useRef(new Map<string,View>());

  const dirty=Boolean(project&&fingerprint(project)!==saved);
  const dirtyRef=useRef(false);
  dirtyRef.current=dirty;
  const saveQueue=useRef<Promise<unknown>>(Promise.resolve());
  const bootstrapped=useRef(false);
  const inputRef=useRef<HTMLInputElement>(null);
  const finished=useRef(new Set<string>());
  const messagesEnd=useRef<HTMLDivElement>(null);

  const notify=useCallback((s:string)=>setToast(s),[]);
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),5500);return()=>clearTimeout(t);}},[toast]);

  const refresh=useCallback(async()=>{
    try{const d=await api('state');setState(d);setDataStatus('ready');setStateError('');if(d.defaultModels)setChoices(c=>({...d.defaultModels,...Object.fromEntries(Object.entries(c).filter(([,v])=>v))}));}
    catch{setDataStatus('error');setStateError('Could not refresh your workspace. Your current work is still here.');}
  },[]);
  const loadModels=useCallback(async()=>{setModelStatus('loading');try{const d=await api('models');setModels(d.models);setModelStatus(d.models.length?'ready':'error');}catch{setModelStatus('error');}},[]);
  const load=useCallback(async(pid:string)=>{
    const ticket=loadGuard.current.begin(pid);
    try{const d=await api('projects/'+pid);if(!loadGuard.current.current(ticket)||targetProject.current!==pid)return;
      if(!dirtyRef.current||currentProject.current?.id!==pid)setSaved(fingerprint(d.project));
      setProject(current=>current?.id===pid&&dirtyRef.current?{...current,messages:d.project.messages,directions:d.project.directions}:d.project);
      setAssets(d.assets);setSelected(s=>d.assets.some((a:Asset)=>a.id===s)?s:d.assets.find((a:Asset)=>a.kind==='image'&&a.label===d.project.directions[0]?.name)?.id||d.assets.find((a:Asset)=>a.kind==='image')?.id||d.assets[0]?.id||null);
      setProjectError('');
    }catch{if(loadGuard.current.current(ticket)&&targetProject.current===pid)setProjectError('This project could not be opened. Retry to keep working, or return to your projects.');}
    finally{if(loadGuard.current.current(ticket))setProjectLoading(false);}
  },[]);

  useEffect(()=>{
    if(bootstrapped.current)return;
    bootstrapped.current=true;
    if(window.matchMedia('(max-width:700px)').matches)setInspect(false);
    const params=new URLSearchParams(window.location.search);
    const pid=params.get('project');
    if(pid&&/^[a-f0-9]{32}$/.test(pid))setId(pid);
    if(params.get('demo')==='1'){
      params.delete('demo');
      window.history.replaceState(null,'','/studio');
      setBusy(true);
      api('demo',{}).then(p=>{setId(p.id);return refresh();}).catch(e=>notify(e.message)).finally(()=>setBusy(false));
    }
    const template=params.get('template');
    if(template){
      setForm({...initial,title:template==='film'?'My short film':template==='image'?'My design project':'My launch pack',format:template==='film'?'9:16':'1:1'});
      setStudioFormat(template==='film'?'film':template==='image'?'art':'marketing');
      setModal('create');
      window.history.replaceState(null,'','/studio');
    }
    refresh();
    loadModels();
  },[refresh,notify,loadModels]);

  useEffect(()=>{
    targetProject.current=id;loadGuard.current.invalidate();quoteGuard.current.invalidate();quoteAbort.current?.abort();setQuote(null);setActionError('');setSaveError('');setProjectError('');
    const url=new URL(window.location.href);if(id)url.searchParams.set('project',id);else url.searchParams.delete('project');window.history.replaceState(null,'',url);
    if(id){setProjectLoading(true);load(id);}else{setProjectLoading(false);setProject(null);setAssets([]);setRefAssetId(null);}
  },[id,load]);

  useEffect(()=>{
    let cancelled=false;
    let timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const d:State=await api('state');
        if(cancelled)return;
        setState(d);setDataStatus('ready');setStateError('');
        const ready=d.jobs.filter(j=>j.state==='ready'&&!finished.current.has(j.id));
        ready.forEach(j=>finished.current.add(j.id));
        if(id&&ready.some(j=>j.projectId===id))await load(id);
        const running=d.jobs.some(j=>['queued','submitting','processing'].includes(j.state));
        timer=setTimeout(poll,document.hidden?30000:running?500:10000);
      }catch{if(!cancelled){setStateError('Live updates are paused. Your current work is still available.');timer=setTimeout(poll,10000);}}
    }
    timer=setTimeout(poll,500);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[id,load]);

  useEffect(()=>{
    const listener=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setModal('create');}};
    window.addEventListener('keydown',listener);
    return()=>window.removeEventListener('keydown',listener);
  },[]);

  useEffect(()=>{
    if(!modal&&!quote)return;
    const previous=document.activeElement as HTMLElement|null;
    const dialog=document.querySelector('[role="dialog"]');
    const getFocusable=()=>Array.from(dialog?.querySelectorAll<HTMLElement>('button:not([disabled]),[href],input,textarea,select,[tabindex="0"]')||[]).filter(e=>e.getClientRects().length);
    const timer=setTimeout(()=>{const nodes=getFocusable();(nodes.find(e=>e.tagName==='INPUT')||nodes[0])?.focus();},0);
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();if(!actionLatch.current.isActive()){setModal(null);setQuote(null);}}
      if(e.key==='Tab'){
        const nodes=getFocusable(),first=nodes[0],last=nodes.at(-1);
        if(!first)return;
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
    };
    document.addEventListener('keydown',key);
    return()=>{clearTimeout(timer);document.removeEventListener('keydown',key);previous?.focus();};
  },[modal,quote]);

  useEffect(()=>{const host=messagesEnd.current?.parentElement;if(host&&host.scrollHeight-host.scrollTop-host.clientHeight<180)messagesEnd.current?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'end'});},[project?.messages.length]);

  const run=async(fn:()=>Promise<void>,label='Working…')=>{const release=actionLatch.current.acquire();if(!release)return;setBusy(true);setOperationLabel(label);setActionError('');try{await fn();}catch(e){if((e as Error).name!=='AbortError'){const message=e instanceof Error?e.message:'This action could not complete. Your input has been kept.';setActionError(message);}}finally{release();setBusy(false);setOperationLabel('');}};

  const save=async(p:Project)=>{
    saveCount.current++;setSaving(true);
    const pending=saveQueue.current.catch(()=>{}).then(async()=>{
      try{const d=await api('projects/'+p.id,{title:p.title,brief:p.brief,audience:p.audience,tone:p.tone,colors:p.colors,format:p.format,shots:p.shots},'PATCH');
        if(targetProject.current===p.id){setSaved(fingerprint(d));setSaveError('');setProject(current=>current?.id===p.id&&fingerprint(current)===fingerprint(p)?d:current);}await refresh();
      }catch(e){if(targetProject.current===p.id)setSaveError('Your changes have not been saved. Keep this page open and retry.');throw e;}
      finally{saveCount.current--;setSaving(saveCount.current>0);}
    });saveQueue.current=pending;await pending;
  };
  const selectProject=async(pid:string|null,nextTab='Canvas',home?:string)=>{
    if(pid===id){if(home)setHomeTab(home);return;}
    const ticket=navGuard.current.begin(pid||'overview');
    if(project)viewMemory.current.set(project.id,{tab,selected,ref:refAssetId,prompt,dockPrompt,dockMode,taste:tasteId,format:studioFormat,variants,inspect});
    try{if(project&&dirty)await save(project);if(!navGuard.current.current(ticket))return;
      quoteGuard.current.invalidate();quoteAbort.current?.abort();setQuote(null);loadGuard.current.invalidate();targetProject.current=pid;
      const view=pid?viewMemory.current.get(pid):undefined;
      setSelected(view?.selected||null);setRefAssetId(view?.ref||null);setPrompt(view?.prompt||'');setDockPrompt(view?.dockPrompt||'');setDockMode(view?.dockMode||'image');
      if(view){setTasteId(view.taste);setStudioFormat(view.format);setVariants(view.variants);setInspect(view.inspect);}setTab(view?.tab||nextTab);if(home)setHomeTab(home);setId(pid);
    }catch{/* Save failure is visible inline. Do not discard the current project. */}
  };
  const changeTab=(next:string)=>run(async()=>{if(project&&dirty)await save(project);setTab(next);},'Saving changes…');

  const demo=()=>run(async()=>{if(project&&dirty)await save(project);const p=await api('demo',{});setId(p.id);setTab('Canvas');await refresh();},'Opening launch demo…');
  const create=()=>run(async()=>{const p=await api('projects',form);setId(p.id);setModal(null);setForm(initial);setTab('Canvas');await refresh();},'Creating your project…');
  const quickStart=()=>run(async()=>{
    const fmt=findStudioFormat(studioFormat)||STUDIO_FORMATS[0];
    const tp=findTastePreset(tasteId)||TASTE_PRESETS[0];
    const text=quickPrompt.trim()||`New ${fmt.name} visual in ${tp.name} style`;
    const p=await api('projects',{
      title:text.slice(0,64),
      brief:text,
      audience:'Founders and creators',
      tone:`${tp.name} · ${tp.tagline}`,
      colors:tp.palette.join(', '),
      format:fmt.defaultRatio
    });
    setQuickPrompt(current=>current===quickPrompt?'':current);
    setId(p.id);
    setTab('Canvas');
    await refresh();
  });
  const sample=(template='bloom')=>run(async()=>{const p=await api('sample',{template});setId(p.id);setTab('Canvas');await refresh();});

  const request=async(
    kind:Kind,
    text=prompt,
    assetId?:string,
    shotId?:string,
    extra?:{variants?:number;endAssetId?:string}
  )=>{
    if(!project||targetProject.current!==project.id||projectLoading)return;
    if(modelStatus!=='ready'&&kind!=='render'){setActionError('Refresh the model catalog before requesting a cost review. Your prompt is kept.');return;}
    await run(async()=>{
      const ticket=quoteGuard.current.begin(project.id);quoteAbort.current?.abort();const controller=new AbortController();quoteAbort.current=controller;
      if(dirty)await save(project);
      const type=['chat','directions','storyboard'].includes(kind)?'text':kind==='edit'?'inpaint':kind==='video'?'video':'image';
      const reqVariants=kind==='image'?(extra?.variants??1):1;
      const q=await api('quote',{
        projectId:project.id,
        kind,
        prompt:text,
        assetId,
        endAssetId:extra?.endAssetId,
        shotId,
        model:choices[type],
        variants:reqVariants,
        tastePreset:tasteId,
        studioMode:studioFormat
      },undefined,controller.signal);
      if(!quoteGuard.current.current(ticket)||targetProject.current!==project.id)return;
      lastSavedFocus.current=document.activeElement as HTMLElement;setQuote({...q,projectId:project.id,projectTitle:project.title,draft:{prompt,dockPrompt},variants:reqVariants,tastePreset:tasteId});
    },'Preparing cost review…');
  };

  const approve=()=>run(async()=>{
    if(!quote||quote.projectId!==targetProject.current)return;
    await api('approve',{quoteId:quote.id});
    setQuote(null);
    if(quote.projectId===targetProject.current){setPrompt(current=>current===quote.draft?.prompt?'':current);setDockPrompt(current=>current===quote.draft?.dockPrompt?'':current);}
    notify('Added to your Blue Studio queue. You can keep working.');
    await refresh();
    if(id&&id===targetProject.current)await load(id);
  },'Adding to your queue…');

  const useAsReference=(asset:Asset,mode:'edit'|'video'='edit')=>{
    if(!canUseReference(asset)){setActionError('Choose a PNG, JPEG or WebP image. This asset is available to view and download.');return;}
    setSelected(asset.id);
    setRefAssetId(asset.id);
    setDockMode(mode);
    setTab('Canvas');
    requestAnimationFrame(()=>{dockRef.current?.focus({preventScroll:true});dockRef.current?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
  };

  const selectedAsset=assets.find(a=>a.id===selected);
  const refAsset=assets.find(a=>a.id===refAssetId)||null;
  const activeTaste=findTastePreset(tasteId)||TASTE_PRESETS[0];
  const activeFormat=findStudioFormat(studioFormat)||STUDIO_FORMATS[1];
  const projectJobs=state.jobs.filter(j=>j.projectId===id);
  const active=projectJobs.filter(j=>['queued','submitting','processing'].includes(j.state));
  const available=models.filter(m=>m.type===modelType);
  const chosen=available.find(m=>m.id===choices[modelType]);
  const dockModelType=dockMode==='edit'?'inpaint':dockMode==='video'?'video':'image';
  const dockChosen=models.find(m=>m.type===dockModelType&&m.id===choices[dockModelType]);
  const imageAssets=assets.filter(a=>a.kind==='image');
  const shotsWithFrames=project?.shots.filter(s=>Boolean(s.assetId)).length||0;
  const readyVideos=assets.filter(a=>a.kind==='video').length;

  const upload=(file:File)=>run(async()=>{
    if(!project)return;
    const data=new FormData();
    data.set('projectId',project.id);
    data.set('file',file);
    const r=await fetch('/api/upload',{method:'POST',body:data});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error);
    await load(project.id);
    if(targetProject.current!==project.id)return;
    setSelected(d.id);
    setRefAssetId(d.id);
    notify('Reference added to your private project.');
  });

  const updateShot=(sid:string,field:string,value:string)=>{
    if(!project)return;
    setProject({...project,shots:project.shots.map(s=>s.id===sid?{...s,[field]:['assetId','endAssetId'].includes(field)?value||undefined:value}:s)});
  };

  const addShot=()=>{
    if(!project)return;
    const shot:Shot={id:crypto.randomUUID().replaceAll('-',''),title:`Scene ${project.shots.length+1}`,prompt:'Smooth architectural dolly push with subtle cobalt daylight reflection',duration:5,caption:'',assetId:imageAssets[0]?.id};
    run(async()=>{await save({...project,shots:[...project.shots,shot]});});
  };

  const submitDock=()=>{
    if(!dockPrompt.trim())return;
    const targetRef=refAsset?.id;
    if((dockMode==='edit'||dockMode==='video')&&!targetRef){
      notify('Pin a PNG, JPEG or WebP image as reference first.');
      return;
    }
    request(dockMode,dockPrompt,dockMode==='image'?undefined:targetRef,undefined,{variants:dockMode==='image'?variants:1});
  };

  return (
    <div className="app-shell studio-heritage">
      <aside className="sidebar">
        <button className="wordmark" aria-label="Blue Studio home" onClick={()=>selectProject(null)}><Bloom size={28}/><span>BLUE<span className="brand-studio">STUDIO</span><small>CREATIVE WORKSPACE</small></span></button>
        <button className="workspace-switch" title="Workspace settings" onClick={()=>setModal('settings')}>
          <span className="workspace-avatar">S</span>
          <span>Creative room<small>Venice · local workspace</small></span>
          <span className="glyph" aria-hidden="true">▾</span>
        </button>
        <button className="new-project side" onClick={()=>setModal('create')}><span className="glyph" aria-hidden="true">+</span> New project <span className="keycap">⌘ K</span></button>
        <div className="nav-label">STUDIO</div>
        <nav>
          <button className={!id&&homeTab==='Projects'?'nav-active':''} onClick={()=>selectProject(null,'Canvas','Projects')}>Overview</button>
          <button className={!id&&homeTab==='Templates'?'nav-active':''} onClick={()=>selectProject(null,'Canvas','Templates')}>Templates<span className="nav-tag">3</span></button>
          <button onClick={()=>project?changeTab('Assets'):notify('Open a project to explore its assets.')}>Asset library</button>
          <button onClick={()=>project?changeTab('Storyboard'):notify('Open a project to open Video Director.')}>Video Director</button>
          <a className="side-nav-link" href="/tools">Free Creative Kit<span className="nav-tag">6</span></a>
        </nav>
        <div className="nav-label projects-label">YOUR PROJECTS<button title="Create project" onClick={()=>setModal('create')}><span className="glyph" aria-hidden="true">+</span></button></div>
        <div className="project-nav">
          {state.projects.length?state.projects.slice(0,8).map(p=>(
            <button className={p.id===id?'project-active':''} key={p.id} onClick={()=>selectProject(p.id)}><span className="project-dot"/>{p.title}</button>
          )):<p>Your next visual starts here.</p>}
        </div>
        <div className="side-bottom">
          <div className="budget-card">
            <div><Bloom size={16}/><span>Creative budget</span></div>
            <p>{dataStatus==='ready'?`$${usd(Math.max(0,state.budgetMicros-state.protectedMicros))} of $${usd(state.budgetMicros)} available`:'Checking available budget…'}</p>
            <div className="budget-track"><i style={{width:`${Math.min(100,state.protectedMicros/Math.max(1,state.budgetMicros)*100)}%`}}/></div>
            <small>Upfront quote caps · Venice API</small>
          </div>
          <button className="settings-link" onClick={()=>setModal('settings')}>Studio settings<span className="glyph" aria-hidden="true">→</span></button>
          <a className="studio-site-link" href="/">About Blue Studio</a>
          <div className="profile"><span className="profile-avatar">S</span><span>Shun<small>Local alpha</small></span><span className="alpha">ALPHA</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb"><span>Blue Studio</span><span className="glyph" aria-hidden="true">→</span><strong>{project?.title||'Overview'}</strong></div>
          <div className="top-actions">
            <span className="privacy-pill" title="Projects stay local; AI routed through Venice">Private room</span>
            <span className={'connection '+(state.configured?'connected':'')}><i/>{dataStatus!=='ready'?'Checking connection…':state.configured?'Venice connected':'Connect Venice'}</span>
            <button className="text-button top-text" onClick={()=>setModal('settings')}>Settings</button>
            <span className="small-avatar">S</span>
          </div>
        </header>

        <div className="interaction-feedback" aria-live="polite">
          {dataStatus==='loading'&&<div className="interaction-notice"><span className="glyph spin" aria-hidden="true">…</span>Opening your private room…</div>}
          {stateError&&<div className="interaction-notice is-error" role="alert"><span>{stateError}</span><button onClick={()=>refresh()}>Retry sync</button></div>}
          {modelStatus==='error'&&<div className="interaction-notice"><span>Model catalog unavailable. Your work is safe; refresh before generating.</span><button onClick={loadModels}>Retry models</button></div>}
          {saveError&&<div className="interaction-notice is-error" role="alert"><span>{saveError} Your changes are still here.</span><button onClick={()=>project&&run(()=>save(project),'Saving changes…')}>Retry save</button></div>}
          {actionError&&<div className="interaction-notice is-error" role="alert"><span>{actionError}</span><button onClick={()=>setActionError('')}>Dismiss</button></div>}
          {busy&&<div className="interaction-notice operation-progress" role="status"><span className="glyph spin" aria-hidden="true">…</span>{operationLabel}</div>}
        </div>
        {projectLoading||projectError?(
          <section className="project-loading" aria-busy={projectLoading}>
            {projectLoading?<><span className="glyph spin" aria-hidden="true">…</span><h2>Opening your project…</h2><p>Your previous work stays saved.</p></>:<><h2>Couldn’t open this project.</h2><p>{projectError}</p><button className="primary" onClick={()=>{if(id){setProjectLoading(true);load(id);}}}>Try again</button><button className="text-button" onClick={()=>selectProject(null)}>Back to projects</button></>}
          </section>
        ):!project?(
          <div className="dashboard">
            <section className="studio-command-hero">
              <div className="studio-command-head">
                <div>
                  <span className="eyebrow"><span className="tiny-bloom">■</span> BLUE STUDIO / POWERED BY VENICE</span>
                  <h1>What do you want to create?</h1>
                </div>
                <div className="studio-command-links">
                  {state.demoAvailable&&<button className="secondary" onClick={demo} disabled={busy}>Explore launch demo</button>}
                  <a className="secondary" href="/tools">Free Creative Kit</a>
                </div>
              </div>

              <div className="studio-command-box">
                <div className="studio-command-bar">
                  <div className="format-switcher" role="group" aria-label="Quick format">
                    {STUDIO_FORMATS.map(fmt=>(
                      <button key={fmt.id} type="button" aria-pressed={studioFormat===fmt.id} className={studioFormat===fmt.id?'active':''} onClick={()=>setStudioFormat(fmt.id)}>
                        {fmt.shortLabel} <small>{fmt.defaultRatio}</small>
                      </button>
                    ))}
                  </div>
                  <span className="dock-privacy">Venice private · Upfront caps</span>
                </div>
                <textarea
                  rows={2}
                  placeholder={`Describe a ${activeFormat.shortLabel.toLowerCase()} concept in ${activeTaste.name} taste…`}
                  value={quickPrompt}
                  onChange={e=>setQuickPrompt(e.target.value)}
                  onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))quickStart();}}
                />
                <div className="studio-command-foot">
                  <div className="taste-strip">
                    {TASTE_PRESETS.slice(0,6).map(tp=>(
                      <button key={tp.id} type="button" aria-pressed={tasteId===tp.id} className={'taste-chip '+(tasteId===tp.id?'active':'')} onClick={()=>setTasteId(tp.id)}>
                        <span className="taste-swatches">{tp.palette.map(c=><i key={c} style={{background:c}}/>)}</span>
                        <span>{tp.name}</span>
                      </button>
                    ))}
                  </div>
                  <button className="primary" onClick={quickStart} disabled={busy}>
                    {busy?<span className="glyph spin" aria-hidden="true">…</span>:<span className="glyph" aria-hidden="true">+</span>}
                    <span>Create &amp; open room</span>
                  </button>
                </div>
              </div>
            </section>

            <section className="start-section">
              <div className="section-heading"><h2>Start with a format</h2><span>Choose a format. Make it yours.</span></div>
              <div className="format-pills-grid">
                {STUDIO_FORMATS.map(fmt=>(
                  <button
                    key={fmt.id}
                    className="mode-card"
                    onClick={()=>{
                      setStudioFormat(fmt.id);
                      setForm({...initial,title:`New ${fmt.shortLabel} project`,format:fmt.defaultRatio});
                      setModal('create');
                    }}
                  >
                    <div className="mode-card-top">
                      <span className="mode-badge">{fmt.defaultRatio}</span>
                      <span className="glyph" aria-hidden="true">+</span>
                    </div>
                    <strong>{fmt.name}</strong>
                    <p>{fmt.description}</p>
                  </button>
                ))}
              </div>
            </section>

            <section className="projects-section">
              <div className="section-heading">
                <div className="section-tabs">{['Projects','Templates'].map(t=><button className={homeTab===t?'active':''} onClick={()=>setHomeTab(t)} key={t}>{t}{t==='Projects'&&<span>{state.projects.length}</span>}</button>)}</div>
                <label className="search"><input placeholder="Find a project" value={search} onChange={e=>setSearch(e.target.value)}/></label>
              </div>
              {homeTab==='Projects'&&dataStatus==='ready'&&state.projects.length>0&&!state.projects.some(p=>p.title.toLowerCase().includes(search.toLowerCase()))&&<div className="search-empty"><h3>No projects match “{search}”</h3><p>Try a different name or return to all your projects.</p><button className="secondary" onClick={()=>setSearch('')}>Clear search</button></div>}
              <div className="projects-grid">
                {homeTab==='Projects'&&state.projects.filter(p=>p.title.toLowerCase().includes(search.toLowerCase())).map((p,i)=>(
                  <button key={p.id} className="project-card" onClick={()=>selectProject(p.id)}>
                    <div className="project-cover">
                      <img src={state.covers?.[p.id]?'/api/assets/'+state.covers[p.id]:`/samples/${['bloom','orbit','studio'][i%3]}.svg`} alt={p.title+' cover'}/>
                      <span>{p.sample?'Sample project':'Project'}</span>
                      <span className="cover-open"></span>
                    </div>
                    <div className="project-card-title"><strong>{p.title}</strong></div>
                    <p>{p.format} <span>·</span> {new Date(p.updatedAt).toLocaleDateString('en',{month:'short',day:'numeric'})}</p>
                  </button>
                ))}
                {(homeTab==='Templates'||(dataStatus==='ready'&&!state.projects.length))&&['bloom','orbit','studio'].map((art,i)=>(
                  <button className="project-card" key={art} onClick={()=>sample(art)} disabled={busy}>
                    <div className="project-cover">
                      <img src={`/samples/${art}.svg`} alt={['Cobalt room','After hours','Soft studio'][i]+' sample illustration'}/>
                      <span>Sample template</span>
                      <span className="cover-open"></span>
                    </div>
                    <div className="project-card-title"><strong>{['Cobalt launch visual','After hours campaign','Quiet studio study'][i]}</strong></div>
                    <p>Launch pack <span>·</span> Hand-designed sample</p>
                  </button>
                ))}
              </div>
            </section>
            <footer className="dashboard-footer"><Bloom size={16}/> Your private blue room for design, art, and motion.<span>Blue Studio · tryblue.studio</span></footer>
          </div>
        ):(
          <div className="project-workspace">
            <div className="project-toolbar">
              <div>
                <div className="project-eyebrow">
                  {project.sample?'SAMPLE PROJECT':'PRIVATE PROJECT'}
                  <span className="save-status">{saving?<span className="glyph spin" aria-hidden="true">…</span>:dirty?<span className="glyph" aria-hidden="true">•</span>:<span className="glyph" aria-hidden="true">✓</span>} {saving?'Saving…':dirty?'Unsaved changes':'Saved locally'}</span>
                </div>
                <input className="project-title" value={project.title} onChange={e=>setProject({...project,title:e.target.value})} onBlur={()=>save(project).catch(e=>notify(e.message))} aria-label="Project title" maxLength={80}/>
              </div>
              <div className="toolbar-actions">
                <button className="secondary" onClick={()=>inputRef.current?.click()}>Upload ref</button>
                <a className="primary" href={'/api/export/'+project.id} onClick={e=>{if(dirty){e.preventDefault();run(async()=>{await save(project);window.location.assign('/api/export/'+project.id);});}}}>Export pack</a>
                <button className="text-button top-text" aria-expanded={inspect} onClick={()=>setInspect(!inspect)}>{inspect?'Hide chat':'Show chat'}</button>
              </div>
            </div>

            <div className="workspace-tabs">
              <div>
                {[
                  {id:'Canvas',label:'Gallery & Canvas'},
                  {id:'Storyboard',label:'Video Director'},
                  {id:'Assets',label:`Assets (${assets.length})`},
                  {id:'Brief',label:'Brief & Brand'}
                ].map(t=>(
                  <button className={tab===t.id?'active':''} key={t.id} onClick={()=>changeTab(t.id)}>{t.label}</button>
                ))}
              </div>
              <div className="workspace-meta-pills">
                <span className="taste-pill-active" title={activeTaste.tagline}><i style={{background:activeTaste.palette[0]}}/>{activeTaste.name}</span>
                <span className="format-pill">{project.format}</span>
              </div>
            </div>

            <div className={'workspace-body '+(!inspect?'no-inspector':'')}>
              <div className="canvas-area">
                {tab==='Canvas'&&(
                  <>
                    <div className="taste-bar">
                      <div className="taste-bar-row">
                        <div className="format-switcher" role="group" aria-label="Studio format mode">
                          {STUDIO_FORMATS.map(fmt=>(
                            <button
                              key={fmt.id}
                              type="button"
                              aria-pressed={studioFormat===fmt.id} className={studioFormat===fmt.id?'active':''}
                              onClick={()=>setStudioFormat(fmt.id)}
                            >{fmt.shortLabel}</button>
                          ))}
                        </div>
                        <button type="button" className="text-button" onClick={()=>setShowAllTastes(!showAllTastes)}>
                          {showAllTastes?'Compact presets':'All 16 Taste Presets'}
                        </button>
                      </div>
                      <div className={'taste-strip '+(showAllTastes?'expanded':'')}>
                        {(showAllTastes?TASTE_PRESETS:TASTE_PRESETS.slice(0,8)).map(tp=>(
                          <button
                            key={tp.id}
                            type="button"
                            aria-pressed={tasteId===tp.id} className={'taste-chip '+(tasteId===tp.id?'active':'')}
                            onClick={()=>setTasteId(tp.id)}
                            title={tp.tagline}
                          >
                            <span className="taste-swatches">{tp.palette.map(c=><i key={c} style={{background:c}}/>)}</span>
                            <span>{tp.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="canvas-heading">
                      <div>
                        <span className="eyebrow">ACTIVE CANVAS · {activeFormat.name.toUpperCase()} × {activeTaste.name.toUpperCase()}</span>
                        <h2>{selectedAsset?.label||'Your canvas is ready.'}</h2>
                      </div>
                      <div className="canvas-heading-actions">
                        {selectedAsset&&canUseReference(selectedAsset)&&(
                          <button className="secondary" onClick={()=>useAsReference(selectedAsset,'edit')}>Use as reference</button>
                        )}
                        <button className="text-button" onClick={()=>request('directions','Explore three visual directions')} disabled={busy}>3 Directions</button>
                      </div>
                    </div>

                    {selectedAsset?(
                      <div className="large-preview">
                        {selectedAsset.kind==='image'?<img src={'/api/assets/'+selectedAsset.id} alt={selectedAsset.label}/>:<video src={'/api/assets/'+selectedAsset.id} controls/>}
                        <div className="preview-badges">
                          <span>{selectedAsset.sample?'Hand-designed sample':selectedAsset.model}</span>
                          <div className="preview-actions">
                            {canUseReference(selectedAsset)&&<button onClick={()=>useAsReference(selectedAsset,'edit')} title="Use as edit reference">Ref</button>}
                            <a href={'/api/assets/'+selectedAsset.id+'?download=1'} title="Download asset">Download</a>
                          </div>
                        </div>
                      </div>
                    ):(
                      <div className="empty-canvas">
                        <Bloom size={62}/>
                        <h3>Step into your blue room.</h3>
                        <p>Use the floating dock below to generate 1–4 visuals with <strong>{activeTaste.name}</strong>, or upload a reference.</p>
                        <button className="secondary" onClick={()=>inputRef.current?.click()}>Upload reference</button>
                      </div>
                    )}

                    {assets.length>0&&(
                      <>
                        <div className="directions-heading">
                          <h3>Gallery ({assets.length})</h3>
                          <button className="text-button" onClick={()=>changeTab('Assets')}>Open full library</button>
                        </div>
                        <div className="asset-strip">
                          {assets.map(a=>(
                            <div className={'asset-strip-item '+(a.id===selected?'selected':'')} key={a.id}>
                              <button className="asset-strip-thumb" onClick={()=>setSelected(a.id)}>
                                {a.kind==='image'?<img src={'/api/assets/'+a.id} alt={a.label}/>:<video src={'/api/assets/'+a.id} muted/>}
                                <span>{a.label}</span>
                              </button>
                              {a.kind==='image'&&(
                                <button className={'ref-mini-btn '+(refAssetId===a.id?'pinned':'')} onClick={()=>useAsReference(a,'edit')} title="Use as reference">
                                  {refAssetId===a.id?'Pinned ref':'Use as ref'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {project.directions.length>0&&(
                      <>
                        <div className="directions-heading"><h3>Creative directions</h3><span>{project.directions.length} directions</span></div>
                        <div className="directions-grid">
                          {project.directions.map((d,i)=>(
                            <button className="direction-card" key={d.id} onClick={()=>{setDockPrompt(d.prompt);setDockMode('image');const a=assets.find(a=>a.label===d.name);if(a)setSelected(a.id);}}>
                              <div className="direction-mini" style={{background:d.palette?.[0]||'#0047ff'}}>
                                <Bloom size={52}/><span>{String(i+1).padStart(2,'0')}</span>
                                <div>{d.palette.map(c=><i key={c} style={{background:c}}/>)}</div>
                              </div>
                              <strong>{d.name}</strong>
                              <p>{d.description}</p>
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    <div className="floating-dock" aria-label="Floating prompt dock">
                      <div className="dock-top">
                        <div className="dock-modes">
                          {([['image','Generate'],['edit','Edit ref'],['video','Animate']] as const).map(([m,label])=>(
                            <button key={m} type="button" aria-pressed={dockMode===m} className={dockMode===m?'active':''} onClick={()=>setDockMode(m)}>{label}</button>
                          ))}
                        </div>
                        {dockMode==='image'&&(
                          <div className="variant-picker" role="group" aria-label="Number of variants">
                            <span>Variants</span>
                            {[1,2,3,4].map(n=>(
                              <button key={n} type="button" aria-pressed={variants===n} className={variants===n?'active':''} onClick={()=>setVariants(n)}>{n}×</button>
                            ))}
                          </div>
                        )}
                        <span className="dock-privacy">{dockChosen?.privacy||(modelStatus==='loading'?'Checking models…':'Model privacy unavailable')}</span>
                      </div>

                      {refAsset&&(
                        <div className="dock-ref-chip">
                          <img src={'/api/assets/'+refAsset.id} alt={refAsset.label}/>
                          <span>Reference: <strong>{refAsset.label}</strong></span>
                          <button type="button" onClick={()=>setRefAssetId(null)} aria-label="Clear reference"><span className="glyph" aria-hidden="true">✕</span></button>
                        </div>
                      )}

                      {dockMode!=='image'&&!refAsset&&<p className="dock-hint">Pin a PNG, JPEG or WebP reference to {dockMode==='edit'?'edit it':'bring it into motion'}.</p>}
                      <div className="dock-input-row">
                        <textarea
                          ref={dockRef}
                          aria-label="Creative prompt"
                          rows={2}
                          placeholder={dockMode==='image'?`Describe a ${activeFormat.shortLabel.toLowerCase()} visual in ${activeTaste.name} taste…`:dockMode==='edit'?'Describe the exact local change to make on the pinned reference…':'Describe smooth camera movement for the pinned reference…'}
                          value={dockPrompt}
                          onChange={e=>setDockPrompt(e.target.value)}
                          onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))submitDock();}}
                        />
                        <button className="primary dock-submit" disabled={busy||!dockPrompt.trim()||modelStatus!=='ready'||(dockMode!=='image'&&!refAsset)} onClick={submitDock}>
                          {busy?<span className="glyph spin" aria-hidden="true">…</span>:<span className="glyph" aria-hidden="true">↑</span>}
                          <span>{dockMode==='image'?`Create ${variants}×`:dockMode==='edit'?'Edit':'Animate'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {tab==='Assets'&&(
                  <>
                    <div className="canvas-heading">
                      <div><span className="eyebrow">PRIVATE TO THIS PROJECT</span><h2>Project Asset Library</h2></div>
                      <button className="secondary" onClick={()=>inputRef.current?.click()}>Upload reference</button>
                    </div>
                    <div className="assets-grid">
                      {assets.map(a=>(
                        <div className="asset-tile" key={a.id}>
                          <button className="asset-tile-media" onClick={()=>{setSelected(a.id);setTab('Canvas');}}>
                            {a.kind==='image'?<img src={'/api/assets/'+a.id} alt={a.label}/>:<video src={'/api/assets/'+a.id}/>}
                          </button>
                          <div className="asset-tile-body">
                            <strong>{a.label}</strong>
                            <span>{a.parentId?'New version':a.sample?'Sample':'Original'} · {a.kind} · {a.model}</span>
                            <div className="asset-tile-actions">
                              {canUseReference(a)&&<button onClick={()=>useAsReference(a,'edit')}>Use as reference</button>}
                              {canUseReference(a)&&<button onClick={()=>useAsReference(a,'video')}>Send to motion</button>}
                              <a href={'/api/assets/'+a.id+'?download=1'}>Download</a>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {!assets.length&&<div className="empty-canvas"><h3>No assets yet.</h3><p>Uploads and Venice generations stay private here.</p></div>}
                  </>
                )}

                {tab==='Storyboard'&&(
                  <>
                    <div className="canvas-heading">
                      <div><span className="eyebrow">3-STEP VIDEO DIRECTOR</span><h2>From keyframes to finished MP4.</h2></div>
                      <button className="text-button" onClick={()=>request('storyboard','Create a three-shot storyboard')}>Plan shots with Venice</button>
                    </div>

                    <div className="director-stepper" aria-label="Video Director steps">
                      <div className={shotsWithFrames>0?'done':'active'}>
                        <span>01</span>
                        <div><strong>Lock First &amp; Last Frames</strong><small>{shotsWithFrames}/{project.shots.length||0} scenes assigned</small></div>
                      </div>
                      <div className={readyVideos>0?'done':shotsWithFrames>0?'active':''}>
                        <span>02</span>
                        <div><strong>Review Quote &amp; Animate</strong><small>{readyVideos} motion clip{readyVideos===1?'':'s'} ready</small></div>
                      </div>
                      <div className={projectJobs.some(j=>j.kind==='render'&&j.state==='ready')?'done':''}>
                        <span>03</span>
                        <div><strong>Deterministic FFmpeg Render</strong><small>Exact captions · H.264 MP4</small></div>
                      </div>
                    </div>

                    <div className="storyboard-list">
                      {project.shots.map((s,i)=>{
                        const first=assets.find(a=>a.id===s.assetId);
                        const last=assets.find(a=>a.id===s.endAssetId);
                        return (
                          <article className="shot-card" key={s.id}>
                            <div className="shot-image">
                              {first?(first.kind==='image'?<img src={'/api/assets/'+first.id} alt={s.title}/>:<video src={'/api/assets/'+first.id} controls/>):<span className="shot-empty">No frame yet</span>}
                              <span>SCENE {i+1}<b>5 sec</b></span>
                              {last&&<div className="shot-end-badge"><img src={'/api/assets/'+last.id} alt="End frame"/><span>End frame</span></div>}
                            </div>
                            <div className="shot-content">
                              <input aria-label={'Scene '+(i+1)+' title'} value={s.title} onChange={e=>updateShot(s.id,'title',e.target.value)} onBlur={()=>save(project).catch(e=>notify(e.message))}/>
                              <div className="shot-frame-row">
                                <label>First frame (required)
                                  <select aria-label="First frame reference" value={s.assetId||''} onChange={e=>{const p={...project,shots:project.shots.map(x=>x.id===s.id?{...x,assetId:e.target.value||undefined}:x)};setProject(p);save(p).catch(e=>notify(e.message));}}>
                                    <option value="">Choose start frame</option>
                                    {assets.map(a=><option key={a.id} value={a.id}>{a.label} ({a.kind})</option>)}
                                  </select>
                                </label>
                                <label>Last frame (optional anchor)
                                  <select aria-label="Last frame anchor" value={s.endAssetId||''} onChange={e=>{const p={...project,shots:project.shots.map(x=>x.id===s.id?{...x,endAssetId:e.target.value||undefined}:x)};setProject(p);save(p).catch(e=>notify(e.message));}}>
                                    <option value="">None (open end)</option>
                                    {imageAssets.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
                                  </select>
                                </label>
                              </div>
                              <label>On-screen caption (exact FFmpeg overlay)
                                <input value={s.caption} onChange={e=>updateShot(s.id,'caption',e.target.value)} onBlur={()=>save(project).catch(e=>notify(e.message))} maxLength={75}/>
                              </label>
                              <label>Camera &amp; motion direction
                                <textarea value={s.prompt} onChange={e=>updateShot(s.id,'prompt',e.target.value)} onBlur={()=>save(project).catch(e=>notify(e.message))}/>
                              </label>
                              <div className="shot-controls">
                                <button className="primary" onClick={()=>{setModelType('video');request('video',s.prompt,s.assetId,s.id,{endAssetId:s.endAssetId});}}>Step 2 · Animate shot</button>
                                {first&&first.kind==='image'&&<button className="secondary" onClick={()=>useAsReference(first,'edit')}>Edit frame</button>}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    <button className="add-scene" onClick={addShot} disabled={project.shots.length>=6}><span className="glyph" aria-hidden="true">+</span>Add scene (up to 6)</button>
                    <div className="film-export">
                      <div><strong>Step 3 · Render deterministic MP4</strong><p>Local FFmpeg assembly with exact captions · $0 AI charge.</p></div>
                      <button className="primary" onClick={()=>request('render')}><span className="glyph" aria-hidden="true">▶</span>Render film</button>
                    </div>
                    {projectJobs.filter(j=>j.kind==='render'&&j.state==='ready').map(j=>(
                      <a key={j.id} className="download-film" href={'/api/render/'+j.id}><span className="glyph" aria-hidden="true">✓</span>Film ready to download (H.264 MP4)</a>
                    ))}
                  </>
                )}

                {tab==='Brief'&&(
                  <div className="brief-editor">
                    <span className="eyebrow">PROJECT BRIEF &amp; BRAND KIT</span>
                    <h2>Anchor your visual direction.</h2>
                    <label>What are you making?<textarea rows={7} value={project.brief} onChange={e=>setProject({...project,brief:e.target.value})}/></label>
                    <div className="form-row">
                      <label>Audience<input value={project.audience} onChange={e=>setProject({...project,audience:e.target.value})}/></label>
                      <label>Visual tone<input value={project.tone} onChange={e=>setProject({...project,tone:e.target.value})}/></label>
                    </div>
                    <label>Brand colors<input value={project.colors} onChange={e=>setProject({...project,colors:e.target.value})}/></label>
                    <label>Output aspect ratio
                      <select value={project.format} onChange={e=>setProject({...project,format:e.target.value as Project['format']})}><option>1:1</option><option>9:16</option><option>16:9</option></select>
                    </label>
                    <button className="primary" onClick={()=>run(async()=>{await save(project);notify('Brief saved. Your next generation will use it.');})}><span className="glyph" aria-hidden="true">✓</span>Save brief</button>
                    <div className="danger-zone">
                      <p>Delete this project and its local media. Active or uncertain jobs must be resolved first.</p>
                      <button className="danger" onClick={()=>{if(confirm('Delete this project and its local assets? This cannot be undone.'))run(async()=>{await api('projects/'+project.id,undefined,'DELETE');setId(null);refresh();});}}>Delete project</button>
                    </div>
                  </div>
                )}
              </div>

              {inspect&&(
                <aside className="inspector">
                  <div className="inspector-top"><span>Studio partner</span><span className="venice-powered">V Venice</span><button className="mobile-chat-close icon-button" aria-label="Close studio chat" onClick={()=>setInspect(false)}><span className="glyph" aria-hidden="true">✕</span></button></div>
                  <div className="messages">
                    {!project.messages.length&&(
                      <div className="chat-welcome">
                        <div className="chat-bloom"><Bloom size={24}/></div>
                        <h3>Direct your project by chat.</h3>
                        <p>Refine the brief, explore 3 visual directions, or edit the active frame without losing originals.</p>
                        <button onClick={()=>request('directions','Explore three distinct visual directions.')}>Explore 3 visual directions<span className="glyph" aria-hidden="true">→</span></button>
                        <button onClick={()=>request('chat','Help me sharpen the creative brief and visual taste.')}>Refine my brief<span className="glyph" aria-hidden="true">→</span></button>
                        <button onClick={()=>request('storyboard','Create a three-shot storyboard.')}>Plan a 3-shot film<span className="glyph" aria-hidden="true">→</span></button>
                      </div>
                    )}
                    {project.messages.map(m=>(
                      <div className={'message '+m.role} key={m.id}>
                        <span>{m.role==='assistant'?<Bloom size={15}/>:<span className="user-dot">S</span>}{m.role==='assistant'?'Blue Studio':'You'}</span>
                        <div className="message-copy"><Markdown skipHtml components={{a:({children,href})=><a href={href} target="_blank" rel="noreferrer noopener">{children}</a>}}>{m.content}</Markdown></div>
                        {m.role==='assistant'&&m.actions?.length?(
                          <div className="chat-actions">
                            {m.actions.map((action,i)=>{
                              const frame=action.kind==='video'?(selectedAsset?.kind==='image'?selectedAsset:imageAssets[0]):undefined;
                              const blocked=busy||(action.kind==='video'&&!frame);
                              return <button key={i} disabled={blocked} title={action.kind==='video'&&!frame?'Create or select an image first: video starts from a frame':'Review the cost before anything runs'} onClick={()=>request(action.kind,action.prompt,frame?.id)}>
                                {action.label}<span className="glyph" aria-hidden="true">→</span>
                              </button>;
                            })}
                            <small>{m.actions.some(x=>x.kind==='video')&&!(selectedAsset?.kind==='image'||imageAssets.length)?'Video starts from an image: create one first. ':''}Each step shows its cost before it runs.</small>
                          </div>
                        ):null}
                      </div>
                    ))}
                    {active.map(j=>(
                      <div className="job-progress" key={j.id}><span className="glyph spin" aria-hidden="true">…</span><span>{j.state==='queued'?'Waiting for worker':j.state==='submitting'?'Creating with Venice':'Rendering media'}<small>{j.kind} · budget protected</small></span></div>
                    ))}
                    {projectJobs.filter(j=>['failed','unknown'].includes(j.state)).slice(0,3).map(j=>(
                      <div className="job-error" key={j.id}><span>{j.error}<small>{j.kind} · {j.state}</small></span></div>
                    ))}
                    <div ref={messagesEnd}/>
                  </div>

                  <div className="composer">
                    <div className="composer-actions">
                      {['text','image','inpaint','video'].map((type,i)=>(
                        <button className={type===modelType?'active':''} onClick={()=>setModelType(type)} key={type} title={['Chat','Create image','Edit image','Create video'][i]}>
                          {[,,,][i]}
                          <span>{['Chat','Image','Edit','Video'][i]}</span>
                        </button>
                      ))}
                    </div>
                    <textarea
                      placeholder={modelType==='text'?'Ask Blue Studio to refine or brainstorm…':modelType==='image'?'Describe the visual you want…':modelType==='inpaint'?'Describe a local edit on the selected asset…':'Describe camera movement…'}
                      value={prompt}
                      onChange={e=>setPrompt(e.target.value)}
                      onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&prompt.trim())request(modelType==='text'?'chat':modelType==='image'?'image':modelType==='inpaint'?'edit':'video',prompt,selected||undefined);}}
                    />
                    <div className="composer-bottom">
                      <select aria-label="Venice model" value={choices[modelType]||''} onChange={e=>setChoices({...choices,[modelType]:e.target.value})}>
                        <option value="">Choose a model</option>
                        {available.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
                      </select>
                      <button className="send-button" disabled={busy||!prompt.trim()} title="Review generation cost" onClick={()=>request(modelType==='text'?'chat':modelType==='image'?'image':modelType==='inpaint'?'edit':'video',prompt,selected||undefined)}>
                        {busy?<span className="glyph spin" aria-hidden="true">…</span>:<span className="glyph" aria-hidden="true">↑</span>}
                      </button>
                    </div>
                  </div>

                  <div className="composer-note">
                    {chosen?`${chosen.privacy} model · `:''}Review cost before generating
                    {!state.configured&&<button onClick={()=>setModal('settings')}>Connect Venice</button>}
                  </div>

                  {selectedAsset&&(
                    <div className="asset-details">
                      <span>SELECTED ASSET</span>
                      <strong>{selectedAsset.label}</strong>
                      <small>{selectedAsset.sample?'Hand-designed sample':selectedAsset.parentId?'New version · original retained':'Original asset'}</small>
                      <div>
                        {canUseReference(selectedAsset)&&<button onClick={()=>useAsReference(selectedAsset,'edit')}>Use as reference</button>}
                        <a href={'/api/assets/'+selectedAsset.id+'?download=1'}>Download</a>
                      </div>
                    </div>
                  )}
                </aside>
              )}
            </div>
          </div>
        )}
      </main>

      <input ref={inputRef} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)upload(f);e.target.value='';}}/>

      {toast&&<div role="status" className="toast">{toast}<button onClick={()=>setToast('')} aria-label="Dismiss"><span className="glyph" aria-hidden="true">✕</span></button></div>}

      {modal&&(
        <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null);}}>
          <section role="dialog" aria-modal="true" aria-label={modal==='create'?'Start a project':'Studio settings'} className={'modal '+(modal==='create'?'create-modal':'')}>
            <button className="modal-close icon-button" onClick={()=>setModal(null)} aria-label="Close dialog"><span className="glyph" aria-hidden="true">✕</span></button>
            {modal==='create'?(
              <>
                <span className="modal-bloom"><Bloom size={30}/></span>
                <span className="eyebrow">BLUE STUDIO · NEW PROJECT</span>
                <h2>What are we creating?</h2>
                <p>Pick a format and describe your idea. You can pair it with any of the 16 Taste Presets inside the room.</p>
                <form onSubmit={e=>{e.preventDefault();create();}}>
                  <label>Project name<input autoFocus required placeholder="Cobalt launch campaign" maxLength={80} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
                  <label>Creative brief<textarea placeholder="Describe your product, visual mood, or story…" rows={4} value={form.brief} onChange={e=>setForm({...form,brief:e.target.value})} maxLength={6000}/></label>
                  <div className="form-row">
                    <label>Audience<input value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})}/></label>
                    <label>Visual tone<input value={form.tone} onChange={e=>setForm({...form,tone:e.target.value})}/></label>
                  </div>
                  <fieldset className="format-fieldset">
                    <legend>Aspect ratio</legend>
                    <div className="format-choice">
                      {['1:1','9:16','16:9'].map(f=>(
                        <button type="button" className={form.format===f?'active':''} onClick={()=>setForm({...form,format:f as Brief['format']})} key={f}>
                          <span className={'ratio-icon ratio-'+f.replace(':','-')}/>{f}<small>{f==='1:1'?'Square':f==='9:16'?'Vertical':'Landscape'}</small>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <button className="primary modal-submit" disabled={busy}>{busy?<span className="glyph spin" aria-hidden="true">…</span>:<span className="glyph" aria-hidden="true">+</span>}Create project</button>
                </form>
              </>
            ):(
              <>
                <span className="modal-bloom"></span>
                <h2>Blue Studio settings.</h2>
                <p>Blue Studio routes all generative AI through Venice. Your API key stays server-side in <code>.env.local</code>, never in the browser.</p>
                <div className="settings-status"><span className={state.configured?'connected':''}><i/>{state.configured?'Venice key detected':'Venice not connected'}</span><code>VENICE_API_KEY</code></div>
                <p className="settings-help">Configure your dedicated key in <code>.env.local</code>, then restart <code>BlueStudio.command</code>.</p>
                <div className="settings-budget">
                  <span>Approved test ceiling</span>
                  <strong>${usd(state.budgetMicros)}</strong>
                  <p>${usd(state.protectedMicros)} protected across queued, completed, and uncertain jobs.</p>
                </div>
                <div className="privacy-note"><span className="glyph" aria-hidden="true">✓</span><p>Local-only alpha at tryblue.studio preview. No public gallery, no telemetry, and Venice model privacy is displayed per request.</p></div>
                <div className="launch-gates-box">
                  <strong>Production Launch Gates (Step 3)</strong>
                  <ul>
                    <li><span>Auth (Email/Passkey + Base Wallet)</span><em>Local cookie · Ready for cloud env</em></li>
                    <li><span>Private Object Storage (Signed URLs + SSRF)</span><em>Local disk · S3/R2 adapter ready</em></li>
                    <li><span>Billing (Web2 Card + Base 8453 USDC/x402)</span><em>Adapters ready · Configure keys</em></li>
                    <li><span>Agent-Native (/llms.txt, /SKILL.md, /api/v1/mcp)</span><em className="gate-ok">Live</em></li>
                  </ul>
                  <div className="launch-gate-links">
                    <a href="/tools">Open /tools</a>
                    <a href="/api/v1/status" target="_blank" rel="noreferrer">/api/v1/status</a>
                    <a href="/llms.txt" target="_blank" rel="noreferrer">/llms.txt</a>
                    <a href="/SKILL.md" target="_blank" rel="noreferrer">/SKILL.md</a>
                  </div>
                </div>
                <button className="secondary" onClick={()=>{refresh();loadModels();}}>Refresh connection</button>
              </>
            )}
          </section>
        </div>
      )}

      {quote&&(
        <div className="modal-backdrop">
          <section className="modal quote-modal" role="dialog" aria-modal="true" aria-label="Review cost">
            <button className="modal-close icon-button" aria-label="Close cost review" disabled={busy} onClick={()=>{setQuote(null);lastSavedFocus.current?.focus();}}><span className="glyph" aria-hidden="true">✕</span></button>
            <span className="modal-bloom"></span>
            <span className="eyebrow">COST CLARITY BEFORE GENERATION</span>
            <h2>{quote.kind==='render'?'Render final MP4?':'Approve this run?'}</h2>
            <p className="quote-project">For <strong>{quote.projectTitle}</strong></p><p>{quote.label}</p>
            <div className="quote-value">${usd(quote.capMicros)}<small>maximum budget reservation</small></div>
            <div className="quote-meta">
              <span>Action<strong>{quote.kind}{quote.variants&&quote.variants>1?` (${quote.variants}×)`:''}</strong></span>
              <span>Model<strong>{quote.model}</strong></span>
              {quote.tastePreset&&<span>Taste<strong>{findTastePreset(quote.tastePreset)?.name||quote.tastePreset}</strong></span>}
            </div>
            <p className="quote-help">Total test budget is capped at $5. Uncertain outcomes keep their reserve until reconciled. Quote expires in 5 minutes.</p>
            <button className="primary modal-submit" disabled={busy||quote.projectId!==id} onClick={approve}>{busy?<span className="glyph spin" aria-hidden="true">…</span>:<span className="glyph" aria-hidden="true">✓</span>}Approve and {quote.kind==='render'?'render':'create'}</button>
            <button className="text-button cancel-quote" disabled={busy} onClick={()=>{setQuote(null);lastSavedFocus.current?.focus();}}>Cancel</button>
          </section>
        </div>
      )}
    </div>
  );
}
