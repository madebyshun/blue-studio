'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {count} from './Count';
import JoinList from './JoinList';
import {BACKS,COVERS,FACES,LOCKUPS,MARKS,avatar,board,brandBoard,brandFiles,cover,identity,kit,loadFace,missing,type Back,type Cover,type Face,type FaceName,type Identity,type Lockup,type Mark} from '../../../../packages/agents/profile';
import {uri,useBrand} from './brand';

export const MARK_NAMES:Record<Mark,string>={crop:'Letter in a tile',slab:'Slanted badge',split:'Cut letter',slices:'Striped letter',dots:'Dotted letter',echo:'Outlined letter',petals:'Flower',quarters:'Four shapes',sunset:'Horizon',rings:'Open rings',pinwheel:'Pinwheel',burst:'Starburst',clover:'Clover with a spark',spark:'Spark',chain:'Two links',discs:'Stacked discs'};
export const FACE_NAMES:Record<FaceName,string>={grotesk:'Friendly sans',wide:'Wide',serif:'Soft serif',poster:'Tall poster',tech:'Technical',round:'Rounded'};
const LOCKUP_NAMES:Record<Lockup,string>={row:'Symbol beside name',stack:'Symbol above name',mark:'Symbol only',word:'Name only'};
const BACK_NAMES:Record<Back,string>={flat:'Your color',night:'Dark',paper:'Cream',glow:'Dark with a glow',dusk:'Soft gradient'};
const COVER_NAMES:Record<Cover,string>={banner:'Big words',weave:'Symbol pattern',arcs:'Arcs',pills:'Two labels',code:'Bars',dusk:'Soft gradient',lobes:'Light streaks',terrain:'Dotted hills'};
const SURFACES=['white','paper','night','color','glow'] as const;
export const handleOf=(name:string)=>name.normalize('NFD').replace(/[^A-Za-z0-9]/g,'').toLowerCase().slice(0,15)||'yourbrand';

/** An X profile as a visitor sees it: cover, round picture, name. */
export function XCard({cover:c,picture,name}:{cover?:string;picture?:string;name:string}){
  return <span className="xcard">
    {c?<img className="xcard-cover" src={c} width={1500} height={500} alt=""/>:<span className="xcard-cover"/>}
    {picture?<img className="xcard-pic" src={picture} width={800} height={800} alt=""/>:<span className="xcard-pic"/>}
    <b>{name}</b><i>@{handleOf(name)}</i>
  </span>;
}
async function png(svg:string,width:number,height:number){
  const img=new Image();img.src=uri(svg);await img.decode();
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  canvas.getContext('2d')!.drawImage(img,0,0,width,height);
  return new Promise<Blob>((done,fail)=>canvas.toBlob(b=>b?done(b):fail(new Error('No image')),'image/png'));
}
function save(blob:Blob,name:string){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10_000);}

type View='board'|'profile'|'logo';
export default function KitEditor({start,view:first,close}:{start:Identity;view:View;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState<Identity>(start),[good,setGood]=useState<Identity>(start),[face,setFace]=useState<Face>();
  const [view,setView]=useState<View>(first),[on,setOn]=useState<typeof SURFACES[number]>('white'),[note,setNote]=useState(''),[problem,setProblem]=useState('');
  const [brand,setBrand]=useBrand(),used=brand.mark===good.mark&&(brand.face??'grotesk')===good.face&&brand.name===good.name&&brand.color===good.color;
  useEffect(()=>{dialog.current?.showModal();},[]);
  useEffect(()=>{let live=true;loadFace(good.face).then(f=>{if(live)setFace(f);});return()=>{live=false;};},[good.face]);
  const bad=face?missing(face,good.name+(good.line??'')):[];
  const error=problem||(bad.length?`These letters can’t draw ${bad.join(' ')}. Use Latin letters.`:'');
  const art=useMemo(()=>face&&!bad.length?{cover:uri(cover(good,face).svg),picture:uri(avatar(good,face).svg),logo:uri(board(good,face,on).svg),board:uri(brandBoard(good,face).svg)}:undefined,[good,face,on,bad.length]);

  function change(next:Identity){
    setDraft(next);setNote('');
    const checked=identity.safeParse({...next,line:next.line?.trim()||undefined});
    if(checked.success){setGood(checked.data);setProblem('');return;}
    const issue=checked.error.issues[0],field=issue.path[0]==='line'?'Your line':'Name';
    setProblem(issue.code==='too_small'?`${field} can’t be empty.`:issue.code==='too_big'?`${field} is too long.`:`${field}: ${issue.message}`);
  }
  async function copy(){
    try{await navigator.clipboard.writeText('Use the Blew create_brand_kit tool with this input, then show me the previews:\n\n'+JSON.stringify(good,null,2));setNote('Copied');}catch{setNote('Copying was blocked by the browser');}
  }
  async function all(){
    if(!face)return;
    try{
      setNote('Packing');
      const {default:JSZip}=await import('jszip'),zip=new JSZip(),files=kit(good,face);
      for(const f of files){zip.file(f.name,f.svg);zip.file(f.name.replace('.svg','.png'),await png(f.svg,f.width,f.height));}
      // Rules for a coding agent: a design guide, tokens and a stylesheet in this brand.
      for(const f of brandFiles(good))zip.file('for-your-coding-agent/'+f.name,f.text);
      save(await zip.generateAsync({type:'blob'}),files.find(f=>f.part==='logo')!.name.replace('-logo-color.svg','-brand-kit.zip'));setNote('Saved');kept();
    }catch{setNote('Saving failed. Try one file.');}
  }
  const [saved,setSaved]=useState(false),kept=()=>{count('save');setSaved(true);};
  async function one(part:'avatar'|'cover'){
    if(!face)return;
    const f=kit(good,face).find(x=>x.part===part)!;
    try{save(await png(f.svg,f.width,f.height),f.name.replace('.svg','.png'));kept();}catch{setNote('Saving failed.');}
  }
  const pick=<K extends 'mark'|'face'|'lockup'|'back'|'cover'>(key:K,label:string,values:readonly Identity[K][],names:Record<string,string>)=>
    <label>{label}<select value={draft[key]} onChange={e=>change({...draft,[key]:e.target.value})}>{values.map(v=><option key={v} value={v}>{names[v]}</option>)}</select></label>;
  return <dialog ref={dialog} className="gal-edit" aria-label="Your logo and X profile" onClose={close} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div>
      <div className="gal-stage">
        <figure>{view==='profile'?<XCard cover={art?.cover} picture={art?.picture} name={good.name}/>:art&&(view==='board'?<img src={art.board} width={1600} height={1000} style={{width:'auto',height:'auto'}} alt={`${good.name} brand board`}/>:<img src={art.logo} width={1200} height={900} style={{width:'auto',height:'auto'}} alt={`${good.name} logo`}/>)}</figure>
        <div className="gal-sizes" role="group" aria-label="View">
          <button aria-pressed={view==='board'} onClick={()=>setView('board')}>Brand board</button><button aria-pressed={view==='profile'} onClick={()=>setView('profile')}>X profile</button><button aria-pressed={view==='logo'} onClick={()=>setView('logo')}>Logo</button>
          {view==='logo'&&SURFACES.map(s=><button key={s} className="gal-swatch" aria-pressed={on===s} onClick={()=>setOn(s)}>On {s==='color'?'your color':s==='night'?'dark':s==='paper'?'cream':s==='glow'?'a glow':s}</button>)}
        </div>
      </div>
      <div className="gal-form">
        <div className="gal-fields">
          <header><h3>Your logo and X profile</h3><button onClick={()=>dialog.current?.close()}>Close</button></header>
          <div className="gal-pair">
            <label>Name<input value={draft.name} maxLength={24} onChange={e=>change({...draft,name:e.target.value})}/></label>
            <label>Color<input type="color" value={draft.color} onChange={e=>change({...draft,color:e.target.value})}/></label>
          </div>
          <label>Your one line<input value={draft.line??''} maxLength={60} placeholder="What only you can say, in one sentence" onChange={e=>change({...draft,line:e.target.value})}/></label>
          {pick('mark','Symbol',MARKS,MARK_NAMES)}
          {pick('face','Letters',FACES,FACE_NAMES)}
          {pick('lockup','Logo arrangement',LOCKUPS,LOCKUP_NAMES)}
          {pick('back','Profile picture background',BACKS,BACK_NAMES)}
          {pick('cover','Cover',COVERS,COVER_NAMES)}
          <p className="gal-hint">The zip also holds a DESIGN.md, tokens and a stylesheet, so a coding agent can build your site in this brand.</p>
          <p className="gal-hint">A symbol here is a starting point. Check a logo against existing trademarks before you rely on it.</p>
          <p className="gal-error" role="alert">{error}</p>
          <button className="gal-link" onClick={copy} disabled={!!error}>{note==='Copied'?'Copied for your assistant':'Copy this for my assistant'}</button>
        </div>
        <div className="gal-actions">
          <button className="ag-btn" onClick={all} disabled={!!error||!face} aria-live="polite">{note&&note!=='Copied'?note:'Save everything (.zip)'}</button>
          <button className="ag-btn plain gal-wide" onClick={()=>setBrand({name:good.name,color:good.color,mark:good.mark,face:good.face})} disabled={!!error||used}>{used?'Your posts use this logo':'Use this logo in my posts'}</button>
          <button className="ag-btn plain" onClick={()=>one('avatar')} disabled={!!error||!face}>Picture PNG</button>
          <button className="ag-btn plain" onClick={()=>one('cover')} disabled={!!error||!face}>Cover PNG</button>
          {saved&&<JoinList/>}
        </div>
      </div>
    </div>
  </dialog>;
}
