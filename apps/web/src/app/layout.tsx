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
  title:'Blue Studio — The Private Creative Space for Design, Art & Video',
  description:'Your private blue room for design, art, images and short films. Taste-first creative studio powered by Venice.',
  applicationName:'Blue Studio',
  openGraph:{
    title:'Blue Studio — The Private Creative Space for Design, Art & Video',
    description:'A quiet blue room where ideas take shape. Create designs, art, images and short films with Venice.',
    type:'website',
    images:[{url:'/brand/og.png',width:1200,height:630,alt:'Blue Studio: image, video and chat, powered by Venice'}]
  },
  twitter:{
    card:'summary_large_image',
    title:'Blue Studio — Private Taste Studio',
    description:'Your private blue room for design, art, and motion. Powered by Venice.',
    images:['/brand/og.png']
  }
};

export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
