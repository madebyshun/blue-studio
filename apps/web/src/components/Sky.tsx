// Blue Sky visual system: original sky, halftone cloud and riso-print landscape artwork.
// All shapes are drawn here; no third-party artwork is copied.

/** Six-spoke asterisk used as the brand's playful punctuation mark. */
export function Asterisk({size=16,className='',color='currentColor'}:{size?:number;className?:string;color?:string}){
  return (
    <svg className={'sky-asterisk '+className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g stroke={color} strokeWidth="3.2" strokeLinecap="round">
        <path d="M12 2.5v19"/><path d="M3.8 7.2l16.4 9.6"/><path d="M3.8 16.8l16.4-9.6"/>
      </g>
    </svg>
  );
}

// Deterministic pseudo-random so server and client render the same artwork.
function rand(seed:number){return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};}
// Round so SSR and client serialize identical attribute strings.
const q=(n:number)=>Math.round(n*10)/10;

const CLOUDS:[number,number,number,number][]=[
  // cx, cy, rx, ry in a 1440×640 frame
  [250,250,230,70],[380,210,150,80],[150,300,170,50],
  [1080,170,260,72],[1210,130,140,70],[960,200,140,50],
  [720,420,300,60],[600,390,140,60],[860,380,170,64],
  [1320,470,200,52],[90,480,180,46]
];

/** Halftone sky: cobalt-to-sky gradient, dotted clouds and a soft fade into paper. */
export function HalftoneSky({className=''}:{className?:string}){
  return (
    <div className={'sky-halftone '+className} aria-hidden="true">
      <svg viewBox="0 0 1440 640" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sky-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d47ff"/>
            <stop offset=".55" stopColor="#3f7bf6"/>
            <stop offset=".82" stopColor="#9cc0fa"/>
            <stop offset="1" stopColor="#fbf6ec"/>
          </linearGradient>
          <pattern id="sky-dots-lg" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="3.6" fill="#fff"/>
          </pattern>
          <pattern id="sky-dots-sm" width="12" height="12" patternUnits="userSpaceOnUse" x="6" y="6">
            <circle cx="6" cy="6" r="1.7" fill="#fff"/>
          </pattern>
          <filter id="sky-soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="26"/></filter>
          <filter id="sky-soft-lg" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="44"/></filter>
          <mask id="sky-core" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="640">
            <g fill="#fff" filter="url(#sky-soft)">{CLOUDS.map(([x,y,rx,ry],i)=><ellipse key={i} cx={x} cy={y} rx={rx*.72} ry={ry*.7}/>)}</g>
          </mask>
          <mask id="sky-halo" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="640">
            <g fill="#fff" filter="url(#sky-soft-lg)">{CLOUDS.map(([x,y,rx,ry],i)=><ellipse key={i} cx={x} cy={y} rx={rx*1.15} ry={ry*1.25}/>)}</g>
          </mask>
        </defs>
        <rect width="1440" height="640" fill="url(#sky-grad)"/>
        <rect width="1440" height="640" fill="url(#sky-dots-sm)" mask="url(#sky-halo)" opacity=".85"/>
        <rect width="1440" height="640" fill="url(#sky-dots-lg)" mask="url(#sky-core)"/>
      </svg>
      <span className="sky-grain"/>
    </div>
  );
}

/** Riso-print landscape for footers: cream clouds, sage field, coral hedges and a cobalt tree. */
export function PrintLandscape({className=''}:{className?:string}){
  const r=rand(7);
  const hedge=Array.from({length:70},(_,i)=>{const x=560+i*13+r()*8;const base=318-(x-560)*.045;return {x:q(x),y:q(base-r()*16),rad:q(9+r()*11)};});
  const hedgeL=Array.from({length:22},(_,i)=>{const x=-10+i*14+r()*6;return {x:q(x),y:q(330-r()*8),rad:q(6+r()*7)};});
  const leaves=Array.from({length:30},()=>{const a=r()*Math.PI*2,d=Math.sqrt(r())*64;return {x:q(255+Math.cos(a)*d*1.1),y:q(200+Math.sin(a)*d*.9),rad:q(16+r()*16)};});
  return (
    <svg className={'print-landscape '+className} viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <filter id="riso" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -.55 1.25" result="speck"/>
          <feComposite in="SourceGraphic" in2="speck" operator="in"/>
        </filter>
        <filter id="riso-edge"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter>
      </defs>
      <g filter="url(#riso)">
        <g fill="#fbf3e4" filter="url(#riso-edge)">
          <path d="M-20 190c40-60 120-70 170-40 30-70 140-80 190-20 40-30 110-20 130 30 60-10 90 40 70 60H-20z"/>
          <path d="M-20 240h1480v200H-20z"/>
          <path d="M760 200c20-50 90-60 120-20 30-60 130-70 170-10 50-40 140-30 160 30 70-20 150 10 150 60H700c-10-40 30-70 60-60z"/>
          <ellipse cx="360" cy="78" rx="80" ry="12" transform="rotate(8 360 78)"/>
          <ellipse cx="900" cy="118" rx="44" ry="10" transform="rotate(-24 900 118)"/>
          <ellipse cx="560" cy="150" rx="36" ry="9"/>
        </g>
        <g fill="#5b8fdc" opacity=".9"><path d="M380 222c60-4 120 2 170 8-60 6-120 6-170-8z"/><path d="M820 232c80-8 160-6 230 4-80 10-160 8-230-4z"/></g>
        <g fill="#ff6a3d">{hedgeL.map((h,i)=><circle key={'l'+i} cx={h.x} cy={h.y} r={h.rad}/>)}{hedge.map((h,i)=><circle key={i} cx={h.x} cy={h.y} r={h.rad}/>)}</g>
        <g fill="#2f6be8" filter="url(#riso-edge)"><path d="M244 330c4-40 2-80 6-120h10c2 40 2 80 6 120z"/>{leaves.map((l,i)=><circle key={i} cx={l.x} cy={l.y} r={l.rad}/>)}</g>
        <path fill="#9db36b" d="M-20 336c260-20 520-14 760-8 260-18 500-36 720-30v140H-20z"/>
        <g stroke="#fbf3e4" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85">
          {Array.from({length:12},(_,i)=><path key={i} d={`M${-40+i*130} ${420-(i%3)*6}C${60+i*130} ${380-(i%4)*5} ${150+i*120} ${360} ${300+i*110} ${352+(i%3)*4}`}/>)}
        </g>
      </g>
    </svg>
  );
}
