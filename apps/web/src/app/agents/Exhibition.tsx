import {useState} from 'react';
import {collection,searchDirections,styleDNA,type Ref} from '../../../../../packages/agents/directions';

export default function Exhibition({apply}:{apply:(id:Ref)=>void}){
  const [item,select]=useState<typeof collection[number]>(collection[0]);
  const [query,search]=useState('');
  const [copied,set]=useState('');
  const matches=searchDirections(query);
  const number=collection.indexOf(item)+1;
  const call=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_art_directions',arguments:{query:item.id}}},null,2);
  async function copy(s:string){
    try{await navigator.clipboard.writeText(s);set(s);}
    catch{set('error');}
  }
  return <div className="exhibition">
    <div id="index">
      <div className="indexHead"><h2>Taste <i>library</i></h2>
      <input type="search" aria-label="Search art directions" placeholder="Search citrus, headphones, handbag…" value={query} onChange={e=>search(e.target.value)}/></div>
      <div className="contactSheet">{matches.map(v=><button key={v.id} onClick={()=>{select(v);set('');}} aria-pressed={item===v}><img src={v.image} alt={v.alt}/><span>{v.name}</span><small>{v.medium}</small></button>)}</div>
      {!matches.length&&<button onClick={()=>search('')}>No matches. Show all studies ↗</button>}
      <div className="recipe"><div><small>0{number} / {item.medium}</small><h2>{item.name}</h2>
      <p>{styleDNA(item.id).composition} · {styleDNA(item.id).materials} · {styleDNA(item.id).light}</p>
      <div className="swatches">{styleDNA(item.id).palette.map(c=><button key={c} title={c} aria-label={'Copy '+c} style={{background:c}} onClick={()=>copy(c)}/>)}</div></div>
      <div><p>{item.prompt}</p><button onClick={()=>{apply(item.id);location.hash='make';}}>Apply to pack ↑</button><button onClick={()=>copy(item.prompt)}>{copied===item.prompt?'Copied':'Copy prompt'}</button>
      <button onClick={()=>copy(call)}>{copied===call?'Copied':'Copy MCP call'}</button>
      <a download={item.id+'.webp'} href={item.image}>Save study ↓</a>
      <details open={copied==='error'}><summary>View request</summary><pre>{call}</pre></details></div></div>
    </div>
  </div>;
}
