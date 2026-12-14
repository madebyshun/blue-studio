import type {Metadata} from 'next';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './globals.css';
import './studio-heritage.css';
import './sky.css';

export const metadata:Metadata={
  metadataBase:new URL(process.env.BLUE_STUDIO_SITE_URL||process.env.BLUEBLOOM_SITE_URL||'http://127.0.0.1:3107'),
  title:'Blew — make and edit images on Venice’s models',
  description:'Make a picture or change one thing in a photo. Pick a model served by Venice, see the price, then run it, on the web or from Claude, ChatGPT, Codex and Cursor.',
  applicationName:'Blew',
  openGraph:{
    title:'Make the picture. Change one thing.',
    description:'Images on models served by Venice, with the price shown before anything runs.',
    type:'website',
    images:[{url:'/brand/og.png',width:1200,height:630,alt:'Blew'}]
  },
  twitter:{
    card:'summary_large_image',
    title:'Make the picture. Change one thing.',
    description:'Images on models served by Venice, with the price shown before anything runs.',
    images:['/brand/og.png']
  }
};

export default function Layout({children}:{children:React.ReactNode}){
  // Runs before the first paint so the page never flashes the wrong theme: the saved choice, else the system setting.
  // A plain script in <head> on purpose: next/script queues its code until Next has loaded, which is after the first paint.
  // In development React logs “Encountered a script tag” for it; the script has already run from the server’s HTML by then.
  const theme="(function(){var t;try{t=localStorage.getItem('blew-theme')}catch(e){}if(t!=='light'&&t!=='dark'){try{t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}catch(e){t='dark'}}document.documentElement.dataset.theme=t})()";
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:theme}}/></head><body>{children}</body></html>;
}
