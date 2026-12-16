'use client';
import {useEffect,useRef,useState} from 'react';
import {payCall} from './pay-call';
import {findWallets,payFrom,type Ask,type Wallet} from './wallet';

function Copy({text,label}:{text:string;label:string}){
  const [done,setDone]=useState(false);
  return <button type="button" onClick={()=>navigator.clipboard.writeText(text).then(()=>{setDone(true);setTimeout(()=>setDone(false),1600);},()=>{})} aria-label={'Copy the '+label}>{done?'Copied':'Copy'}</button>;
}
/**
 * One USDC payment: send it from a wallet in this browser, or from anywhere by hand. Either way the page looks for the
 * transfer on Base by itself and says so when the credits are in.
 */
export default function Usdc({ask,onPaid,onCancel}:{ask:Ask;onPaid:(credits:number)=>void;onCancel:()=>void}){
  const [wallets,setWallets]=useState<Wallet[]>([]),[busy,setBusy]=useState(''),[sent,setSent]=useState(false),[seen,setSeen]=useState(false),[over,setOver]=useState(false),[said,setSaid]=useState(''),[tx,setTx]=useState('');
  const paid=useRef(onPaid);paid.current=onPaid;
  useEffect(()=>findWallets(setWallets),[]);
  useEffect(()=>{
    let live=true,t:ReturnType<typeof setTimeout>;
    // Two minutes of grace: a transfer sent in the last seconds still counts.
    const until=new Date(ask.expires_at).getTime()+120_000;
    async function look(){
      let next=5000;
      if(document.visibilityState==='visible'){
        const r=await payCall<{granted:boolean;already:boolean;seen:boolean}>('usdc-look',{intent:ask.intent}).catch(()=>null);
        if(!live)return;
        if(r?.granted||r?.already){paid.current(ask.credits);return;}
        if(r?.seen){setSeen(true);next=2500;}
      }
      if(Date.now()>until){setOver(true);return;}
      t=setTimeout(look,next);
    }
    t=setTimeout(look,4000);
    return ()=>{live=false;clearTimeout(t);};
  },[ask]);
  async function send(w:Wallet){
    if(busy)return;
    setBusy(w.id);setSaid('');
    try{await payFrom(w.provider,ask);setSent(true);}catch(e){setSaid((e as Error).message);}
    setBusy('');
  }
  async function check(){
    if(busy)return;
    setBusy('check');setSaid('');
    try{await payCall('usdc-check',{intent:ask.intent,tx});paid.current(ask.credits);}catch(e){setSaid((e as Error).message);}
    setBusy('');
  }
  const by=new Date(ask.expires_at).toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit'});
  return <div className="acc-usdc">
    <p>Send exactly <b>{ask.amount} USDC</b> on <b>{ask.network}</b> before {by}. The last digits are how the payment is matched to you, so please keep them.</p>
    {!sent&&!over&&(wallets.length>0
      ?<p className="acc-sure">{wallets.map(w=><button key={w.id} className="ag-btn acc-wallet" onClick={()=>send(w)} disabled={!!busy}>{w.icon&&<img src={w.icon} width={20} height={20} alt=""/>}{busy===w.id?'Open your wallet…':'Pay with '+w.name}</button>)}<span>or send it by hand:</span></p>
      :<p className="acc-tax">No wallet found in this browser. On a phone, open this page in your wallet app’s own browser and a pay button appears. Or send it by hand:</p>)}
    <dl className="acc-send">
      <div><dt>Amount</dt><dd><code>{ask.amount}</code><Copy text={ask.amount} label="amount"/></dd></div>
      <div><dt>To</dt><dd><code>{ask.address}</code><Copy text={ask.address} label="address"/></dd></div>
      <div><dt>Network</dt><dd>{ask.network} only. USDC sent on another network does not arrive here.</dd></div>
    </dl>
    <p className="acc-look" role="status">{over?<><b>This request has ended.</b> If you already sent the money, paste the transaction hash below.</>
      :seen?<><b>Your payment is on Base.</b> The credits follow in a few seconds.</>
      :sent?<><b>Sent.</b> Waiting for Base to confirm it. This takes about ten seconds.</>
      :<>Looking for your payment. The credits are added by themselves, also if you close this page after sending.</>}</p>
    <details open={over||undefined}><summary>Sent it, and nothing happens?</summary>
      <p>If your wallet says the payment failed, nothing was taken: start again. If it went through, paste its transaction hash.</p>
      <label>Transaction hash<input value={tx} onChange={e=>setTx(e.target.value)} placeholder="0x…" spellCheck={false} autoComplete="off"/></label>
      <button className="ag-btn plain" onClick={check} disabled={!!busy||tx.trim().length<66}>{busy==='check'?'Checking…':'Check it'}</button>
    </details>
    <p className="acc-said" role="status">{said}</p>
    {!seen&&<button type="button" className="door-link" onClick={onCancel} disabled={!!busy}>Start again</button>}
  </div>;
}
