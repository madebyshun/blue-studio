'use client';
import {useEffect} from 'react';

type PageStep='visit'|'x'|'ig'|'wall'|'post'|'save'|'offer';
/**
 * Tells the server a step happened, once per browser tab session, so reloading does not count twice.
 * The mark that it was counted stays in this browser. A browser that sends Do Not Track or Global Privacy Control is not counted.
 */
export function count(step:PageStep){
  try{
    const n=navigator as Navigator&{globalPrivacyControl?:boolean};
    if(n.doNotTrack==='1'||n.globalPrivacyControl)return;
    const key='blew-counted-'+step;
    if(sessionStorage.getItem(key))return;
    sessionStorage.setItem(key,'1');
    void fetch('/api/v1/count',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({step})}).catch(()=>{});
  }catch{}
}
/**
 * Whether this visit came from X or Instagram: by the mark in the link (?s=x, ?s=ig) or the site it was opened from.
 * Only the answer is sent, never the address. The mark is taken off the address bar, so a link copied from there is clean.
 */
export function source(search:string,referrer:string):'x'|'ig'|undefined{
  const s=new URLSearchParams(search).get('s');
  if(s==='x'||s==='ig')return s;
  let host='';try{host=new URL(referrer).hostname;}catch{}
  return /^(t\.co|(www\.|mobile\.)?(x|twitter)\.com)$/.test(host)?'x':/(^|\.)instagram\.com$/.test(host)?'ig':undefined;
}
function arrive(){
  const from=source(location.search,document.referrer),u=new URL(location.href);
  if(from&&!sessionStorageHas('visit'))count(from);
  if(u.searchParams.has('s')){u.searchParams.delete('s');history.replaceState(history.state,'',u.pathname+u.search+u.hash);}
}
const sessionStorageHas=(step:PageStep)=>{try{return !!sessionStorage.getItem('blew-counted-'+step);}catch{return true;}};
/** Counts a step when a page opens. With no step it counts the visit only. */
export default function Count({step}:{step?:PageStep}){
  useEffect(()=>{arrive();count('visit');if(step)count(step);},[step]);
  return null;
}
