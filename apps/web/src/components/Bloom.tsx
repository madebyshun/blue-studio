import {useId} from 'react';

/**
 * Blue Studio mark: a window onto a cobalt sky with a cream cloud and a coral asterisk sun.
 * Halftone dots appear only at sizes where they stay crisp.
 */
export function BlueMark({size=30}:{size?:number}){
  const id=useId().replace(/:/g,'');
  const dots=size>=40;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" className="blue-mark">
      <defs>
        <linearGradient id={id+'g'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d47ff"/>
          <stop offset="1" stopColor="#3f7bf6"/>
        </linearGradient>
        <clipPath id={id+'c'}><rect x="2" y="2" width="36" height="36" rx="11"/></clipPath>
        {dots&&<pattern id={id+'d'} width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".55" fill="#fff" fillOpacity=".45"/></pattern>}
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect x="2" y="2" width="36" height="36" fill={`url(#${id}g)`}/>
        {dots&&<rect x="2" y="16" width="36" height="12" fill={`url(#${id}d)`}/>}
        <path fill="#fbf6ec" d="M2 31.5c2.2-3.6 5.6-5 9-4 1.4-4.4 5.4-7 9.6-6.2 3.6.7 6 3.4 6.6 6.6 3.4-1.4 7.4-.2 10.8 3.6V38H2z"/>
      </g>
      <g transform="translate(25.2 7.2) scale(.44)" stroke="#ff6a3d" strokeWidth="3.6" strokeLinecap="round">
        <path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/>
      </g>
    </svg>
  );
}

/** Wordmark: "blue" upright, "studio" italic, coral asterisk. Set in the display serif. */
export function Wordmark({className=''}:{className?:string}){
  return <span className={'blue-wordmark '+className}>blue <i>studio</i><b aria-hidden="true">*</b></span>;
}

export default BlueMark;
