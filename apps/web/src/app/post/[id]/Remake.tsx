'use client';
import {useEffect,useMemo,useState} from 'react';
import {FRAMES,render,type Post} from '../../../../../../packages/agents/posts';
import {TOPIC_NAMES,postUrl,sizeOf,starter,type Media,type Reference,type Topic} from '../../../../../../packages/agents/references';
import Link from 'next/link';
import {FRAME_NAMES} from '../../../../../../packages/agents/frames';
import {BrandBar,drawable,uri,useBrand,useLetters,withLogo} from '../../../components/brand';
import Editor from '../../../components/Editor';

const MEDIA_NAMES:Record<Media,string>={video:'Video',image:'Image',link:'Link preview',text:'Text only'};
const ASK:Record<Topic,string>={launch:'a launch post','ui-ux':'a post about our interface',update:'a product update post',funding:'a funding announcement',milestone:'a milestone post',hiring:'a hiring post',brand:'a brand reveal post',event:'an event post',partnership:'a partnership post'};
// An example of the sentence to type, for the kind of post on the page. The company is made up.
const SAY:Record<Topic,string>={
  launch:'We are launching Calm Inbox today. It answers the easy email and leaves you the rest. Free for teams of five.',
  'ui-ux':'We redesigned search in Calm Inbox. One box now finds people, files and old threads.',
  update:'Calm Inbox now works offline. Write on the plane and it sends when you land.',
  funding:'We just raised $4M to build the calm inbox. Led by Northwind, with Parallel joining.',
  milestone:'10,000 teams now use Calm Inbox. We started with one, eighteen months ago.',
  hiring:'We are hiring two designers and an engineer in Lisbon. You would work on the calm inbox.',
  brand:'We have a new name and logo. Inboxly is now Calm, because that is how email should feel.',
  event:'Calm Day is on 12 March in Lisbon. One afternoon, six talks, 200 seats.',
  partnership:'Calm Inbox now works with Northwind. Your calendar shows up next to every email.'
};
const day=(d:string)=>new Date(d).toLocaleDateString('en',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
/** Two ways to remake a post: hand its link to an assistant, or start from the matching layout here. */
export default function Remake({r}:{r:Reference}){
  const [brand]=useBrand(),[edit,setEdit]=useState(false),[note,setNote]=useState('');
  const letters=useLetters(brand);
  // A draft written by Venice from the visitor's own news replaces the sample words.
  const [news,setNews]=useState(''),[draft,setDraft]=useState<{post:Post;by:{model:string;input_tokens:number;output_tokens:number}}>(),[busy,setBusy]=useState(false),[said,setSaid]=useState('');
  const mine=useMemo(()=>{
    const base=starter(r,brand.name.trim()||'Your brand',brand.color);
    return withLogo(draft?{...draft.post,ground:base.ground,align:base.align,brand:{...draft.post.brand,name:base.brand.name,color:base.brand.color}}:base,brand);
  },[r,brand,draft]);
  async function write(){
    if(busy)return;
    if(!brand.name.trim()){setSaid('Type your brand name above first.');return;}
    if(news.trim().length<12){setSaid('Say what happened in a sentence or two.');return;}
    setBusy(true);setSaid('Venice is writing…');
    try{
      const res=await fetch('/api/v1/draft',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({news:news.trim(),brand:{name:brand.name.trim(),...(brand.color?{color:brand.color}:{})},reference_id:r.id})});
      const body=await res.json();
      if(!res.ok)setSaid(body.error||'Venice did not answer. Try again in a minute.');
      else{setDraft({post:body.post,by:body.written_by});setSaid('');}
    }catch{setSaid('Venice did not answer. Try again in a minute.');}
    setBusy(false);
  }
  // Shown in the shape of the post itself, so the two can be compared at a glance.
  const size=sizeOf(r.shot),preview=useMemo(()=>{const [post,l]=drawable(mine,letters);return uri(render(post,[size],undefined,l)[0].svg);},[mine,letters,size]);
  // The site's own address is only known in the browser, so the prompt is built after the page loads.
  const [here,setHere]=useState('');
  useEffect(()=>setHere(location.origin),[]);
  const text=`Make ${ASK[r.topic]} like this one for us with Blew:\n“${r.name}: ${r.notice}”\n${here}/post/${r.id}\nAsk me for our name, our color and the facts to print. Borrow the structure only, never its words, artwork or logo. If Blew isn’t connected, send me to ${here}/mcp.`;
  async function copy(){
    try{await navigator.clipboard.writeText(text);setNote('Copied');}catch{setNote('Copying was blocked');}
  }
  return <>
    <dl>
      <div><dt>Remake</dt><dd><button onClick={copy} aria-live="polite">{note||'Copy prompt'}</button></dd></div>
      {here&&<div><dt>Open in</dt><dd className="wall-looks"><a href={'https://claude.ai/new?q='+encodeURIComponent(text)} target="_blank" rel="noreferrer">Claude</a><a href={'https://chatgpt.com/?q='+encodeURIComponent(text)} target="_blank" rel="noreferrer">ChatGPT</a></dd></div>}
      <div><dt>Topic</dt><dd>{TOPIC_NAMES[r.topic]}</dd></div><div><dt>Posted</dt><dd>{day(r.date)}</dd></div>
      <div><dt>Type</dt><dd>{MEDIA_NAMES[r.media]}</dd></div><div><dt>Look</dt><dd className="wall-looks">{r.frame&&<Link href={'/inspiration?look='+r.frame} prefetch={false}>{FRAME_NAMES[r.frame]}</Link>}</dd></div>
    </dl>
    <div className="wall-do" id="yours">
      <h2>Make it yours</h2>
      <BrandBar/>
      <div className="wall-write">
        <label htmlFor="news">Your news, in your own words</label>
        <textarea id="news" rows={3} maxLength={600} placeholder={SAY[r.topic]} value={news} onChange={e=>setNews(e.target.value)}/>
        <button className="ag-btn" onClick={write} disabled={busy}>{busy?'Writing…':draft?'Write it again':'Write it with Venice'}</button>
        <p aria-live="polite">{said||(draft?`Written by ${draft.by.model} on Venice, ${(draft.by.input_tokens+draft.by.output_tokens).toLocaleString('en')} tokens. Check every word before you post it.`:'A Venice text model writes the headline from your sentence. It may only use facts and numbers you typed. Your sentence and brand name are sent to Venice.')}</p>
      </div>
      <button className="wall-mine" onClick={()=>setEdit(true)}><img src={preview} width={FRAMES[size][0]} height={FRAMES[size][1]} alt=""/><span>Edit the words and save</span></button>
      <p className="wall-note">Same layout, drawn new with your words. The artwork in the original stays with {r.name}.</p>
      <Link className="ag-btn line" href={'/create?shape=wide&prompt='+encodeURIComponent(`A picture for ${ASK[r.topic]}. Mood: ${r.look.join(', ')}. One clear subject, wide composition with empty space for a headline${brand.color?`, with accents in ${brand.color}`:''}.`)} prefetch={false}>Make a picture for this post</Link>
      <Link className="ag-btn line" href="/kit">{brand.mark?'Change your logo or X cover':'Make a matching logo and X cover'}</Link>
      <a className="ag-btn line" href={postUrl(r)} target="_blank" rel="noreferrer">See the original on X</a>
    </div>
    {edit&&<Editor title="Make it yours" start={mine} size={size} close={()=>setEdit(false)}/>}
  </>;
}
