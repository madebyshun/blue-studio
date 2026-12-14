'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Bloom, {Wordmark} from './Bloom';
import {STUDIO_FORMATS,TASTE_PRESETS,composeTasteDirective,type StudioFormatId} from '../../../../packages/domain/taste';
import './tools.css';
import '../app/sky.css';

type ToolId='taste'|'palette'|'compress'|'og'|'frames'|'ratios';

const TOOLS:{id:ToolId;label:string;desc:string}[]=[
  {id:'taste',label:'Taste Prompt Builder',desc:'16 curated presets × 5 formats'},
  {id:'palette',label:'Color & Token Extractor',desc:'Extract hex palette & CSS vars'},
  {id:'compress',label:'Compress, Crop & Strip EXIF',desc:'1:1 · 9:16 · 16:9 · WebP/PNG'},
  {id:'og',label:'OG & X Banner Maker',desc:'1200×630 & 1500×500 Cobalt cards'},
  {id:'frames',label:'Video Frame Extractor',desc:'Grab First & Last Frames locally'},
  {id:'ratios',label:'Aspect & Spec Calculator',desc:'Exact dimensions for web & film'},
];

function rgbToHex(r:number,g:number,b:number){
  return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();
}

export default function CreativeKit(){
  const [active,setActive]=useState<ToolId>('taste');
  const [copied,setCopied]=useState('');

  // Tool 1: Taste Prompt Builder
  const [fmtId,setFmtId]=useState<StudioFormatId>('marketing');
  const [tasteId,setTasteId]=useState('cobalt-room');
  const [idea,setIdea]=useState('Minimalist cobalt sculptural object on sunlit architectural plaster, crisp studio shadow');

  // Tool 2: Color Palette Extractor
  const [paletteImg,setPaletteImg]=useState<string|null>(null);
  const [colors,setColors]=useState<string[]>(['#0047FF','#0F172A','#DCE7FF','#52637D','#F8FAFC','#3B82F6']);

  // Tool 3: Image Compressor & Ratio Cropper
  const [compSrc,setCompSrc]=useState<string|null>(null);
  const [compOrigBytes,setCompOrigBytes]=useState(0);
  const [compOutUrl,setCompOutUrl]=useState<string|null>(null);
  const [compOutBytes,setCompOutBytes]=useState(0);
  const [compRatio,setCompRatio]=useState<'original'|'1:1'|'9:16'|'16:9'>('original');
  const [compFormat,setCompFormat]=useState<'image/webp'|'image/png'|'image/jpeg'>('image/webp');
  const [compQuality,setCompQuality]=useState(0.86);

  // Tool 4: OG / X Banner Maker
  const [ogSize,setOgSize]=useState<'og'|'x'>('og');
  const [ogTheme,setOgTheme]=useState<'cobalt'|'swiss'|'obsidian'|'sand'>('cobalt');
  const [ogEyebrow,setOgEyebrow]=useState('BLEW · PRIVATE CREATIVE SPACE');
  const [ogTitle,setOgTitle]=useState('Your quiet room to design with taste.');
  const [ogFoot,setOgFoot]=useState('tryblue.studio');
  const ogCanvasRef=useRef<HTMLCanvasElement>(null);

  // Tool 5: Video First / Last Frame Extractor
  const [videoUrl,setVideoUrl]=useState<string|null>(null);
  const [videoMeta,setVideoMeta]=useState<{duration:number;width:number;height:number}|null>(null);
  const [capturedFrames,setCapturedFrames]=useState<{label:string;url:string;time:string}[]>([]);
  const videoRef=useRef<HTMLVideoElement>(null);

  // Tool 6: Ratio Calculator
  const [baseWidth,setBaseWidth]=useState(1920);

  const copyText=(key:string,text:string)=>{
    navigator.clipboard.writeText(text).then(()=>{setCopied(key);setTimeout(()=>setCopied(''),2000);}).catch(()=>{});
  };

  // Compiled Taste Prompt
  const compiledPrompt=`${idea.trim()}\n\n${composeTasteDirective(fmtId,tasteId)}\nNo text, logo, or watermark unless explicitly requested. Zero AI slop.`;

  // Extract palette from image file locally via Canvas
  const handlePaletteFile=(file:File)=>{
    const url=URL.createObjectURL(file);
    setPaletteImg(url);
    const img=new window.Image();
    img.onload=()=>{
      const c=document.createElement('canvas');
      const w=64,h=Math.max(1,Math.round((img.height/img.width)*64));
      c.width=w;c.height=h;
      const ctx=c.getContext('2d');
      if(!ctx)return;
      ctx.drawImage(img,0,0,w,h);
      const data=ctx.getImageData(0,0,w,h).data;
      const buckets=new Map<string,{r:number;g:number;b:number;n:number}>();
      for(let i=0;i<data.length;i+=4){
        if(data[i+3]<128)continue;
        const kr=Math.round(data[i]/32)*32;
        const kg=Math.round(data[i+1]/32)*32;
        const kb=Math.round(data[i+2]/32)*32;
        const k=`${kr},${kg},${kb}`;
        const cur=buckets.get(k)||{r:0,g:0,b:0,n:0};
        cur.r+=data[i];cur.g+=data[i+1];cur.b+=data[i+2];cur.n++;
        buckets.set(k,cur);
      }
      const top=Array.from(buckets.values()).sort((a,b)=>b.n-a.n).slice(0,6).map(b=>rgbToHex(b.r/b.n,b.g/b.n,b.b/b.n));
      if(top.length)setColors(top);
    };
    img.src=url;
  };

  // Process image compression & aspect crop locally via Canvas (strips EXIF automatically)
  useEffect(()=>{
    if(!compSrc)return;
    let cancelled=false;
    const img=new window.Image();
    img.onload=()=>{
      if(cancelled)return;
      let sx=0,sy=0,sw=img.width,sh=img.height;
      if(compRatio!=='original'){
        const target=compRatio==='1:1'?1:compRatio==='9:16'?9/16:16/9;
        const cur=img.width/img.height;
        if(cur>target){sw=img.height*target;sx=(img.width-sw)/2;}
        else{sh=img.width/target;sy=(img.height-sh)/2;}
      }
      const maxDim=1600;
      const scale=Math.min(1,maxDim/Math.max(sw,sh));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(sw*scale));
      c.height=Math.max(1,Math.round(sh*scale));
      const ctx=c.getContext('2d');
      if(!ctx)return;
      ctx.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);
      c.toBlob(blob=>{
        if(cancelled||!blob)return;
        setCompOutBytes(blob.size);
        setCompOutUrl(prev=>{if(prev)URL.revokeObjectURL(prev);return URL.createObjectURL(blob);});
      },compFormat,compQuality);
    };
    img.src=compSrc;
    return()=>{cancelled=true;};
  },[compSrc,compRatio,compFormat,compQuality]);

  // Render OG / X Banner live on Canvas
  useEffect(()=>{
    const c=ogCanvasRef.current;
    if(!c)return;
    const w=ogSize==='og'?1200:1500;
    const h=ogSize==='og'?630:500;
    c.width=w;c.height=h;
    const ctx=c.getContext('2d');
    if(!ctx)return;
    const themes={
      cobalt:{bg:'#0047FF',card:'#0A3EE0',ink:'#FFFFFF',muted:'#BFD4FF',accent:'#FFFFFF'},
      swiss:{bg:'#F8FAFC',card:'#FFFFFF',ink:'#0F172A',muted:'#52637D',accent:'#0047FF'},
      obsidian:{bg:'#070B14',card:'#0F172A',ink:'#F8FAFC',muted:'#94A3B8',accent:'#3B82F6'},
      sand:{bg:'#F7F4EE',card:'#FFFFFF',ink:'#1C1917',muted:'#57534E',accent:'#0047FF'}
    }[ogTheme];
    ctx.fillStyle=themes.bg;
    ctx.fillRect(0,0,w,h);
    // Subtle architectural grid lines
    ctx.strokeStyle=ogTheme==='cobalt'?'rgba(255,255,255,0.09)':ogTheme==='obsidian'?'rgba(148,163,184,0.12)':'rgba(15,23,42,0.06)';
    ctx.lineWidth=1;
    for(let x=80;x<w;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=80;y<h;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    // Brand aperture mark
    const pad=ogSize==='og'?84:76;
    ctx.fillStyle=themes.accent;
    ctx.beginPath();ctx.roundRect(pad,pad,44,44,11);ctx.fill();
    ctx.strokeStyle=ogTheme==='cobalt'?'#0047FF':'#FFFFFF';
    ctx.lineWidth=3;
    ctx.beginPath();ctx.roundRect(pad+10,pad+10,24,24,6);ctx.stroke();
    ctx.fillStyle=ogTheme==='cobalt'?'#0047FF':'#FFFFFF';
    ctx.beginPath();ctx.roundRect(pad+17,pad+17,10,10,3);ctx.fill();
    // Eyebrow
    ctx.fillStyle=themes.muted;
    ctx.font='600 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText(ogEyebrow.toUpperCase(),pad+62,pad+29);
    // Title with line wrapping
    ctx.fillStyle=themes.ink;
    const fontSize=ogSize==='og'?68:56;
    ctx.font=`700 ${fontSize}px "Manrope", system-ui, sans-serif`;
    const words=ogTitle.split(/\s+/);
    const lines:string[]=[];let line='';
    const maxW=w-pad*2;
    for(const word of words){
      const test=line?`${line} ${word}`:word;
      if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=word;}
      else line=test;
    }
    if(line)lines.push(line);
    const startY=ogSize==='og'?270:225;
    lines.slice(0,3).forEach((l,i)=>ctx.fillText(l,pad,startY+i*(fontSize*1.16)));
    // Footer
    ctx.fillStyle=themes.muted;
    ctx.font='600 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText(ogFoot,pad,h-pad+6);
  },[ogSize,ogTheme,ogEyebrow,ogTitle,ogFoot]);

  const downloadOg=()=>{
    const c=ogCanvasRef.current;if(!c)return;
    const a=document.createElement('a');
    a.href=c.toDataURL('image/png');
    a.download=`blew-${ogSize}-card.png`;
    a.click();
  };

  // Capture frame from local video
  const captureAt=(time:number,label:string)=>{
    const v=videoRef.current;if(!v)return;
    const target=Math.max(0,Math.min(v.duration||0,time));
    const onSeeked=()=>{
      const c=document.createElement('canvas');
      c.width=v.videoWidth||1280;c.height=v.videoHeight||720;
      const ctx=c.getContext('2d');
      if(ctx){
        ctx.drawImage(v,0,0,c.width,c.height);
        const url=c.toDataURL('image/png');
        setCapturedFrames(prev=>[{label,url,time:`${target.toFixed(2)}s`},...prev].slice(0,6));
      }
      v.removeEventListener('seeked',onSeeked);
    };
    v.addEventListener('seeked',onSeeked);
    v.currentTime=target;
  };

  const cssVars=`:root {\n${colors.map((c,i)=>`  --palette-${i+1}: ${c};`).join('\n')}\n}`;

  return (
    <div className="kit-page">
      <header className="kit-header">
        <Link href="/" className="kit-brand"><Bloom size={26}/><Wordmark/><small>CREATIVE KIT</small></Link>
        <nav className="kit-nav" aria-label="Primary navigation">
          <Link href="/">Home</Link>
          <Link href="/guide">Guide</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <div className="kit-header-right">
          <span className="kit-trust">100% Client-Side · 0 Uploads</span>
          <Link href="/studio" className="kit-cta">Open Studio<span className="glyph" aria-hidden="true">→</span></Link>
        </div>
      </header>

      <main className="kit-main">
        <section className="kit-hero">
          <span className="kit-eyebrow">FREE BROWSER CREATIVE UTILITIES · TRYBLUE.STUDIO/TOOLS</span>
          <h1>Creators &amp; founders, <span>thank us later.</span></h1>
          <p>Everyday design, image, and video prep utilities running 100% locally in your browser. No ads, no account wall, no server uploads.</p>
        </section>

        <nav className="kit-tabs" aria-label="Creative utilities">
          {TOOLS.map(t=>(
            <button key={t.id} className={active===t.id?'active':''} onClick={()=>setActive(t.id)}>
              
              <div><strong>{t.label}</strong><span>{t.desc}</span></div>
            </button>
          ))}
        </nav>

        <section className="kit-panel">
          {active==='taste'&&(
            <div className="kit-tool-grid">
              <div>
                <h2>Taste Prompt Builder</h2>
                <p className="kit-sub">Pair any idea with Blew’s 5 Formats × 16 Taste Presets to eliminate generic AI slop. Copy and use anywhere — or run privately via Venice.</p>
                <div className="kit-field">
                  <label>Creative format</label>
                  <div className="kit-pill-row">
                    {STUDIO_FORMATS.map(f=>(
                      <button key={f.id} className={fmtId===f.id?'active':''} onClick={()=>setFmtId(f.id)}>{f.name} ({f.defaultRatio})</button>
                    ))}
                  </div>
                </div>
                <div className="kit-field">
                  <label>Taste preset (16 curated styles)</label>
                  <div className="kit-preset-grid">
                    {TASTE_PRESETS.map(p=>(
                      <button key={p.id} className={tasteId===p.id?'active':''} onClick={()=>setTasteId(p.id)}>
                        <span className="kit-swatches">{p.palette.map(c=><i key={c} style={{background:c}}/>)}</span>
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="kit-field">
                  <label htmlFor="kit-idea">Your core concept</label>
                  <textarea id="kit-idea" rows={3} value={idea} onChange={e=>setIdea(e.target.value)}/>
                </div>
              </div>
              <div className="kit-output-card">
                {(()=>{const currentTaste=TASTE_PRESETS.find(p=>p.id===tasteId);return currentTaste?(
                  <img className="kit-preview-img" src={currentTaste.preview} alt={`${currentTaste.name} aesthetic study`}/>
                ):null;})()}
                <div className="kit-output-head">
                  <strong>Compiled Art-Direction Prompt</strong>
                  <button className="kit-btn-secondary" onClick={()=>copyText('prompt',compiledPrompt)}>
                    {copied==='prompt'?<span className="glyph" aria-hidden="true">✓</span>:null}{copied==='prompt'?'Copied':'Copy prompt'}
                  </button>
                </div>
                <pre className="kit-code">{compiledPrompt}</pre>
                <div className="kit-bridge">
                  <span>Want 1–4 private variants with zero data retention?</span>
                  <Link href="/studio" className="kit-cta">Run in Blew</Link>
                </div>
              </div>
            </div>
          )}

          {active==='palette'&&(
            <div className="kit-tool-grid">
              <div>
                <h2>Color Palette &amp; CSS Token Extractor</h2>
                <p className="kit-sub">Drop any reference image to extract its dominant hex palette and CSS variables locally in your browser.</p>
                <label className="kit-dropzone">
                  
                  <strong>Choose a PNG, JPEG, or WebP</strong>
                  <span>Processed locally via Canvas · Never uploaded</span>
                  <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)handlePaletteFile(f);}}/>
                </label>
                {paletteImg&&<img className="kit-preview-img" src={paletteImg} alt="Uploaded palette reference"/>}
              </div>
              <div className="kit-output-card">
                <div className="kit-output-head">
                  <strong>Extracted Palette ({colors.length} colors)</strong>
                  <button className="kit-btn-secondary" onClick={()=>copyText('css',cssVars)}>
                    {copied==='css'?<span className="glyph" aria-hidden="true">✓</span>:null}{copied==='css'?'Copied CSS':'Copy CSS vars'}
                  </button>
                </div>
                <div className="kit-swatch-list">
                  {colors.map(hex=>(
                    <button key={hex} className="kit-swatch-card" onClick={()=>copyText(hex,hex)}>
                      <span style={{background:hex}}/>
                      <strong>{hex}</strong>
                      <small>{copied===hex?'Copied!':'Click to copy'}</small>
                    </button>
                  ))}
                </div>
                <pre className="kit-code">{cssVars}</pre>
              </div>
            </div>
          )}

          {active==='compress'&&(
            <div className="kit-tool-grid">
              <div>
                <h2>Image Compressor, Ratio Cropper &amp; EXIF Stripper</h2>
                <p className="kit-sub">Re-encodes images locally via Canvas — automatically stripping GPS/camera EXIF metadata while cropping to social or film ratios.</p>
                <label className="kit-dropzone">
                  
                  <strong>Drop or pick an image</strong>
                  <span>100% local · Strips EXIF metadata automatically</span>
                  <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(!f)return;setCompOrigBytes(f.size);setCompSrc(URL.createObjectURL(f));}}/>
                </label>
                <div className="kit-controls-row">
                  <div className="kit-field">
                    <label>Aspect crop</label>
                    <div className="kit-pill-row">
                      {(['original','1:1','9:16','16:9'] as const).map(r=>(
                        <button key={r} className={compRatio===r?'active':''} onClick={()=>setCompRatio(r)}>{r}</button>
                      ))}
                    </div>
                  </div>
                  <div className="kit-field">
                    <label>Output format</label>
                    <div className="kit-pill-row">
                      {([['image/webp','WebP'],['image/png','PNG'],['image/jpeg','JPEG']] as const).map(([m,l])=>(
                        <button key={m} className={compFormat===m?'active':''} onClick={()=>setCompFormat(m)}>{l}</button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="kit-field">
                  <label>Quality: {Math.round(compQuality*100)}%</label>
                  <input type="range" min={0.4} max={1} step={0.02} value={compQuality} onChange={e=>setCompQuality(Number(e.target.value))}/>
                </div>
              </div>
              <div className="kit-output-card">
                <div className="kit-output-head">
                  <strong>Processed Output</strong>
                  {compOutUrl&&(
                    <a className="kit-cta" href={compOutUrl} download={`blue-kit.${compFormat.split('/')[1]}`}>Download</a>
                  )}
                </div>
                {compOutUrl?(
                  <>
                    <img className="kit-preview-img" src={compOutUrl} alt="Compressed preview"/>
                    <div className="kit-stats">
                      <span>Original: <strong>{(compOrigBytes/1024).toFixed(1)} KB</strong></span>
                      <span>Output: <strong>{(compOutBytes/1024).toFixed(1)} KB</strong></span>
                      <span>EXIF: <strong>Stripped</strong></span>
                    </div>
                  </>
                ):<p className="kit-empty">Upload an image on the left to preview &amp; download.</p>}
              </div>
            </div>
          )}

          {active==='og'&&(
            <div className="kit-tool-grid">
              <div>
                <h2>OG Card &amp; X Banner Maker</h2>
                <p className="kit-sub">Generate crisp 1200×630 OpenGraph cards or 1500×500 X headers in Cobalt Clean aesthetic instantly.</p>
                <div className="kit-field">
                  <label>Canvas size</label>
                  <div className="kit-pill-row">
                    <button className={ogSize==='og'?'active':''} onClick={()=>setOgSize('og')}>OG Card (1200×630)</button>
                    <button className={ogSize==='x'?'active':''} onClick={()=>setOgSize('x')}>X Header (1500×500)</button>
                  </div>
                </div>
                <div className="kit-field">
                  <label>Theme</label>
                  <div className="kit-pill-row">
                    {(['cobalt','swiss','obsidian','sand'] as const).map(th=>(
                      <button key={th} className={ogTheme===th?'active':''} onClick={()=>setOgTheme(th)}>{th}</button>
                    ))}
                  </div>
                </div>
                <div className="kit-field"><label>Eyebrow</label><input value={ogEyebrow} onChange={e=>setOgEyebrow(e.target.value)}/></div>
                <div className="kit-field"><label>Headline</label><textarea rows={2} value={ogTitle} onChange={e=>setOgTitle(e.target.value)}/></div>
                <div className="kit-field"><label>Footer / Domain</label><input value={ogFoot} onChange={e=>setOgFoot(e.target.value)}/></div>
              </div>
              <div className="kit-output-card">
                <div className="kit-output-head">
                  <strong>Live Preview ({ogSize==='og'?'1200×630':'1500×500'})</strong>
                  <button className="kit-cta" onClick={downloadOg}>Download PNG</button>
                </div>
                <canvas ref={ogCanvasRef} className="kit-og-canvas"/>
              </div>
            </div>
          )}

          {active==='frames'&&(
            <div className="kit-tool-grid">
              <div>
                <h2>Video First &amp; Last Frame Extractor</h2>
                <p className="kit-sub">Extract exact First Frame and Last Frame PNGs from any local MP4/WebM — ready for Blew’s 3-Step Video Director.</p>
                <label className="kit-dropzone">
                  
                  <strong>Choose a local MP4 or WebM</strong>
                  <span>Decodes locally in your browser · 0 uploads</span>
                  <input type="file" hidden accept="video/mp4,video/webm" onChange={e=>{const f=e.target.files?.[0];if(!f)return;setCapturedFrames([]);setVideoUrl(URL.createObjectURL(f));}}/>
                </label>
                {videoUrl&&(
                  <>
                    <video
                      ref={videoRef}
                      src={videoUrl}
                      controls
                      className="kit-video-player"
                      onLoadedMetadata={e=>{const v=e.currentTarget;setVideoMeta({duration:v.duration,width:v.videoWidth,height:v.videoHeight});}}
                    />
                    {videoMeta&&(
                      <div className="kit-pill-row" style={{marginTop:12}}>
                        <button className="active" onClick={()=>captureAt(0.05,'First Frame')}>Grab First Frame</button>
                        <button onClick={()=>captureAt(videoRef.current?.currentTime||0,'Current Frame')}>Grab Current Frame</button>
                        <button onClick={()=>captureAt(Math.max(0,videoMeta.duration-0.1),'Last Frame')}>Grab Last Frame</button>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="kit-output-card">
                <div className="kit-output-head"><strong>Captured Keyframes ({capturedFrames.length})</strong></div>
                {capturedFrames.length?(
                  <div className="kit-frames-grid">
                    {capturedFrames.map((f,i)=>(
                      <div key={i} className="kit-frame-item">
                        <img src={f.url} alt={f.label}/>
                        <div>
                          <strong>{f.label} · {f.time}</strong>
                          <a href={f.url} download={`blew-${f.label.toLowerCase().replace(/\s+/g,'-')}.png`}>PNG</a>
                        </div>
                      </div>
                    ))}
                  </div>
                ):<p className="kit-empty">Load a video and click Grab First Frame or Last Frame.</p>}
              </div>
            </div>
          )}

          {active==='ratios'&&(
            <div className="kit-ratios-wrap">
              <h2>Aspect Ratio &amp; Production Spec Calculator</h2>
              <p className="kit-sub">Enter a target width to compute clean 8px-aligned dimensions for web heroes, social decks, and Venice video shots.</p>
              <div className="kit-field" style={{maxWidth:280}}>
                <label htmlFor="kit-w">Target width (px)</label>
                <input id="kit-w" type="number" min={256} max={4096} step={16} value={baseWidth} onChange={e=>setBaseWidth(Math.max(256,Number(e.target.value)||1024))}/>
              </div>
              <div className="kit-ratio-cards">
                {[['1:1','Square Social / Album',1,1],['16:9','Web Hero / YouTube',16,9],['9:16','Reels / Shorts / TikTok',9,16],['4:5','Editorial Portrait',4,5],['21:9','Cinema Widescreen',21,9]].map(([r,label,rw,rh])=>{
                  const w=Math.round(baseWidth/8)*8;
                  const h=Math.round((w*(Number(rh)/Number(rw)))/8)*8;
                  const spec=`${w}×${h}`;
                  return (
                    <button key={String(r)} className="kit-ratio-card" onClick={()=>copyText(spec,spec)}>
                      <span>{r}</span>
                      <strong>{spec}</strong>
                      <small>{label} · {copied===spec?'Copied!':'Click to copy'}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="kit-agent-bar">
          <div>
            <strong>Agent-Native from Day 1</strong>
            <p>Use Blew’s Taste Presets directly in Claude, Cursor, Codex, or Antigravity via <code>/llms.txt</code>, <code>/SKILL.md</code>, or <code>POST /api/v1/mcp</code>.</p>
          </div>
          <div className="kit-agent-links">
            <a href="/llms.txt" target="_blank" rel="noreferrer">/llms.txt</a>
            <a href="/SKILL.md" target="_blank" rel="noreferrer">/SKILL.md</a>
            <a href="/api/v1/taste" target="_blank" rel="noreferrer">/api/v1/taste</a>
          </div>
        </section>
      </main>
    </div>
  );
}
