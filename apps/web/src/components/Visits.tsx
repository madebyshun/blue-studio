'use client';
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {Analytics} from '@vercel/analytics/next';

// Pages about one person, or whose address is itself a key (an upload link). Vercel never hears about these.
const PRIVATE=new Set(['upload','oauth','sign-in','account','people','studio','api']);
/**
 * What Vercel Web Analytics may be told about a page: its address without anything after the path, or nothing at all.
 * Left alone, its script sends the whole address, and on Create and Inspiration that holds a prompt or a search.
 */
export function shareable(url:string):string|null{
  try{const u=new URL(url);return PRIVATE.has(u.pathname.split('/')[1]?.toLowerCase())?null:u.origin+u.pathname;}catch{return null;}
}
const clean=<T extends {url:string}>(e:T):T|null=>{const url=shareable(e.url);return url?{...e,url}:null;};
/** Page views for Vercel Web Analytics. Like our own counter, it stays off when the browser sends Do Not Track or Global Privacy Control. */
export default function Visits(){
  const path=usePathname(),[on,setOn]=useState(false);
  useEffect(()=>{const n=navigator as Navigator&{globalPrivacyControl?:boolean};setOn(n.doNotTrack!=='1'&&!n.globalPrivacyControl);},[]);
  return on&&shareable('https://blew'+path)?<Analytics beforeSend={clean}/>:null;
}
