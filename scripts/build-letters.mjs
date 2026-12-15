// Outline data for the words on posts. A server has no Helvetica, so a PNG is drawn from these instead of from installed fonts.
// Each face has the same letter widths as the font it stands in for, so nothing moves. Run: node scripts/build-letters.mjs
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

const ALL=['latin','latin-ext','vietnamese','greek','cyrillic'],LATIN=ALL.slice(0,3);
// European languages and Vietnamese, modern Greek and Cyrillic, punctuation, currency, arrows and signs. Phonetic and historic letters are left out to keep this small.
const WANTED=/[\u0020-\u017f\u0192\u01a0\u01a1\u01af\u01b0\u0218-\u021b\u0384-\u03ce\u0400-\u045f\u0490\u0491\u1e80-\u1e85\u1e9e\u1ea0-\u1ef9\u2000-\u205f\u2070-\u209f\u20a0-\u20bf\u2100-\u22ff\u2500-\u27bf]/;
// Stands in for: Helvetica and Arial, Times New Roman, Georgia, and the fixed-width fonts.
const FACES={'sans-400':['arimo','400-normal',ALL],'sans-500':['arimo','500-normal',ALL],'sans-700':['arimo','700-normal',ALL],
  'times-400':['tinos','400-normal',LATIN],'georgia-400':['gelasio','400-normal',LATIN],'georgia-400-italic':['gelasio','400-italic',LATIN],
  'mono-400':['jetbrains-mono','400-normal',LATIN],'mono-700':['jetbrains-mono','700-normal',LATIN]};
const KERN=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;-–—‘’“”"\'()/&?!$'];

/** Signs that posts use and these font files lack, made from the face's own letters and line weight. */
function signs(g,em){
  const r=Math.round,map=(d,to)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>to(+x,+y).map(r).join(' '));
  const box=d=>{const v=[...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]),x=v.map(p=>p[0]),y=v.map(p=>p[1]);return {l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)};};
  const turns=p=>p.reduce((s,[x,y],i)=>{const [a,b]=p[(i+1)%p.length];return s+x*b-a*y;},0)>0,poly=p=>'M'+(turns(p)?p:[...p].reverse()).map(([x,y])=>r(x)+' '+r(y)).join('L')+'Z',minus=box(g['−'][1]),bar=minus.b-minus.t,axis=(minus.t+minus.b)/2;
  // A thick line from a to b. Every piece runs the same way round as the letters, so pieces that cross add up.
  const stroke=(a,b,w)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),x=(b[1]-a[1])/l*w/2,y=-(b[0]-a[0])/l*w/2;return poly([[a[0]+x,a[1]+y],[b[0]+x,b[1]+y],[b[0]-x,b[1]-y],[a[0]-x,a[1]-y]]);};
  const gap=em*.07;
  const cap=-box(g.H[1]).t,w=cap*.78,at=(x,y)=>[gap+x*w,-y*cap];
  // One arrow that points right, turned for the others.
  const long=cap*1.12,head=cap*.36,q=bar*Math.SQRT1_2,arrow=poly([[0,-bar/2],[long-bar,-bar/2],[long-bar,bar/2],[0,bar/2]])+poly([[long,0],[long-head,head],[long-head-q,head-q],[long-q*2,0],[long-head-q,q-head],[long-head,-head]]);
  for(const [c,turn] of [['→',0],['↘',45],['↓',90],['←',180],['↑',-90],['↗',-45]]){
    const cos=Math.cos(turn*Math.PI/180),sin=Math.sin(turn*Math.PI/180),d=map(arrow,(x,y)=>[(x-long/2)*cos-y*sin,(x-long/2)*sin+y*cos]),b=box(d);
    g[c]=[r(b.r-b.l+gap*2),map(d,(x,y)=>[x-b.l+gap,y-(b.t+b.b)/2-cap*.47])];
  }
  const tick=k=>[r(w+gap*2),stroke(at(.03,.36),at(.36,.06),bar*k)+stroke(at(.3,.07),at(.97,.8),bar*k)];
  g['✓']=tick(1);g['✔']=tick(1.5);
  g['✗']=g['✕']=[r(w+gap*2),stroke(at(.08,.08),at(.92,.82),bar)+stroke(at(.08,.82),at(.92,.08),bar)];
  g['★']=[r(cap*1.02+gap*2),poly(Array.from({length:10},(_,i)=>{const q=cap*(i%2?.21:.54),t=(i*36-90)*Math.PI/180;return [gap+cap*.51+q*Math.cos(t),-cap*.47+q*Math.sin(t)];}))];
  const eq=box(g['='][1]),mid=(eq.l+eq.r)/2,h=(eq.b-eq.t)*1.1;
  g['≠']=[g['='][0],g['='][1]+stroke([mid-h*.32,axis+h*.85],[mid+h*.32,axis-h*.85],bar*.8)];
  for(const [c,from] of [['≤','<'],['≥','>']]){const b=box(g[from][1]);g[c]=[g[from][0],map(g[from][1],(x,y)=>[x,y-bar*.9])+poly([[b.l,b.b+bar*.1],[b.r,b.b+bar*.1],[b.r,b.b+bar*1.1],[b.l,b.b+bar*1.1]])];}
  const b=box(g.B[1]),pin=bar*.62,out=cap*.13;
  g['₿']=[g.B[0],g.B[1]+[.34,.6].map(k=>b.l+(b.r-b.l)*k).flatMap(x=>[[-cap-out,-cap+1],[-1,out]].map(([t,e])=>poly([[x-pin/2,t],[x-pin/2,e],[x+pin/2,e],[x+pin/2,t]]))).join('')];
}
const out='packages/agents/glyphs/text';fs.mkdirSync(out,{recursive:true});
for(const [face,[pkg,cut,sets]] of Object.entries(FACES)){
  const fonts=sets.map(set=>{const b=fs.readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-${set}-${cut}.woff`);return opentype.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));});
  const em=fonts[0].unitsPerEm,r=Math.round,g={};
  if(fonts.some(f=>f.unitsPerEm!==em))throw new Error(face+': the files do not share one grid');
  for(const font of fonts)for(let i=1;i<font.glyphs.length;i++){
    const glyph=font.glyphs.get(i);
    for(const code of glyph.unicodes){
      const c=String.fromCodePoint(code);
      // Spaces are kept as widths alone. Marks that sit on another letter and control characters are left out.
      if(g[c]||!WANTED.test(c)||/[\p{C}\p{M}]/u.test(c))continue;
      let d='';
      // Font units point up; SVG points down. The numbers are the font's own, so nothing is rounded away.
      for(const s of glyph.path.commands)d+=s.type==='Z'?'Z':s.type==='Q'?`Q${r(s.x1)} ${-r(s.y1)} ${r(s.x)} ${-r(s.y)}`:s.type==='C'?`C${r(s.x1)} ${-r(s.y1)} ${r(s.x2)} ${-r(s.y2)} ${r(s.x)} ${-r(s.y)}`:`${s.type}${r(s.x)} ${-r(s.y)}`;
      if(!d&&!/\s/u.test(c))continue;
      g[c]=[r(glyph.advanceWidth),d.replaceAll('-0 ','0 ').replace(/-0(?=[A-Z]|$)/g,'0')];
    }
  }
  if(pkg==='arimo')signs(g,em);
  const latin=fonts[0],kern={};
  if(pkg!=='jetbrains-mono')for(const a of KERN)for(const b of KERN){let v=0;try{v=r(latin.getKerningValue(latin.charToGlyph(a),latin.charToGlyph(b)));}catch{}if(Math.abs(v)>=em*.004)kern[a+b]=v;}
  fs.writeFileSync(path.join(out,face+'.json'),JSON.stringify({em,g,kern}));
  console.log(face,'em',em,'characters',Object.keys(g).length,'kern',Object.keys(kern).length,r(fs.statSync(path.join(out,face+'.json')).size/1024)+'KB');
}
fs.writeFileSync(path.join(out,'LICENSE.txt'),'Outlines in this folder come from fonts under the SIL Open Font License 1.1 (https://openfontlicense.org).\nThey are data for drawing, not installable fonts. Made by scripts/build-letters.mjs.\n\n'+
  [...new Set(Object.values(FACES).map(([p])=>p))].map(p=>`${p}: ${fs.readFileSync(`node_modules/@fontsource/${p}/LICENSE`,'utf8').split('\n')[0]}`).join('\n')+'\n');
