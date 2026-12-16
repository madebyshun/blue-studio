'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {MARKS,missing,type Mark} from '../../../../packages/agents/marks';
import {LAYOUTS,NIGHT,PAPER,SIZES,STYLES,WHITE,post,render,type Layout,type Post,type Size,type Style} from '../../../../packages/agents/posts';
import {drawable,useLetters} from './brand';
import {MARK_NAMES} from './KitEditor';
import {count} from './Count';
import JoinList from './JoinList';

const SIZE_NAMES:Record<Size,string>={landscape:'16:9',wide:'Wide',square:'Square',portrait:'4:5',story:'Story'};
const LAYOUT_NAMES:Record<Layout,string>={rays:'Light beams',glow:'Soft glow',contour:'Contour lines',neon:'Neon frame',giant:'Giant words',cursor:'Selection box',pair:'Two names',poster:'Poster with a burst',spot:'Small and lit',labels:'Label strips',blocks:'Color blocks',card:'White card',ledger:'Figure and ruled cells',quiet:'One quiet line',mark:'Your name, large',icon:'App icon',prompt:'Input box',window:'Product window',code:'Command line',tiles:'Cards in a grid',flow:'Steps with arrows',bars:'Bar chart',lockup:'Two names on one line',mesh:'Soft gradient',horizon:'Planet edge',dots:'Field of dots',stack:'Pile of slabs',halves:'Two halves'};
// The background each style brings. Signal stands on the brand color.
const ON:Partial<Record<Style,string>>={night:NIGHT,paper:PAPER,grid:WHITE};
const uri=(svg:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
function save(href:string,name:string){const a=document.createElement('a');a.href=href;a.download=name;a.click();}

export default function Editor({title,start,close,size:first='square'}:{title:string;start:Post;close:()=>void;size?:Size}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState<Post>(start);
  const [good,setGood]=useState<Post>(start);
  const [problem,setError]=useState('');
  const [size,setSize]=useState<Size>(first);
  const [note,setNote]=useState(''),[saved,setSaved]=useState(false);
  const kept=()=>{count('save');setSaved(true);};
  useEffect(()=>{dialog.current?.showModal();},[]);
  const letters=useLetters(good.brand),unknown=letters?missing(letters,good.brand.name):[];
  const error=problem||(unknown.length?`The logo can’t draw ${unknown.join(' ')}. Set Logo to None, or use Latin letters.`:'');
  const file=useMemo(()=>{const [p,l]=drawable(good,letters);return render(p,[size],undefined,l)[0];},[good,size,letters]);

  function change(next:Post){
    setDraft(next);setNote('');
    const points=next.points?.map(p=>p.trim()).filter(Boolean);
    const checked=post.safeParse({...next,detail:next.detail?.trim()||undefined,figure:next.figure?.trim()||undefined,points:points?.length?points:undefined});
    if(checked.success){setGood(checked.data);setError('');return;}
    const issue=checked.error.issues[0],field=issue.path.includes('points')?'List':issue.path[0]==='brand'?'Brand':String(issue.path[0]);
    setError(issue.code==='too_small'?`${field} can’t be empty.`:issue.code==='too_big'?`${field} is too long for this layout.`:`${field}: ${issue.message}`);
  }
  async function copy(){
    const text='Use the Blew create_post tool with this input, then show me the images:\n\n'+JSON.stringify(good,null,2);
    try{await navigator.clipboard.writeText(text);setNote('Copied');}catch{setNote('Copying was blocked by the browser');}
  }
  async function png(){
    try{
      const img=new Image();img.src=uri(file.svg);await img.decode();
      const canvas=document.createElement('canvas');canvas.width=file.width;canvas.height=file.height;
      canvas.getContext('2d')!.drawImage(img,0,0,file.width,file.height);
      save(canvas.toDataURL('image/png'),file.name.replace('.svg','.png'));kept();
    }catch{setNote('PNG export failed. Save the SVG instead.');}
  }
  const usesFigure=draft.kind!=='launch'&&draft.kind!=='hiring';
  return <dialog ref={dialog} className="gal-edit" aria-label={title} onClose={close} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div>
      <div className="gal-stage">
        <figure><img src={uri(file.svg)} width={file.width} height={file.height} style={{width:'auto',height:'auto'}} alt={`${good.brand.name}: ${good.headline}`}/></figure>
        <div className="gal-sizes" role="group" aria-label="Size">{SIZES.map(s=><button key={s} aria-pressed={size===s} onClick={()=>setSize(s)}>{SIZE_NAMES[s]}</button>)}</div>
      </div>
      <div className="gal-form">
        <div className="gal-fields">
          <header><h3>{title}</h3><button onClick={()=>dialog.current?.close()}>Close</button></header>
          <div className={draft.layout?'gal-pair three':'gal-pair'}>
            <label>Brand<input value={draft.brand.name} maxLength={28} onChange={e=>change({...draft,brand:{...draft.brand,name:e.target.value}})}/></label>
            <label>Color<input type="color" value={draft.brand.color} onChange={e=>change({...draft,brand:{...draft.brand,color:e.target.value}})}/></label>
            {draft.layout&&<label>Background<input type="color" value={draft.ground??ON[draft.brand.style]??draft.brand.color} onChange={e=>change({...draft,ground:e.target.value})}/></label>}
          </div>
          <label>Logo<select value={draft.brand.mark??''} onChange={e=>change({...draft,brand:{...draft.brand,mark:(e.target.value||undefined) as Mark|undefined}})}><option value="">None, name only</option>{MARKS.map(m=><option key={m} value={m}>{MARK_NAMES[m]}</option>)}</select></label>
          <label>Layout<select value={draft.layout??''} onChange={e=>change({...draft,layout:(e.target.value||undefined) as Layout|undefined})}>{LAYOUTS.map(l=><option key={l} value={l}>{LAYOUT_NAMES[l]}</option>)}<option value="">Pattern and text</option></select></label>
          <div className="gal-styles" role="group" aria-label="Style">{STYLES.map(s=><button key={s} aria-pressed={draft.brand.style===s} onClick={()=>change({...draft,ground:undefined,brand:{...draft.brand,style:s}})}>{s}</button>)}</div>
          {usesFigure&&<label>{draft.kind==='update'?'Version':'Number'}<input value={draft.figure??''} maxLength={10} onChange={e=>change({...draft,figure:e.target.value})}/></label>}
          <label>Headline<textarea rows={2} value={draft.headline} maxLength={70} onChange={e=>change({...draft,headline:e.target.value.replace(/\n/g,' ')})}/></label>
          <label>Detail<textarea rows={2} value={draft.detail??''} maxLength={110} onChange={e=>change({...draft,detail:e.target.value.replace(/\n/g,' ')})}/></label>
          {(draft.kind==='update'||draft.kind==='hiring'||(draft.points?.length??0)>0||['prompt','window','code','tiles','flow','bars','ledger'].includes(draft.layout??''))&&<label>{draft.layout==='bars'?'Bars, a name and a number per line':'List, one per line'}<textarea rows={4} value={(draft.points??[]).join('\n')} onChange={e=>change({...draft,points:e.target.value.split('\n').slice(0,4)})}/></label>}
          <p className="gal-hint">The words are placeholders. Use only facts and numbers you can stand behind.</p>
          <p className="gal-error" role="alert">{error}</p>
        </div>
        <div className="gal-actions">
          <button className="ag-btn" onClick={png} disabled={!!error}>Save PNG</button>
          <button className="ag-btn plain" onClick={copy} disabled={!!error} aria-live="polite">{note||'Copy for assistant'}</button>
          <button className="ag-btn plain" onClick={()=>{save(uri(file.svg),file.name);kept();}} disabled={!!error}>Save SVG</button>
          {saved&&<JoinList/>}
        </div>
      </div>
    </div>
  </dialog>;
}

