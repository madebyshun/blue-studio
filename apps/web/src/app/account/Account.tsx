'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {post} from '../../components/account-api';
import {payCall} from './pay-call';
import type {Ask} from './wallet';
import Usdc from './Usdc';
type File={id:string;type:string;label:string;created:string;link:string;png?:string};
type Pay={first?:string;card:boolean;usdc?:string;rate:number;packs:{id:string;usd:number;credits:number}[];purchases:{provider:string;usd:number;credits:number;at:number}[]};
type Props={back?:boolean;operator?:boolean;pay:Pay;email:string;waiting?:boolean;credits:number;trial:number;files:File[];connections:{id:string;name:string;last:number;scopes:string[]}[];keys:{id:string;preview:string;name:string;created:number}[]};
const day=(v:string|number)=>new Date(v).toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'});
/** Buy credits: pick a pack, then pay in USDC on Base from a wallet, or by card on Polar once that is switched on. */
function Credits({pay,waiting,back}:{pay:Pay;waiting?:boolean;back?:boolean}){
  const router=useRouter(),[pack,setPack]=useState(pay.first??pay.packs[1]?.id??pay.packs[0]?.id),[busy,setBusy]=useState(''),[said,setSaid]=useState(''),[ask,setAsk]=useState<Ask>();
  const chosen=pay.packs.find(p=>p.id===pack);
  // Back from Polar. The credits come from Polar's own signed message, which can arrive a little after the person does, so the page looks again for half a minute.
  // It never says the credits are here because of the address it was opened with: only a purchase made in the last ten minutes says that.
  const [looks,setLooks]=useState(0),[came]=useState(()=>Date.now());
  const bought=back?pay.purchases.find(p=>p.provider==='polar'&&p.at>came-10*60_000):undefined;
  useEffect(()=>{
    if(!back||bought||looks>=10)return;
    const t=setTimeout(()=>{setLooks(looks+1);router.refresh();},3000);
    return ()=>clearTimeout(t);
  },[back,bought,looks,router]);
  async function go(action:'card'|'usdc'){
    if(busy)return;
    setBusy(action);setSaid('');
    try{
      if(action==='card'){location.assign((await payCall<{url:string}>('card',{pack})).url);return;}
      setAsk(await payCall<Ask>('usdc',{pack}));
    }catch(e){setSaid((e as Error).message);}
    setBusy('');
  }
  if(!pay.card&&!pay.usdc)return <section id="credits"><h2>Add credits</h2><p>Buying credits is not open yet. {waiting?'Your first credits come when we let you in.':'For now, use the credits you have.'}</p></section>;
  return <section id="credits"><h2>Add credits</h2><p>1 USD buys {pay.rate} credits. Credits do not expire, and a request that fails gives its credits back. <Link href="/pricing">See what they make</Link></p>
    {back&&<p className="acc-back" role="status">{bought?<><b>{bought.credits.toLocaleString('en')} credits added.</b> Thank you. They are ready to use.</>:looks<10?<><b>Waiting for Polar to confirm the payment.</b> This takes a few seconds. You can stay on this page.</>:<><b>Polar has not confirmed a payment yet.</b> If you paid, your credits are added as soon as it does, also when this page is closed. Please don’t pay twice.</>}</p>}
    <div className="acc-packs" role="radiogroup" aria-label="How many credits">{pay.packs.map(p=><button key={p.id} role="radio" aria-checked={pack===p.id} onClick={()=>{setPack(p.id);setAsk(undefined);setSaid('');}}><b>{p.credits.toLocaleString('en')}</b><span>credits for {p.usd} USD</span></button>)}</div>
    {ask?<Usdc key={ask.intent} ask={ask} onCancel={()=>setAsk(undefined)} onPaid={n=>{setAsk(undefined);setSaid(n.toLocaleString('en')+' credits added. Thank you. They are ready to use.');router.refresh();}}/>
      :<p className="acc-sure">
        {pay.usdc&&<button className="ag-btn" onClick={()=>go('usdc')} disabled={!!busy||!chosen}>{busy==='usdc'?'One moment…':`Pay ${chosen?.usd??''} USDC on ${pay.usdc}`}</button>}
        {pay.card&&<button className={pay.usdc?'ag-btn plain':'ag-btn'} onClick={()=>go('card')} disabled={!!busy||!chosen}>{busy==='card'?'Opening Polar…':'Pay '+(chosen?.usd??'')+' USD by card'}</button>}
      </p>}
    {pay.usdc&&!ask&&<p className="acc-tax">You pay from your own wallet. You need the USDC, and a little ETH on {pay.usdc} for the network fee.</p>}
    {pay.card&&!ask&&<p className="acc-tax">{pay.usdc?'By card: ':''}Polar takes the card and is the name on your receipt. Where sales tax or VAT applies, it is added there before you pay.</p>}
    <p className="acc-said" role="status">{said}</p>
    {pay.purchases.length>0&&<ul className="acc-rows">{pay.purchases.map((p,i)=><li key={i}><b>{p.credits.toLocaleString('en')} credits</b><span>{Math.abs(p.usd)} USD {p.provider==='polar-refund'?'refunded':p.provider==='polar'?'by card':'in USDC'} on {day(p.at)}</span></li>)}</ul>}
  </section>;
}
export default function Account({back,operator,pay,email,waiting,credits,trial,files,connections,keys}:Props){
  const router=useRouter(),[error,setError]=useState(''),[fresh,setFresh]=useState(''),[name,setName]=useState(''),[sure,setSure]=useState(false);
  // doomed: the file whose Delete was pressed once. Deleting is for good, so it takes a second press.
  const [doomed,setDoomed]=useState<string>(),[all,setAll]=useState(false),FEW=8;
  async function act(action:string,body:object={}){
    setError('');
    try{const r=await post(action,body);if(r.key){setFresh(r.key);setName('');}if(action==='sign-out'||action==='delete-account')location.assign('/mcp');else router.refresh();}
    catch(e){setError((e as Error).message);}
  }
  return <div className="mc acc">
    <header><h1>{waiting&&!credits?'You’re on the list':`${credits.toLocaleString('en')} ${credits===1?'credit':'credits'} left`}</h1><p>Signed in as {email}. <button onClick={()=>act('sign-out')}>Sign out</button></p>
      {operator&&<p>You run this server. <Link href="/people">Let people in</Link> or see the <Link href="/stats">stats</Link>.</p>}
      {waiting&&!credits?<p>Blew is opening in small groups, in the order people joined. We’ll email you once, when your credits for pictures and clips are ready. Until then <Link href="/inspiration">posts</Link>, logos and <Link href="/kit">brand kits</Link> are free to make and save.</p>
        :<p>{trial?`You started with ${trial}. `:''}One credit covers one US cent of Venice’s price for a picture or a clip. Posts and references are free.</p>}</header>
    <p className="gal-error" role="alert">{error}</p>
    <Credits pay={pay} waiting={waiting&&!credits} back={back}/>
    <section><h2>Files</h2>
      {files.length?<><ul className="acc-files">{(all?files:files.slice(0,FEW)).map(f=><li key={f.id}>
        <a href={f.png??f.link} target="_blank" rel="noreferrer">{f.type==='video'?<video src={f.link} muted playsInline preload="metadata"/>:<img src={(f.png??f.link)+'&thumb'} alt="" loading="lazy"/>}</a>
        <p>{f.label}</p><p><a href={f.link+'&save'}>Save {f.type==='post'?'SVG':f.type==='video'?'MP4':'PNG'}</a>{f.png&&<a href={f.png+'&save'}>Save PNG</a>}{doomed===f.id?<><button className="acc-danger" onClick={()=>{setDoomed(undefined);act('delete-file',{id:f.id});}}>Delete for good</button><button onClick={()=>setDoomed(undefined)}>Keep</button></>:<button onClick={()=>setDoomed(f.id)} aria-label={'Delete '+f.label}>Delete</button>}</p>
      </li>)}</ul>{files.length>FEW&&<p className="acc-more"><button className="ag-btn plain" onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${files.length} files`}</button></p>}</>:<p>Nothing yet. <Link href="/mcp">Connect your assistant</Link> and ask it for a post.</p>}
    </section>
    <section><h2>Connected apps</h2>
      {connections.length?<ul className="acc-rows">{connections.map(c=><li key={c.id}><b>{c.name}</b><span>{c.scopes.includes('generate')?'Can spend credits':'Design only'}, last signed in {day(c.last)}</span><button onClick={()=>act('disconnect',{id:c.id})}>Disconnect</button></li>)}</ul>:<p>No app is connected.</p>}
    </section>
    <section><h2>Personal keys</h2><p>For scripts and clients that can’t sign in. A key can spend credits, so treat it like a password.</p>
      {keys.length>0&&<ul className="acc-rows">{keys.map(k=><li key={k.id}><b>{k.name}</b><span><code>{k.preview}</code> from {day(k.created)}</span><button onClick={()=>act('remove-key',{id:k.id})}>Remove</button></li>)}</ul>}
      {fresh?<div className="acc-key"><p>Copy this key now. It won’t be shown again.</p><pre>{fresh}</pre><button className="ag-btn" onClick={()=>setFresh('')}>I saved it</button></div>:
      <form className="acc-add" onSubmit={e=>{e.preventDefault();void act('add-key',{name});}}><label>Name<input value={name} maxLength={40} required placeholder="Build server" onChange={e=>setName(e.target.value)}/></label><button className="ag-btn plain">Create key</button></form>}
    </section>
    <section><h2>Delete account</h2><p>Removes your files, keys, connections and email from Blew. Venice may keep generated media under its own policy. We keep a hash of your email so the trial can’t be claimed twice.</p>
      {sure?<p className="acc-sure"><button className="ag-btn danger" onClick={()=>act('delete-account')}>Delete for good</button><button className="ag-btn plain" onClick={()=>setSure(false)}>Keep it</button></p>:<button className="ag-btn plain" onClick={()=>setSure(true)}>Delete my account</button>}
    </section>
  </div>;
}
