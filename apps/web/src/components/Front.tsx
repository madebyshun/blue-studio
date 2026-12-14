'use client';
import {useState} from 'react';
import Link from 'next/link';
import {findReferences} from '../../../../packages/agents/references';
import {useRemade} from './Landing';

// The example conversation. Its posts are from the wall and its pictures were made on this server; only the words are written here.
const FUNDING=findReferences({topic:'funding'}).filter(r=>r.shot&&r.media!=='video').slice(0,3);
const TABS=['Find inspiration','Remake a post','Make a picture','Change one thing'];

/** An example conversation with an assistant that has Blew connected, one tab for each kind of request. */
export function Demo(){
  const [tab,setTab]=useState(0),[gone,setGone]=useState<string[]>([]),{brand,shown}=useRemade(gone),mine=brand.name.trim();
  return <>
    <div className="fr-demo">
      <div className="fr-tabs" role="tablist" aria-label="Examples">{TABS.map((t,i)=><button key={t} role="tab" id={'fr-tab-'+i} aria-selected={tab===i} aria-controls="fr-panel" onClick={()=>setTab(i)}>{t}</button>)}</div>
      <div className="fr-win" role="tabpanel" id="fr-panel" aria-labelledby={'fr-tab-'+tab}>
        <p className="fr-bar"><span aria-hidden="true"><i/><i/><i/></span>An example conversation. The posts and pictures in it are real.</p>
        {tab===0&&<>
          <p className="fr-you"><b>You</b><span>Show me three funding announcements and tell me what makes each one work.</span></p>
          <div className="fr-ai"><b>Your assistant</b><code>Used Blew · find_references</code><p>Here are three from the wall, with what to borrow from each.</p></div>
          <div className="fr-out three">{FUNDING.filter(r=>!gone.includes(r.id)).map(r=><Link key={r.id} href={'/post/'+r.id} prefetch={false}><img src={r.shot!.src} width={r.shot!.w} height={r.shot!.h} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setGone(g=>[...g,r.id])}/><b>{r.name}</b><span>{r.borrow}</span></Link>)}</div>
        </>}
        {tab===1&&<>
          <p className="fr-you"><b>You</b><span>Make the first one ours: {mine||'Oddly'}, “$12M Series A to build the calm inbox”.</span></p>
          <div className="fr-ai"><b>Your assistant</b><code>Used Blew · create_post</code><p>Same structure, your name and color. It is free and comes in wide, square and story sizes.</p></div>
          {shown[0]&&<div className="fr-out two"><Link href={'/post/'+shown[0].r.id} prefetch={false}><img src={shown[0].r.shot!.src} width={shown[0].r.shot!.w} height={shown[0].r.shot!.h} alt="" loading="lazy" referrerPolicy="no-referrer"/><b>{shown[0].r.name}’s post</b><span>The real one, on X.</span></Link><Link href={'/post/'+shown[0].r.id} prefetch={false}><img src={shown[0].mine} width={1200} height={630} alt=""/><b>Yours</b><span>Drawn by Blew, so the words are exactly yours.</span></Link></div>}
        </>}
        {tab===2&&<>
          <p className="fr-you"><b>You</b><span>Make a wide picture for it: poppies and tall grass in the wind at dusk.</span></p>
          <div className="fr-ai"><b>Your assistant</b><code>Used Blew · create_image</code><p>That will cost 3.2 credits on Flux 2 Pro. Nothing has run yet. Go ahead?</p></div>
          <p className="fr-you"><b>You</b><span>Yes.</span></p>
          <div className="fr-out one"><Link href="/create" prefetch={false}><img src="/brand/samples/wind-field.webp" width={1344} height={752} alt="Poppies and tall grass leaning in the wind, seeds in the air" loading="lazy"/><b>Made on Venice</b><span>Flux 2 Pro, 3.2 credits.</span></Link></div>
        </>}
        {tab===3&&<>
          <p className="fr-you"><b>You</b><span>Same desk and meadow, but at golden hour with a pink and orange sky. Keep the rest.</span></p>
          <div className="fr-ai"><b>Your assistant</b><code>Used Blew · edit_image</code><p>That will cost 4.2 credits on FireRed. I ran it after you agreed.</p></div>
          <div className="fr-out two"><Link href="/create?mode=edit" prefetch={false}><img src="/brand/samples/meadow-day.webp" width={1280} height={716} alt="An old beige computer on a wooden desk in a green meadow under a blue sky" loading="lazy"/><b>Before</b><span>Made with Flux 2 Pro, 3.2 credits.</span></Link><Link href="/create?mode=edit" prefetch={false}><img src="/brand/samples/meadow-dusk.webp" width={1280} height={720} alt="The same computer and desk in the same meadow, now under a pink sunset sky" loading="lazy"/><b>After</b><span>One change, everything else kept.</span></Link></div>
        </>}
      </div>
    </div>
  </>;
}

/** One real post beside the same structure redrawn with the visitor's brand, or with "Your brand" until one is set. */
export function Remade(){
  const {shown}=useRemade(),pair=shown[0];
  if(!pair)return null;
  return <div className="mk-pair">
    <figure><img src={pair.r.shot!.src} width={pair.r.shot!.w} height={pair.r.shot!.h} alt="" loading="lazy" referrerPolicy="no-referrer"/><figcaption>{pair.r.name}’s post, on X</figcaption></figure>
    <figure><img src={pair.mine} width={1200} height={630} alt=""/><figcaption><b>Yours.</b> Same structure, your name and color.</figcaption></figure>
  </div>;
}
