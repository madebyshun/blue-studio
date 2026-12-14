// Turns open-licensed fonts into outline data, so logos and covers are drawn as shapes and look the same everywhere.
// Run: node scripts/build-glyphs.mjs
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

const FACES={grotesk:['bricolage-grotesque',700],wide:['unbounded',700],serif:['fraunces',400],poster:['anton',400],tech:['tektur',800],round:['baloo-2',800]};
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>String.fromCodePoint(a+i));
const CHARS=[...range(0x21,0x7e),...range(0xc0,0x17f),'–','—','‘','’','“','”','…','·','×','©','®','™'].filter(c=>!/[×÷ĲĳĿŀŉſ]/.test(c)||c==='×');
const KERN=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,-'];
const out='packages/agents/glyphs';
for(const [face,[pkg,weight]] of Object.entries(FACES)){
  const fonts=['latin','latin-ext'].map(set=>{const b=fs.readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-${set}-${weight}-normal.woff`);return opentype.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));});
  const k=1000/fonts[0].unitsPerEm,r=v=>Math.round(v*k),g={};
  for(const c of CHARS){
    const font=fonts.find(f=>f.charToGlyphIndex(c)>0);if(!font)continue;
    const glyph=font.charToGlyph(c);let d='';
    // Font units point up; SVG points down.
    for(const s of glyph.path.commands)d+=s.type==='Z'?'Z':s.type==='Q'?`Q${r(s.x1)} ${-r(s.y1)} ${r(s.x)} ${-r(s.y)}`:s.type==='C'?`C${r(s.x1)} ${-r(s.y1)} ${r(s.x2)} ${-r(s.y2)} ${r(s.x)} ${-r(s.y)}`:`${s.type}${r(s.x)} ${-r(s.y)}`;
    g[c]=[r(glyph.advanceWidth),d];
  }
  const latin=fonts[0],kern={};
  for(const a of KERN)for(const b of KERN){let v=0;try{v=r(latin.getKerningValue(latin.charToGlyph(a),latin.charToGlyph(b)));}catch{}if(Math.abs(v)>=8)kern[a+b]=v;}
  const space=r(latin.charToGlyph(' ').advanceWidth),data={space,g,kern};
  fs.writeFileSync(path.join(out,face+'.json'),JSON.stringify(data));
  console.log(face,Object.keys(g).length+'/'+CHARS.length,'kern',Object.keys(kern).length,Math.round(fs.statSync(path.join(out,face+'.json')).size/1024)+'KB');
}
fs.writeFileSync(path.join(out,'LICENSE.txt'),'Outlines in this folder come from fonts under the SIL Open Font License 1.1 (https://openfontlicense.org).\nThey are data for drawing, not installable fonts. Made by scripts/build-glyphs.mjs.\n\n'+Object.entries(FACES).map(([f,[p]])=>`${f}: ${fs.readFileSync(`node_modules/@fontsource/${p}/LICENSE`,'utf8').split('\n')[0]}`).join('\n')+'\n');
