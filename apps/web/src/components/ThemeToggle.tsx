'use client';
import {useEffect,useState} from 'react';

type Theme='light'|'dark';
/** The script in layout.tsx has already set data-theme before this renders; the button only reads and flips it. */
export default function ThemeToggle(){
  const [theme,setTheme]=useState<Theme>();
  useEffect(()=>{setTheme(document.documentElement.dataset.theme==='light'?'light':'dark');},[]);
  const flip=()=>{
    const next:Theme=theme==='light'?'dark':'light';
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem('blew-theme',next);}catch{/* private mode: the choice lasts for this page only */}
    setTheme(next);
  };
  const toLight=theme!=='light';
  return <button type="button" className="theme-toggle" onClick={flip} aria-label={toLight?'Switch to light mode':'Switch to dark mode'} title={toLight?'Light mode':'Dark mode'}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {toLight?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>:<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>}
    </svg>
  </button>;
}
