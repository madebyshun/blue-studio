'use client';
import {useState} from 'react';
import Link from 'next/link';

/** One thing Blew can run, with what it is quoted at. about: quoted run by run, so the number is a past quote. */
export type Run={id:string;what:string;many:string;model:string;credits:number;about:boolean};
type Pack={id:string;usd:number;credits:number};
const n=(v:number)=>v.toLocaleString('en');
/** What a run costs in money at the price of a credit: cents below a dollar, dollars above. Rounded up, so it never reads as less. */
export const money=(credits:number,rate:number)=>{const cents=Math.ceil(Math.round(credits*1000/rate))/10;return cents<100?`${cents}¢`:`$${(Math.ceil(cents)/100).toFixed(2)}`;};

/** Pick a pack and see what it makes: the list on the right counts again for every pack. */
export default function Packs({packs,runs,rate,selling,ways,early}:{packs:Pack[];runs:Run[];rate:number;selling:boolean;ways:string;early:boolean}){
  const [id,setId]=useState(packs[1]?.id??packs[0].id),pack=packs.find(p=>p.id===id)!;
  return <section className="pr-panel" aria-label="Credit packs">
    <div className="pr-buy">
      <fieldset className="pr-packs"><legend>Choose a pack</legend>{packs.map(p=><label key={p.id}><input type="radio" name="pack" value={p.id} checked={p.id===id} onChange={()=>setId(p.id)}/><span>${p.usd}</span></label>)}</fieldset>
      <p className="pr-sum"><b>{n(pack.credits)}</b> credits</p>
      <p className="pr-rate">${pack.usd}, paid once. The rate is the same for every pack: {rate} credits for 1 USD.</p>
      {selling?<><Link className="ag-btn" href={`/sign-in?next=${encodeURIComponent(`/account?pack=${pack.id}#credits`)}`} prefetch={false}>Buy credits</Link><p className="pr-note">Pay {ways}. You sign in with your email first.</p></>
        :early?<><Link className="ag-btn" href="/create#join">Join the list</Link><p className="pr-note">Buying is not open yet. It starts with USDC on Base. Create is opening in small groups, in the order people join.</p></>
        :<><Link className="ag-btn" href="/create">Open Create</Link><p className="pr-note">Buying is not open yet. It starts with USDC on Base.</p></>}
    </div>
    {runs.length?<div className="pr-makes"><table>
      <caption>What {n(pack.credits)} credits make, if you spend them all on one thing</caption>
      <thead><tr><th scope="col">Run</th><th scope="col">Price of one</th><th scope="col">You can make</th></tr></thead>
      <tbody>{runs.map(r=><tr key={r.id}><th scope="row">{r.what}<small>{r.model}</small></th><td>{r.about&&'about '}{r.credits} {r.credits===1?'credit':'credits'}<small>{money(r.credits,rate)}</small></td><td><b>{n(Math.floor(pack.credits/r.credits))}</b> <span>{r.many}</span></td></tr>)}</tbody>
    </table>{runs.some(r=>r.about)&&<p>Venice quotes each clip on its own. The price here is what our last one cost.</p>}</div>
    :<div className="pr-makes"><p>Venice’s price list is not answering right now. Every run still shows its price before it starts.</p></div>}
  </section>;
}
