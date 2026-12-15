// Words as shapes. A server has no Helvetica: without any font installed, every letter of a PNG comes out as a small box.
// So before a picture becomes a PNG or JPEG its words are drawn from outlines that ship with Blew, and it looks the same on every machine.
// Files handed over as SVG never pass through here: their words stay words, and stay editable.

type Letters={em:number;g:Record<string,[advance:number,path:string]>;kern:Record<string,number>};
const files={
  'sans-400':()=>import('./glyphs/text/sans-400.json'),'sans-500':()=>import('./glyphs/text/sans-500.json'),'sans-700':()=>import('./glyphs/text/sans-700.json'),
  'times-400':()=>import('./glyphs/text/times-400.json'),'georgia-400':()=>import('./glyphs/text/georgia-400.json'),'georgia-400-italic':()=>import('./glyphs/text/georgia-400-italic.json'),
  'mono-400':()=>import('./glyphs/text/mono-400.json'),'mono-700':()=>import('./glyphs/text/mono-700.json')
};
type Cut=keyof typeof files;
const loaded:Partial<Record<Cut,Promise<Letters>>>={};
const load=(cut:Cut)=>loaded[cut]??=(files[cut]() as Promise<unknown>).then(m=>(m as {default:Letters}).default);

/** The first family in the list that Blew has outlines for, in the nearest weight. */
function cutFor(family:string,weight:string,style:string):Cut{
  const heavy=weight==='bold'?700:Number(weight)||400;
  for(const name of family.toLowerCase().split(',').map(f=>f.trim().replace(/^['"]|['"]$/g,''))){
    if(name==='georgia')return style==='italic'?'georgia-400-italic':'georgia-400';
    if(/^(times|serif$)/.test(name))return 'times-400';
    if(/mono|menlo|consolas|courier/.test(name))return heavy>=600?'mono-700':'mono-400';
    if(/helvetica|arial|sans|system-ui/.test(name))break;
  }
  return heavy>=600?'sans-700':heavy>=500?'sans-500':'sans-400';
}
const PICTOGRAPH=/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}‍︎️⃣]$/u;
const NAMED:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
const plain=(s:string)=>s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi,(_,d,x,w)=>w?NAMED[w.toLowerCase()]:String.fromCodePoint(d?Number(d):parseInt(x,16)));
const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const base=(c:string)=>c.normalize('NFD')[0];
const r=(v:number)=>String(Math.round(v*1e4)/1e4);
const attributes=(tag:string)=>Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m=>[m[1],plain(m[2]??m[3])]));
const INHERITED=['font-family','font-size','font-weight','font-style','letter-spacing','text-anchor'] as const;
// Anything that would place letters one by one is not used in Blew's drawings, and is left for the renderer.
const BEYOND=['dx','dy','rotate','textLength','style','class','writing-mode'];

/** The same picture with every word drawn as shapes, and the characters Blew has no outline for. Those stay text, except pictographs, which are left out. */
export async function outlined(svg:string):Promise<{svg:string;missing:string[]}>{
  const missing=new Set<string>(),stack:Record<string,string>[]=[{}];let out='',at=0;
  const tag=/<text\b([^>]*)>([^<]*)<\/text>|<(g|svg)\b([^>]*)>|<\/(g|svg)>/g;
  for(let m;(m=tag.exec(svg));){
    if(m[5]){if(stack.length>1)stack.pop();continue;}
    if(m[3]){if(!m[4].endsWith('/')){const a=attributes(m[4]);stack.push({...stack.at(-1),...Object.fromEntries(INHERITED.filter(k=>a[k]).map(k=>[k,a[k]]))});}continue;}
    const own=attributes(m[1]),a:Record<string,string>={...stack.at(-1),...own};
    if(BEYOND.some(k=>k in own))continue;
    const drawn=await line(plain(m[2]),a,missing),rest=Object.entries(own).filter(([k])=>k!=='x'&&k!=='y'&&!(INHERITED as readonly string[]).includes(k)).map(([k,v])=>` ${k}="${xml(v).replaceAll('"','&quot;')}"`).join('');
    out+=svg.slice(at,m.index)+`<g${rest}>${drawn}</g>`;at=m.index+m[0].length;
  }
  return {svg:out+svg.slice(at),missing:[...missing]};
}
async function line(value:string,a:Record<string,string>,missing:Set<string>){
  const size=parseFloat(a['font-size']??'16'),spacing=a['letter-spacing']??'0',track=spacing==='normal'?0:parseFloat(spacing)*(spacing.endsWith('em')?size:1)||0;
  const cut=cutFor(a['font-family']??'',a['font-weight']??'400',a['font-style']??'normal'),spare=`sans-${cut.endsWith('700')?700:400}` as Cut;
  const faces=await Promise.all([...new Set([cut,spare])].map(load));
  let pen=0,before:{c:string;face:Letters}|undefined,lost='',lostAt=0,body='';
  const flush=()=>{if(lost)body+=`<text x="${r(lostAt)}" y="0" font-family="${xml(a['font-family']??'sans-serif').replaceAll('"',"'")}" font-size="${r(size)}" font-weight="${a['font-weight']??400}">${xml(lost)}</text>`;lost='';};
  // Pictographs go before the spaces are tidied, so none leaves a gap behind.
  const said=[...value.normalize('NFC')].filter(c=>{if(!PICTOGRAPH.test(c)||faces.some(f=>f.g[c]))return true;if(/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(c))missing.add(c);return false;}).join('');
  for(const c of said.replace(/\s+/g,' ').trim()){
    const face=faces.find(f=>f.g[c]);
    if(!face){
      missing.add(c);before=undefined;
      if(!lost)lostAt=pen;
      lost+=c;pen+=/\p{M}/u.test(c)?0:size+track;continue;
    }
    flush();
    const [advance,d]=face.g[c],k=size/face.em;
    if(before?.face===face)pen+=(face.kern[base(before.c)+base(c)]??0)*k;
    if(d)body+=`<path transform="translate(${r(pen)} 0) scale(${(k).toFixed(6)})" d="${d}"/>`;
    pen+=advance*k+track;before={c,face};
  }
  flush();
  const x=parseFloat(a.x??'0')-(a['text-anchor']==='middle'?pen/2:a['text-anchor']==='end'?pen:0);
  return `<g transform="translate(${r(x)} ${r(parseFloat(a.y??'0'))})">${body}</g>`;
}

/** The letters in these words that would not come out in a PNG. Pictographs are not counted: a picture without them still reads right. */
export async function undrawable(words:string){
  const f=await load('sans-400');
  return [...new Set(words.normalize('NFC'))].filter(c=>!/\s/u.test(c)&&!f.g[c]&&!PICTOGRAPH.test(c));
}

const isSvg=(b:Buffer)=>/^\s*(<\?xml[^>]*>\s*)?<svg\b/.test(b.subarray(0,300).toString('utf8'));
/** What to hand to the picture library: a photo as it is, a drawing with its words as shapes. */
export async function drawable(file:Buffer|string):Promise<Buffer>{
  const bytes=typeof file==='string'?Buffer.from(file):file;
  return isSvg(bytes)?Buffer.from((await outlined(bytes.toString('utf8'))).svg):bytes;
}
