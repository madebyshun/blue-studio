'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {MARKS,symbol} from '../../../../../packages/agents/marks';
import {render} from '../../../../../packages/agents/posts';
import {FACES,avatar,board,cover,identity,loadFace,missing,type Back,type Cover,type Face,type FaceName,type Identity,type Lockup,type Mark} from '../../../../../packages/agents/profile';
import {BRANDS,PICTURED,REFERENCES,TOPIC_NAMES,starter} from '../../../../../packages/agents/references';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import {BrandBar,MIXED,drawable,linkedBrand,savedBrand,uri,useBrand,withLogo} from '../../components/brand';
import KitEditor,{FACE_NAMES,MARK_NAMES,XCard} from '../../components/KitEditor';
import PostTile from '../../components/PostTile';
import {HalftoneSky,PrintLandscape} from '../../components/Sky';

// What a brand needs once: a logo, a profile picture and a cover. Posts are made from the real posts on the home page.
const LOGOS:[Mark,FaceName,Lockup,'white'|'paper'|'night'|'color'|'glow'][]=[
  ['burst','grotesk','row','white'],['clover','round','row','glow'],['echo','tech','row','night'],['discs','wide','row','color'],
  ['sunset','grotesk','stack','paper'],['spark','wide','row','glow'],['quarters','serif','row','night'],['chain','grotesk','row','white'],
  ['petals','serif','row','paper'],['rings','grotesk','row','glow'],['pinwheel','round','stack','white'],['split','wide','row','color']
];
const LINE='Say what you do in one line';
const PROFILES:[Cover,Mark,FaceName,Back,string?][]=[
  ['pills','clover','grotesk','flat',LINE],['arcs','petals','round','paper'],['lobes','spark','grotesk','glow',LINE],['code','discs','poster','night'],
  ['weave','sunset','serif','flat'],['terrain','burst','tech','night',LINE],['dusk','pinwheel','wide','dusk'],['banner','chain','grotesk','paper',LINE]
];
// Six real posts to try the brand on: three whose structure suits a first announcement, then one each for hiring, a milestone and a partnership.
const FIRST=['2105380890310492415','2112574570553393254','2066939366568804508'].map(id=>REFERENCES.find(r=>r.id===id)!);
// No layout twice, and light ones where there are any: FIRST is all dark.
const NEXT=(['hiring','milestone','partnership'] as const).reduce((out,t)=>{
  const fresh=PICTURED.filter(r=>r.topic===t&&!out.some(o=>o.start.layout===r.start.layout));
  return [...out,...[fresh.find(r=>r.start.style!=='night')??fresh[0]].filter(Boolean)];
},[...FIRST]);
const hide=(e:{currentTarget:HTMLElement})=>{e.currentTarget.style.display='none';};
const ASK=[
  'Make us a logo, a profile picture and an X cover. We’re Kite, and our color is green.',
  'Find three funding posts with a huge number, then make ours. Our color is navy.',
  'Put our bottle on wet stone in morning light. Keep the label as it is.',
  'We’re hiring a brand engineer. Make a post that doesn’t look like a job ad.'
];
function useFaces(){
  const [faces,set]=useState<Partial<Record<FaceName,Face>>>({});
  useEffect(()=>{let live=true;for(const name of FACES)loadFace(name).then(f=>{if(live)set(s=>({...s,[name]:f}));});return()=>{live=false;};},[]);
  return faces;
}
export default function Kit({early,trial}:{early:boolean;trial:number}){
  const [brand,setBrand]=useBrand(),faces=useFaces(),[edit,setEdit]=useState<{start:Identity;view:'board'|'profile'|'logo'}>(),[like,setLike]=useState<string>();
  // The wall links here with ?from=, so a brand you were looking at is already picked.
  useEffect(()=>{const from=new URLSearchParams(location.search).get('from');if(from&&BRANDS.some(b=>b.name===from))setLike(from);},[]);
  // A link can bring a name and a color. They fill an empty brand; next to a saved one they are only offered.
  const [offer,setOffer]=useState<{name?:string;color?:string}>();
  useEffect(()=>{
    const u=new URL(location.href),got=linkedBrand(u.search),mine=savedBrand();
    if(!u.searchParams.has('name')&&!u.searchParams.has('color'))return;
    if(got.name||got.color){if(mine.name.trim()||mine.color||mine.mark)setOffer(got);else setBrand({...mine,...got});}
    // Taken off the address bar, so a reload does not bring them back over what was changed since.
    u.searchParams.delete('name');u.searchParams.delete('color');history.replaceState(history.state,'',u.pathname+u.search+u.hash);
  },[]);
  const offered=offer&&(offer.name&&offer.name!==brand.name.trim()||offer.color&&offer.color!==brand.color?.toLowerCase())?offer:undefined;
  const liked=BRANDS.find(b=>b.name===like),tryOn=liked?liked.posts.slice(0,6):NEXT;
  // A first identity from the Venice text model: it writes the one line and picks the symbol, letters and cover.
  const [about,setAbout]=useState(''),[busy,setBusy]=useState(false),[said,setSaid]=useState('');
  async function ask(){
    if(busy)return;
    if(!brand.name.trim()){setSaid('Type your name above first.');return;}
    if(about.trim().length<12){setSaid('Say what you do and for whom, in a sentence or two.');return;}
    setBusy(true);setSaid('Venice is choosing…');
    try{
      const res=await fetch('/api/v1/draft/brand',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:brand.name.trim(),about:about.trim(),...(brand.color?{color:brand.color}:{})})});
      const body=await res.json();
      if(!res.ok)setSaid(body.error||'Venice did not answer. Try again in a minute.');
      else{
        const i=identity.parse(body.identity);
        if(!brand.color)setBrand({...brand,color:i.color});
        setSaid(`${body.why?body.why+' ':''}Chosen by ${body.written_by.model} on Venice, ${(body.written_by.input_tokens+body.written_by.output_tokens).toLocaleString('en')} tokens. Check that the line is true.`);
        setEdit({start:i,view:'board'});
      }
    }catch{setSaid('Venice did not answer. Try again in a minute.');}
    setBusy(false);
  }
  const name=brand.name.trim()||'Your brand',color=(i:number)=>brand.color??MIXED[i%MIXED.length];
  const logos=useMemo(()=>LOGOS.map(([mark,face,lockup,on],i)=>{
    const start=identity.parse({name,color:color(i),mark,face,lockup}),f=faces[face];
    return {start,on,src:f&&uri(board(start,f,on).svg)};
  }),[name,brand.color,faces]);
  const profiles=useMemo(()=>PROFILES.map(([cv,mark,face,back,line],i)=>{
    const start=identity.parse({name,color:color(i+3),mark,face,back,cover:cv,line}),f=faces[face];
    return {start,cover:f&&uri(cover(start,f).svg),picture:f&&uri(avatar(start,f).svg)};
  }),[name,brand.color,faces]);
  const next=useMemo(()=>tryOn.map(r=>{const [post,l]=drawable(withLogo(starter(r,name,brand.color),brand),faces[brand.face??'grotesk']);return {r,src:uri(render(post,['wide'],undefined,l)[0].svg)};}),[name,brand,faces,like]);
  // Every symbol alone, in one flat color: the test a mark has to pass before anything is added to it.
  const plain=useMemo(()=>{const f=faces.grotesk;return f?MARKS.map(mark=>({mark,src:uri(`<svg xmlns="http://www.w3.org/2000/svg" width="380" height="380" viewBox="-45 -45 190 190"><rect x="-45" y="-45" width="190" height="190" fill="#f1ede4"/>${symbol({name,mark},f,'#111216','s')}</svg>`)})):[];},[name,faces.grotesk]);
  const unknown=faces.grotesk?missing(faces.grotesk,name):[];
  return <main className="ag home">
    <div className="gal-hero">
      <HalftoneSky/>
      <AgentNav here="kit"/>
      <div className="gal-title">
        <h1>Your logo and X&nbsp;profile</h1>
        <p>Type your name once. A logo, a brand board, a profile picture and an X cover redraw as you type. Whatever you set here goes onto every real post you remake.</p>
        <BrandBar/>
        {offered&&<p className="maker-links" role="status"><span>Your link brought {offered.name&&<b>{offered.name}</b>}{offered.name&&offered.color&&' and '}{offered.color&&<>the color <i className="link-color" style={{background:offered.color}}/> {offered.color}</>}. Your saved brand is unchanged.</span><button onClick={()=>{setBrand({...brand,...offered});setOffer(undefined);}}>Use {offered.name&&offered.color?'them':'it'}</button><button onClick={()=>setOffer(undefined)}>Keep mine</button></p>}
        <div className="kit-ask">
          <label htmlFor="about">Or tell Venice what you do</label>
          <textarea id="about" rows={2} maxLength={500} placeholder="We deliver fresh pasta kits to home cooks in Lisbon, every Friday." value={about} onChange={e=>setAbout(e.target.value)}/>
          <button className="ag-btn" onClick={ask} disabled={busy}>{busy?'Choosing…':'Draft my brand with Venice'}</button>
          <p aria-live="polite">{said||'A Venice text model writes your one line and picks a symbol, letters and cover to start from. Your name and this sentence are sent to Venice.'}</p>
        </div>
        {(brand.color||brand.mark)&&<p className="maker-links">{brand.mark&&<span>Your posts carry the {MARK_NAMES[brand.mark].toLowerCase()} logo.</span>}{brand.mark&&<button onClick={()=>setBrand({name:brand.name,color:brand.color})}>Remove it</button>}{brand.color&&<button onClick={()=>setBrand({...brand,color:undefined})}>Use mixed colors</button>}</p>}
      </div>
    </div>
    <section className="make-sec" id="real"><h2>Start from a brand you&nbsp;like</h2>
      <p>These are the profile pictures of the {BRANDS.length} brands on the wall. Most are one mark on one flat color. Pick one to borrow a color from its posts and try your brand on them.</p>
      <div className="real-faces">{BRANDS.filter(b=>b.avatar).map(b=><button key={b.name} aria-pressed={like===b.name} onClick={()=>setLike(like===b.name?undefined:b.name)}><img src={b.avatar} width={56} height={56} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide}/><span>{b.name}</span></button>)}</div>
      {liked&&<div className="real-card" aria-live="polite">
        <header>{liked.avatar&&<img src={liked.avatar} width={48} height={48} alt="" referrerPolicy="no-referrer"/>}<p><b>{liked.name}</b><span>{liked.posts.length} {liked.posts.length===1?'post':'posts'} on the wall</span></p><Link href={'/inspiration?brand='+encodeURIComponent(liked.name)}>See {liked.posts.length===1?'it':'them'} on the wall</Link></header>
        <div className="real-colors"><span>Colors its posts start from. Pick one for your brand:</span>{liked.colors.slice(0,6).map(c=><button key={c} style={{background:c}} aria-label={`Use ${c} as your color`} aria-pressed={brand.color===c} onClick={()=>setBrand({...brand,color:c})}/>)}</div>
        <div className="real-posts">{liked.posts.slice(0,4).map(r=><PostTile key={r.id} r={r}/>)}</div>
      </div>}
    </section>
    <section className="make-sec" id="symbols"><h2>Symbols</h2>
      <p>Sixteen marks, shown plain. A good one still reads in one flat color at the size of a tab icon. Pick one to build a logo around it.</p>
      <div className="marks">{plain.map(({mark,src},i)=><button key={mark} onClick={()=>setEdit({start:identity.parse({name,color:color(i),mark}),view:'logo'})} aria-label={`Build a logo with the ${MARK_NAMES[mark].toLowerCase()} symbol`}><img src={src} width={380} height={380} alt=""/><span>{MARK_NAMES[mark]}</span></button>)}</div>
    </section>
    <section className="make-sec" id="logos"><h2>Logos</h2>
      <p>The same symbols with your name, in six letter styles. Open one to add your line and see the whole brand on one board. Every letter is a shape, so the file looks the same wherever it opens.{unknown.length>0&&` Logos need Latin letters, so ${unknown.join(' ')} can’t be drawn.`}</p>
      <div className="logos">{logos.map(({start,on,src},i)=><button key={i} data-on={on} onClick={()=>setEdit({start,view:'board'})} aria-label={`Edit this logo: ${start.lockup==='word'?'name only':MARK_NAMES[start.mark]}, ${FACE_NAMES[start.face]} letters`}>{src&&<img src={src} width={1200} height={900} alt=""/>}</button>)}</div>
    </section>
    <section className="make-sec" id="profile"><h2>Profile picture and X&nbsp;cover</h2>
      <p>A cover at 1500 by 500 with a matching picture, shown the way a visitor sees your profile.</p>
      <div className="profiles">{profiles.map(({start,cover:c,picture},i)=><button key={i} onClick={()=>setEdit({start,view:'profile'})} aria-label={`Edit this X profile: ${start.cover} cover`}><XCard cover={c} picture={picture} name={name}/></button>)}</div>
    </section>
    <section className="make-sec" id="posts"><h2>{liked?<>Your brand on {liked.name}’s&nbsp;posts</>:<>Your brand on real&nbsp;posts</>}</h2>
      <p>{liked?`Each picture is one of ${liked.name}’s posts, redrawn`:'Each picture is a real post from the wall, redrawn'} in the same structure with your name and color. The small picture is the original. Choose “Use this logo in my posts” on a logo above, and every post carries it.</p>
      <div className="made">{next.map(({r,src})=><Link key={r.id} href={'/post/'+r.id}><img src={src} width={1200} height={630} alt=""/><span className="made-cap">{r.shot&&<img src={r.shot.src} width={r.shot.w} height={r.shot.h} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide}/>}{TOPIC_NAMES[r.topic]}: structure from {r.name}</span></Link>)}</div>
      <p className="kit-next"><Link className="ag-btn" href={'/create?shape=wide&prompt='+encodeURIComponent(`A wide hero banner for ${name}: a calm open landscape with one small striking object in the middle distance, clear sky, soft natural light, color accents in ${brand.color??'#0d47ff'}, large empty area for a headline`)} prefetch={false}>Make a hero picture in your color</Link><Link className="ag-btn plain" href="/inspiration">See all {PICTURED.length} real posts</Link></p>
    </section>
    <div className="mc"><section className="mc-sec"><h2>Or just ask your&nbsp;assistant</h2>
      <p className="home-lead">Connect Claude, ChatGPT, Codex or Cursor. It makes the same things, searches the real posts, and can make pictures and short clips too. Those show a price first.</p>
      <ul className="mc-ask">{ASK.map(a=><li key={a}>{a}</li>)}</ul>
    </section></div>
    <section className="home-end"><PrintLandscape/>{early?<><h2>Pictures to match your kit</h2><p>Everything on this page is free today. Pictures and clips are opening in small groups.</p><Link className="ag-btn" href="/create">Get early access</Link></>:<><h2>{trial?`Start with ${trial} free credits`:'Make pictures to match'}</h2><p>Sign in with your email. No password, no card.</p><Link className="ag-btn" href="/mcp">Connect your assistant</Link></>}</section>
    <AgentFoot note="Everything on this page is drawn by Blew. The teams named did not make or endorse it."/>
    {edit&&<KitEditor key={JSON.stringify(edit)} {...edit} close={()=>setEdit(undefined)}/>}
  </main>;
}
