'use client';
import {useEffect} from 'react';

type PageStep='visit'|'wall'|'post'|'save'|'offer';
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
/** Counts a step when a page opens. With no step it counts the visit only. */
export default function Count({step}:{step?:PageStep}){
  useEffect(()=>{count('visit');if(step)count(step);},[step]);
  return null;
}
