'use client';
import {useEffect} from 'react';
import Link from 'next/link';
import InfoPage from '../components/InfoPage';

type Again=()=>void;
/** Shown when a page fails to render. Says what happened in plain words and offers the two ways out. */
export default function PageError({error,retry,unstable_retry,reset}:{error:unknown;retry?:Again;unstable_retry?:Again;reset?:Again}){
  useEffect(()=>{console.error(error);},[error]);
  const again=retry??unstable_retry??reset;
  return <InfoPage title="This page didn’t load" intro="Something went wrong on our side. Nothing was charged, and your files are safe.">
    <section><p className="kit-next">{again&&<button className="ag-btn" onClick={()=>again()}>Try again</button>}<Link className="ag-btn plain" href="/">Go to the front page</Link></p></section>
  </InfoPage>;
}
