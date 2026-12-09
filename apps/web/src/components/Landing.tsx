'use client';
import { Asterisk, HalftoneSky, PrintLandscape } from './Sky';
import {useRef,useState} from 'react';
import Link from 'next/link';
import Bloom from './Bloom';
import {STUDIO_FORMATS,TASTE_PRESETS,type StudioFormatId} from '../../../../packages/domain/taste';
import './landing.css';
import '../app/sky.css';

const QUICK_PROMPTS:Record<StudioFormatId,string>=[
  'Architectural hero visual for a minimalist AI design tool, cobalt glass prism on white plaster, crisp studio daylight',
  'Launch campaign visual for a modern hardware audio device, Swiss grid composition, bold cobalt accent',
  'Clean mobile fintech dashboard showcase floating over matte stone, ultra-sharp lighting, zero clutter',
  'Sculptural cobalt ceramic form in a quiet gallery room, afternoon light shafts, editorial photography',
  '5-second cinematic orbit around a frosted cobalt monolith, calm volumetric light, ready for keyframe animation'
].reduce((acc,p,i)=>{acc[STUDIO_FORMATS[i].id]=p;return acc;},{} as Record<StudioFormatId,string>);

const FAQS=[
  ['What makes Blue Studio different from generic AI image tools?','Blue Studio is built around taste and control. Instead of blank-box prompts that produce AI slop, you combine 5 Formats with 16 curated Taste Presets, generate 1–4 parallel variants, pin any image as a reference for local edits, and direct 3-step short films.'],
  ['Where does the AI run, and is my work private?','Every generative text, image, edit, and video request is routed exclusively through Venice. Your local preview projects stay on your machine, nothing is published to a public gallery, and each model’s privacy tier is shown before you approve a run.'],
  ['How do costs and budget caps work?','Before any paid generation starts, Blue Studio shows the exact model and a conservative maximum budget reservation. You approve it explicitly. Uncertain provider outcomes stay protected until reconciled and never blindly retry.'],
  ['How does the studio chat work?','Chat is a creative director that knows your brief and taste. When a next step helps, it proposes up to three buttons (create an image, animate a frame, plan a storyboard). Nothing runs until you see the cost and approve it.'],
  ['What is the Blue Creative Kit (/tools)?','A free, 100% client-side suite of 6 everyday utilities for designers and founders (Taste Prompt Builder, Color & CSS Token Extractor, Image Compressor & EXIF Stripper, OG/X Banner Maker, Video First/Last Frame Extractor, Aspect Calculator) — zero login, zero uploads, zero ads.'],
  ['Can AI coding agents use Blue Studio?','Yes. Blue Studio is Agent-Native from day one with /llms.txt, /SKILL.md, GET /api/v1/taste, GET /api/v1/status, and a live JSON-RPC 2.0 MCP endpoint at POST /api/v1/mcp.'],
];

export default function Landing(){
  const [menu,setMenu]=useState(false);
  const [formatId,setFormatId]=useState<StudioFormatId>('web');
  const [tasteId,setTasteId]=useState('cobalt-room');
  const [brief,setBrief]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [previewTab,setPreviewTab]=useState<'gallery'|'motion'|'director'>('gallery');
  const dialog=useRef<HTMLDialogElement>(null);
  const film=useRef<HTMLVideoElement>(null);

  const activeFormat=STUDIO_FORMATS.find(f=>f.id===formatId)||STUDIO_FORMATS[0];
  const activeTaste=TASTE_PRESETS.find(t=>t.id===tasteId)||TASTE_PRESETS[0];

  async function launchFromHero(){
    const text=brief.trim()||QUICK_PROMPTS[formatId];
    setBusy(true);
    setError('');
    try{
      const r=await fetch('/api/projects',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          title:text.slice(0,64),
          brief:text,
          format:activeFormat.defaultRatio,
          colors:activeTaste.palette.join(', '),
          tone:`${activeTaste.name} · ${activeTaste.tagline}`
        })
      });
      const p=await r.json();
      if(!r.ok)throw new Error(p.error||'Could not create project');
      window.location.assign('/studio?project='+p.id);
    }catch{
      setError('Could not start project. Open the studio directly.');
      setBusy(false);
    }
  }

  return (
    <div className="bs-landing">
      <a className="skip-content" href="#main-content">Skip to content</a>

      <header className="bs-nav-wrap">
        <div className="bs-nav-inner">
          <Link href="/" className="bs-logo" aria-label="Blue Studio home">
            <Bloom size={24}/>
            <span>blue studio<em>.</em></span>
          </Link>

          <nav className={menu?'bs-links is-open':'bs-links'} aria-label="Primary navigation">
            <a href="#workspace" onClick={()=>setMenu(false)}>Workspace</a>
            <a href="#taste" onClick={()=>setMenu(false)}>Taste System</a>
            <Link href="/tools" onClick={()=>setMenu(false)}>Creative Kit</Link>
            <a href="#agents" onClick={()=>setMenu(false)}>MCP &amp; API</a>
            <Link href="/guide" onClick={()=>setMenu(false)}>Guide</Link>
          </nav>

          <div className="bs-nav-cta">
            <Link href="/studio?demo=1" className="bs-btn-ghost">Launch demo</Link>
            <Link href="/studio" className="bs-btn-primary">Open Studio<span className="glyph" aria-hidden="true">→</span></Link>
            <button className="bs-menu-btn" aria-label="Toggle menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}>
              {menu?<span className="glyph" aria-hidden="true">✕</span>:null}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Prompt-First Hero — make.design clarity + Blue Studio architectural cobalt room */}
        <section className="bs-hero">
          <HalftoneSky/>
          <div className="sky-frame" aria-hidden="true"><span>IMAGE</span><span>VIDEO</span><span>CHAT</span><span>2026 ·· LOCAL ALPHA</span></div>
          <Asterisk size={22} className="sky-ast sky-ast-a" color="#fff"/><Asterisk size={14} className="sky-ast sky-ast-b" color="#fff"/><Asterisk size={18} className="sky-ast sky-ast-c" color="#ff6a3d"/>
          <div className="bs-hero-inner">
            <div className="bs-badge-row">
              <span className="bs-badge"><i/>Private Blue Room · Powered by Venice</span>
              <Link href="/tools" className="bs-badge-link">Free Creative Kit (/tools)<span className="glyph" aria-hidden="true">↗</span></Link>
            </div>

            <h1>Design, art &amp; motion<Asterisk size={34} className="sky-h1-ast" color="#ff6a3d"/><br/><span>Without AI slop.</span></h1>
            <p className="bs-hero-sub">
              Images, short videos and a creative-director chat in one private room. Chat proposes the next step; you see the cost and approve. Zero public feed.
            </p>

            {/* Interactive Prompt Console (make.design signature) */}
            <div className="bs-prompt-console">
              <div className="bs-console-bar">
                <div className="bs-format-tabs" role="tablist" aria-label="Select creative format">
                  {STUDIO_FORMATS.map(f=>(
                    <button
                      key={f.id}
                      role="tab"
                      aria-selected={formatId===f.id}
                      className={formatId===f.id?'active':''}
                      onClick={()=>setFormatId(f.id)}
                    >
                      {f.shortLabel}<span>{f.defaultRatio}</span>
                    </button>
                  ))}
                </div>
                <span className="bs-console-privacy">Private · Venice</span>
              </div>

              <label htmlFor="hero-prompt" className="sr-only">Describe what you want to create</label>
              <textarea
                id="hero-prompt"
                rows={3}
                value={brief}
                onChange={e=>setBrief(e.target.value)}
                placeholder={QUICK_PROMPTS[formatId]}
                onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))launchFromHero();}}
              />

              <div className="bs-console-foot">
                <div className="bs-taste-pills" aria-label="Quick taste presets">
                  {TASTE_PRESETS.slice(0,5).map(t=>(
                    <button
                      key={t.id}
                      type="button"
                      className={tasteId===t.id?'active':''}
                      onClick={()=>setTasteId(t.id)}
                    >
                      <i style={{background:t.palette[0]}}/>{t.name}
                    </button>
                  ))}
                </div>
                <button className="bs-btn-cobalt" onClick={launchFromHero} disabled={busy}>
                  {busy?<span className="glyph spin" aria-hidden="true">…</span>:null}
                  <span>Start in Blue Studio</span>
                </button>
              </div>
            </div>

            {error&&<p role="alert" className="bs-error">{error} <Link href="/studio">Open studio</Link></p>}

            <div className="bs-hero-meta">
              <button className="bs-reel-btn" onClick={()=>dialog.current?.showModal()}>
                <span className="glyph" aria-hidden="true">▶</span>Watch 15s studio reel
              </button>
              <span>·</span>
              <span>5 Formats × 16 Taste Presets</span>
              <span>·</span>
              <span>1–4 Variants</span>
              <span>·</span>
              <span>3-Step Video Director</span>
            </div>
          </div>
        </section>

        {/* Clean Studio Window Preview */}
        <section id="workspace" className="bs-section">
          <div className="bs-section-head">
            <div>
              <span className="bs-kicker">THE WORKSPACE</span>
              <h2>One quiet room from brief to final MP4.</h2>
            </div>
            <div className="bs-seg-tabs" role="tablist" aria-label="Workspace preview modes">
              {([['gallery','Gallery & Ref'],['motion','Venice Motion'],['director','3-Step Director']] as const).map(([k,label])=>(
                <button key={k} role="tab" aria-selected={previewTab===k} className={previewTab===k?'active':''} onClick={()=>setPreviewTab(k)}>{label}</button>
              ))}
            </div>
          </div>

          <div className="bs-frame-window">
            <div className="bs-window-chrome">
              <div className="bs-dots"><i/><i/><i/></div>
              <span className="bs-window-url">tryblue.studio / studio / sculptural-cobalt</span>
              <span className="bs-window-pill"><span className="glyph" aria-hidden="true">✓</span>Saved locally</span>
            </div>

            <div className="bs-window-body">
              <div className="bs-window-stage">
                {previewTab==='gallery'&&(
                  <div className="bs-stage-gallery">
                    <div className="bs-stage-main">
                      <img src="/brand/sky-halftone.png" alt="Blue Sky illustration: halftone clouds over a cobalt sky"/>
                      <span className="bs-stage-tag">Illustrative preview · Original preserved</span>
                    </div>
                    <div className="bs-stage-side">
                      <div className="bs-mini-card">
                        <img src="/brand/sky-print.png" alt="Original version illustration"/>
                        <div><strong>Original</strong><span>Pinned as reference</span></div>
                      </div>
                      <div className="bs-mini-card">
                        <img src="/brand/sky-halftone.png" alt="Edited version illustration"/>
                        <div><strong>Edit v2</strong><span>Local refinement</span></div>
                      </div>
                      <Link href="/studio?demo=1" className="bs-demo-cta">Inspect full launch demo<span className="glyph" aria-hidden="true">→</span></Link>
                    </div>
                  </div>
                )}

                {previewTab==='motion'&&(
                  <div className="bs-stage-video">
                    <video src="/brand/launch-film.mp4" poster="/brand/sky-halftone.png" controls playsInline/>
                  </div>
                )}

                {previewTab==='director'&&(
                  <div className="bs-stage-director">
                    {[
                      {step:'01',title:'Lock First & Last Frames',desc:'Assign start/end keyframes + camera direction per 5s scene.',img:'/brand/sky-print.png'},
                      {step:'02',title:'Approve Quote & Animate',desc:'Review Venice model privacy & cost cap before queuing I2V.',img:'/brand/sky-halftone.png'},
                      {step:'03',title:'Deterministic FFmpeg Render',desc:'Exact on-screen captions + 960×960 H.264 MP4 & ZIP pack ($0 AI fee).',img:'/samples/studio.svg'}
                    ].map(item=>(
                      <article key={item.step} className="bs-director-card">
                        <div className="bs-director-thumb"><img src={item.img} alt={item.title}/><span>STEP {item.step}</span></div>
                        <strong>{item.title}</strong>
                        <p>{item.desc}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Three tools, one room + measured proof */}
        <section id="pillars" className="bs-section">
          <div className="bs-section-head">
            <div>
              <span className="bs-kicker">IMAGE · VIDEO · CHAT</span>
              <h2>Three tools. One brief. One room.</h2>
            </div>
          </div>
          <div className="bs-pillars">
            <article><h3>Image</h3><p>1–4 variants per run in your taste preset. Pin any frame as a reference and edit locally; originals are always kept.</p></article>
            <article><h3>Video</h3><p>Animate a frame into a motion clip, then cut a deterministic MP4 film from your storyboard.</p></article>
            <article><h3>Chat</h3><p>A creative director that reads your brief and proposes the next step as a button. You approve every cost.</p></article>
          </div>
          <div className="bs-proof" aria-label="Measured in the local alpha">
            <div><strong>15s</strong><span>H.264 launch film from one brief, measured end to end</span></div>
            <div><strong>&lt;$1</strong><span>protected test budget used across all alpha runs</span></div>
            <div><strong>100%</strong><span>of AI routed through Venice, no hidden fallback</span></div>
            <div><strong>0</strong><span>runs start without a visible cost and your approval</span></div>
          </div>
          <p className="bs-proof-note">Local alpha figures from our own test runs, not user metrics. Not affiliated with or endorsed by Venice or Base.</p>
        </section>

        {/* Taste System Showcase */}
        <section id="taste" className="bs-section bs-section-alt">
          <div className="bs-section-head">
            <div>
              <span className="bs-kicker">TASTE SYSTEM</span>
              <h2>16 curated presets. Zero generic AI look.</h2>
            </div>
            <Link href="/tools" className="bs-btn-outline">Try Taste Prompt Builder<span className="glyph" aria-hidden="true">↗</span></Link>
          </div>

          <div className="bs-taste-grid">
            {TASTE_PRESETS.slice(0,8).map(t=>(
              <div key={t.id} className="bs-taste-card">
                <div className="bs-taste-swatches">
                  {t.palette.map(c=><span key={c} style={{background:c}}/>)}
                </div>
                <strong>{t.name}</strong>
                <p>{t.tagline}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bento: Free Creative Kit + Agent-Native + Privacy */}
        <section id="agents" className="bs-section">
          <div className="bs-bento">
            <article className="bs-bento-card bs-bento-cobalt">
              <span className="bs-kicker-light">FREE BROWSER UTILITIES</span>
              <h3>Blue Creative Kit</h3>
              <p>6 everyday tools for designers &amp; founders — Color &amp; CSS Token Extractor, EXIF-stripping Compressor, OG/X Banner Maker, and Video Frame Extractor. 100% client-side, 0 login, 0 uploads.</p>
              <Link href="/tools" className="bs-btn-white">Open /tools</Link>
            </article>

            <article className="bs-bento-card">
              <span className="bs-kicker">AGENT-NATIVE FROM DAY 1</span>
              <h3>Built for Claude, Cursor &amp; Antigravity</h3>
              <p>Pull Blue Studio’s Taste System directly into your AI coding workflow via standard open endpoints.</p>
              <div className="bs-code-pills">
                <a href="/llms.txt" target="_blank" rel="noreferrer">/llms.txt</a>
                <a href="/SKILL.md" target="_blank" rel="noreferrer">/SKILL.md</a>
                <a href="/api/v1/taste" target="_blank" rel="noreferrer">/api/v1/taste</a>
                <a href="/api/v1/status" target="_blank" rel="noreferrer">/api/v1/status</a>
              </div>
            </article>

            <article className="bs-bento-card">
              <span className="bs-kicker">PRIVACY &amp; HYBRID BILLING</span>
              <h3>Honest guardrails for Web2 &amp; Base</h3>
              <p>Local-first alpha today; planned next: Email/Passkey, private signed storage, card billing, and Base 8453 USDC / x402. Not live yet.</p>
              <Link href="/privacy" className="bs-inline-link">Read privacy &amp; data architecture<span className="glyph" aria-hidden="true">→</span></Link>
            </article>
          </div>
        </section>

        {/* Minimal FAQ */}
        <section className="bs-section bs-faq-section">
          <div className="bs-faq-layout">
            <div>
              <span className="bs-kicker">FAQ</span>
              <h2>Clear answers.</h2>
              <p className="bs-muted">Everything you need to know about how Blue Studio works today and what comes next.</p>
            </div>
            <div className="bs-faq-list">
              {FAQS.map(([q,a])=>(
                <details key={q}>
                  <summary>{q}<span>+</span></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bs-footer sky-footer">
        <PrintLandscape/>
        <div className="bs-footer-inner">
          <div className="bs-footer-brand">
            <Link href="/" className="bs-logo"><Bloom size={22}/><span>blue studio<em>.</em></span></Link>
            <p>Your private blue room for design, art, and motion · tryblue.studio</p>
          </div>
          <div className="bs-footer-cols">
            <div>
              <strong>PRODUCT</strong>
              <Link href="/studio">Open Workspace</Link>
              <Link href="/tools">Free Creative Kit</Link>
              <Link href="/studio?demo=1">Launch Demo</Link>
              <Link href="/guide">Studio Guide</Link>
            </div>
            <div>
              <strong>AGENTS &amp; TRUST</strong>
              <a href="/llms.txt">llms.txt</a>
              <a href="/SKILL.md">SKILL.md</a>
              <Link href="/privacy">Privacy &amp; Data</Link>
              <a href="https://venice.ai" target="_blank" rel="noreferrer">Powered by Venice</a>
            </div>
          </div>
        </div>
        <div className="bs-footer-bar">
          <span>© {new Date().getFullYear()} Blue Studio</span>
          <span>Independent creative studio · Local alpha</span>
        </div>
      </footer>

      <dialog
        className="bs-dialog"
        ref={dialog}
        onClose={()=>film.current?.pause()}
        onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}
        aria-label="Blue Studio reel"
      >
        <button className="bs-dialog-close" aria-label="Close video" onClick={()=>dialog.current?.close()}><span className="glyph" aria-hidden="true">✕</span></button>
        <video ref={film} src="/brand/launch-film.mp4" poster="/brand/sky-halftone.png" controls playsInline/>
        <div className="bs-dialog-foot">
          <strong>Blue Studio · 15s Venice Reel</strong>
          <Link href="/studio?demo=1">Open project in Studio<span className="glyph" aria-hidden="true">→</span></Link>
        </div>
      </dialog>
    </div>
  );
}
