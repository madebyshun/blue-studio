'use client';
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {post} from '../../components/account-api';
type File={id:string;type:string;label:string;created:string;link:string;png?:string};
type Pay={card:boolean;usdc?:string;rate:number;packs:{id:string;usd:number;credits:number}[];purchases:{provider:string;usd:number;credits:number;at:number}[]};
type Ask={intent:string;amount:string;address:string;network:string;credits:number;expires_at:string};
type Props={operator?:boolean;pay:Pay;email:string;waiting?:boolean;credits:number;trial:number;files:File[];connections:{id:string;name:string;last:number;scopes:string[]}[];keys:{id:string;preview:string;name:string;created:number}[]};
const day=(v:string|number)=>new Date(v).toLocaleDateString('en',{day:'numeric',month:'short',timeZone:'UTC'});
async function payCall<T=any>(action:string,body:object):Promise<T>{
  const r=await fetch('/api/pay/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);
  if(!r)throw new Error('No connection. Try again.');
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'Something went wrong. Nothing was charged.');
  return data;
}
/** Buy credits: pick a pack, then pay by card on Stripe or send an exact USDC amount on Base and have it checked. */
function Credits({pay,waiting}:{pay:Pay;waiting?:boolean}){
  const router=useRouter(),[pack,setPack]=useState(pay.packs[1]?.id??pay.packs[0]?.id),[busy,setBusy]=useState(''),[said,setSaid]=useState(''),[ask,setAsk]=useState<Ask>(),[tx,setTx]=useState('');
  const chosen=pay.packs.find(p=>p.id===pack);
  async function go(action:'card'|'usdc'|'usdc-check'){
    if(busy)return;
    setBusy(action);setSaid('');
    try{
      if(action==='card'){location.assign((await payCall<{url:string}>('card',{pack})).url);return;}
      if(action==='usdc'){setAsk(await payCall<Ask>('usdc',{pack}));setTx('');}
      else{
        const r=await payCall<{granted:boolean;credits:number}>('usdc-check',{intent:ask!.intent,tx});
        setSaid(r.granted?r.credits+' credits added.':'This payment was already counted.');setAsk(undefined);router.refresh();
      }
    }catch(e){setSaid((e as Error).message);}
    setBusy('');
  }
  if(!pay.card&&!pay.usdc)return <section id="credits"><h2>Add credits</h2><p>Buying credits is not open yet. {waiting?'Your first credits come when we let you in.':'For now, use the credits you have.'}</p></section>;
  return <section id="credits"><h2>Add credits</h2><p>1 USD buys {pay.rate} credits. Credits do not expire, and a request that fails gives its credits back.</p>
    <div className="acc-packs" role="radiogroup" aria-label="How many credits">{pay.packs.map(p=><button key={p.id} role="radio" aria-checked={pack===p.id} onClick={()=>{setPack(p.id);setAsk(undefined);setSaid('');}}><b>{p.credits.toLocaleString('en')}</b><span>credits for {p.usd} USD</span></button>)}</div>
    {ask?<div className="acc-usdc">
        <p>Send exactly <b>{ask.amount} USDC</b> on <b>{ask.network}</b> to this address before {new Date(ask.expires_at).toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit'})}. The amount has to match to the last digit, because that is how the payment is matched to you.</p>
        <pre>{ask.address}</pre>
        <label>Transaction hash<input value={tx} onChange={e=>setTx(e.target.value)} placeholder="0x…" spellCheck={false} autoComplete="off"/></label>
        <p className="acc-sure"><button className="ag-btn" onClick={()=>go('usdc-check')} disabled={!!busy||tx.trim().length<66}>{busy==='usdc-check'?'Checking…':'Check my payment'}</button><button className="ag-btn plain" onClick={()=>setAsk(undefined)} disabled={!!busy}>Cancel</button></p>
      </div>
      :<p className="acc-sure">
        {pay.card&&<button className="ag-btn" onClick={()=>go('card')} disabled={!!busy||!chosen}>{busy==='card'?'Opening Stripe…':'Pay '+(chosen?.usd??'')+' USD by card'}</button>}
        {pay.usdc&&<button className={pay.card?'ag-btn plain':'ag-btn'} onClick={()=>go('usdc')} disabled={!!busy||!chosen}>{busy==='usdc'?'One moment…':'Pay with USDC on '+pay.usdc}</button>}
      </p>}
    <p className="acc-said" role="status">{said}</p>
    {pay.purchases.length>0&&<ul className="acc-rows">{pay.purchases.map((p,i)=><li key={i}><b>{p.credits.toLocaleString('en')} credits</b><span>{p.usd} USD {p.provider==='stripe'?'by card':'in USDC'} on {day(p.at)}</span></li>)}</ul>}
  </section>;
}
export default function Account({operator,pay,email,waiting,credits,trial,files,connections,keys}:Props){
  const router=useRouter(),[error,setError]=useState(''),[fresh,setFresh]=useState(''),[name,setName]=useState(''),[sure,setSure]=useState(false);
  // doomed: the file whose Delete was pressed once. Deleting is for good, so it takes a second press.
  const [doomed,setDoomed]=useState<string>(),[all,setAll]=useState(false),FEW=8;
  async function act(action:string,body:object={}){
    setError('');
    try{const r=await post(action,body);if(r.key){setFresh(r.key);setName('');}if(action==='sign-out'||action==='delete-account')location.assign('/mcp');else router.refresh();}
    catch(e){setError((e as Error).message);}
  }
  return <div className="mc acc">
    <header><h1>{waiting&&!credits?'You’re on the list':`${credits} ${credits===1?'credit':'credits'} left`}</h1><p>Signed in as {email}. <button onClick={()=>act('sign-out')}>Sign out</button></p>
      {operator&&<p>You run this server. <Link href="/people">Let people in</Link> or see the <Link href="/stats">stats</Link>.</p>}
      {waiting?<p>Blew is opening in small groups, in the order people joined. We’ll email you once, when your credits for pictures and clips are ready. Until then <Link href="/inspiration">posts</Link>, logos and <Link href="/kit">brand kits</Link> are free to make and save.</p>
        :<p>{trial?`You started with ${trial}. `:''}One credit covers one US cent of Venice’s price for a picture or a clip. Posts and references are free.</p>}</header>
    <p className="gal-error" role="alert">{error}</p>
    <Credits pay={pay} waiting={waiting&&!credits}/>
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
