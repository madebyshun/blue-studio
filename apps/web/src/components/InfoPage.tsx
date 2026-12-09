import Link from 'next/link';
import Bloom from './Bloom';
import './landing.css';
import '../app/sky.css';

export default function InfoPage({eyebrow,title,intro,children}:{eyebrow:string;title:string;intro:string;children:React.ReactNode}){
  return (
    <div className="bloom-landing info-page">
      <header className="lp-header">
        <Link className="lp-brand" href="/"><Bloom size={28}/><span>blue studio<span>.</span></span></Link>
        <Link href="/studio" className="lp-button lp-button-small">Open studio</Link>
      </header>
      <main className="info-main">
        <span className="lp-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="info-intro">{intro}</p>
        <div className="info-content">{children}</div>
        <div className="info-bottom">
          <Link href="/" className="lp-outline-button">Back to Blue Studio</Link>
          <Link href="/studio?demo=1" className="lp-button">Explore the launch demo</Link>
        </div>
      </main>
      <footer className="lp-footer">
        <div>
          <Link className="lp-brand" href="/"><Bloom size={24}/><span>blue studio<span>.</span></span></Link>
          <p>Your private blue room for design, art, and motion · tryblue.studio</p>
        </div>
        <div className="lp-footer-links">
          <Link href="/guide">Studio guide</Link>
          <Link href="/privacy">Privacy &amp; your data</Link>
        </div>
      </footer>
    </div>
  );
}
