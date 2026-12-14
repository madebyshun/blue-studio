import {z} from 'zod';
import type {Brief} from './pack';
import {styleDNA} from './directions';

export const principles=[
 'Write the distinguishing idea in one sentence using only supplied facts. When missing, ask for one concrete business fact. Do not claim exclusivity without evidence.',
 'Use one recognizable accent, related neutrals and semantic text colors. Recheck the hierarchy without color.',
 'Avoid category defaults unless the concept justifies them. Ask an unfamiliar reviewer to identify the product before showing the brief.',
 'Start with audience, output size and one intended action. Preserve approved names, numbers and claims.',
 'Choose one focal point. Keep the product identifiable at thumbnail scale. Protect its silhouette.',
 'Give each alternative a different visual argument, not just a different hue. Avoid reusing the previous composition.',
 'Set title, product, brand and action in reading order. Keep text on a solid surface and verify contrast.',
 'Adapt the layout to the placement. Leave story controls clear. Inspect the smallest proof before release.',
 'Change only the requested layer. Preserve the approved direction when revising an individual property.'
];
export const spec=z.strictObject({
  name:z.string().trim().min(1).max(64),reason:z.string().trim().min(1).max(240),
  art:z.string().trim().min(1).max(520),
  edge:z.enum(['left','right','top','bottom']),
  font:z.enum(['serif','sans','mono']),
  share:z.number().min(.4).max(.68),inset:z.number().min(0).max(.07),
  align:z.enum(['start','middle','end']),scale:z.number().min(.65).max(1.25),
  paper:z.string().regex(/^#[a-f0-9]{6}$/i)
});
export type Composition=z.infer<typeof spec>;
export const proposals=z.array(spec).length(3).refine(a=>new Set(a.map(s=>s.edge)).size===3&&new Set(a.map(s=>s.font)).size>=2&&new Set(a.map(s=>s.art)).size===3);
export function contrast(bg:string){
 const l=[.2126,.7152,.0722].reduce((s,k,i)=>{
  const v=parseInt(bg.slice(1+i*2,3+i*2),16)/255;
  return s+k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 },0);
 const dark=(l+.05)/.05,light=1.05/(l+.05);
 return {ink:dark>light?'#000000':'#ffffff',ratio:Math.max(dark,light)};
}
export function explore(b:Brief,notes:string,seed:number){
 const id=b.reference!,dna=styleDNA(id);
 let h=seed+51;
 for(const c of [b.brand,b.headline,b.detail,notes,id].join(' '))h=Math.imul(h^c.charCodeAt(0),16777619);
 const rand=()=>((h=Math.imul(h,1664525)+1013904223)>>>0)/4294967296;
 const t=notes.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const formal=/luxury|editorial|elegant|sang trong|minimal|toi gian/.test(t);
 const bold=/bold|sport|loud|manh|dam|sale/.test(t);
 const technical=/tech|mono|terminal|ky thuat/.test(t);
 const first=technical?'mono':formal?'serif':bold?'sans':(['bag','dew','arch'].includes(id)?'serif':'sans');
 const edges=['left','right','top','bottom'] as const;
 const fonts=['serif','sans','mono'] as const;
 const start=Math.floor(rand()*4);
 const papers=[b.color||dna.palette[0],/dark|black|toi mau|nen den/.test(t)?'#090b11':formal?'#f6f1e7':dna.palette.at(-1)!, '#111419','#faf8f2',...dna.palette];
 const result:Composition[]=[];
 const used=new Set<string>();
 for(let i=0;i<3;i++){
   const font=fonts[(fonts.indexOf(first)+i)%3],edge=edges[(start+i)%4];
   const pick=i===0?papers[0]:i===1?papers[1]:papers[2+Math.floor(rand()*(papers.length-2))];
   const paper=used.has(pick)?papers.find(p=>!used.has(p))!:pick;
   used.add(paper);
   const share=Math.round(100*(.42+rand()*.12+(i===0?.11:0)))/100;
   const inset=+(formal?.045+rand()*.024:rand()*.055).toFixed(3);
   const align=(['start','middle','end'] as const)[(start+i)%3];
   const art=[
    'Show the full product in its environment. Keep a clear silhouette under '+dna.light.toLowerCase()+'.',
    'Lead with material and texture. Shoot a close detail of '+dna.materials.toLowerCase()+' and leave quiet space around it.',
    'Show the moment of use from an unexpected camera height. Preserve proportions and use the accent color for one physical prop.'
   ][i];
   result.push({name:['Product first','Material study','In context'][i],reason:'Image on the '+edge+' · '+Math.round(share*100)+'% of the split · '+font+' headline',art,font,edge,share,inset,align,paper,scale:formal?.84:bold?1.17:+(.84+rand()*.35).toFixed(2)});
 }
 return proposals.parse(result);
}
const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function layout(b:Brief,c:Composition,w:number,h:number){
 const story=h>w,wide=w>h;
 const left=c.edge==='left'||c.edge==='top';
 const horizontal=wide&&['left','right'].includes(c.edge);
 const rim=Math.round(Math.min(w,h)*c.inset);
 const margin=wide?32:50;
 const ratio=horizontal?Math.min(.64,c.share):story?Math.min(.55,c.share):wide?.38+.24*c.share:Math.min(.60,c.share);
 const cut=Math.round((horizontal?w:h)*ratio);
 const image=horizontal?{x:left?0:w-cut,y:0,w:cut,h}:{x:0,y:left?0:h-cut,w,h:cut};
 const panel=horizontal?{x:left?cut:0,y:0,w:w-cut,h}:{x:0,y:left?cut:0,w,h:h-cut};
 const safe=story?165:margin;
 const x=panel.x+margin,y=panel.y+(panel.y===0?safe:margin);
 const tw=panel.w-2*margin,th=panel.h-(panel.y===0?safe:margin)-(panel.y+panel.h===h?safe:margin);
 const {ink,ratio:contrastRatio}=contrast(c.paper);
 const face={serif:'Georgia,serif',sans:'Helvetica,Arial,sans-serif',mono:'Courier New,monospace'}[c.font];
 const width=(s:string)=>Array.from(s).reduce((sum,ch)=>sum+(/[MW@]/.test(ch)?1.05:/[il.,' ]/.test(ch)?.36:/[a-z0-9]/.test(ch)?.62:/[A-Z]/.test(ch)?.79:1.02),0);
 const measure=(s:string)=>c.font==='mono'?Math.max(width(s),Array.from(s).length*.62):width(s);
 const words=b.headline.split(/ +/);
 const candidates=[words.join(' ')];
 for(let k=1;k<words.length;k++)candidates.push(words.slice(0,k).join(' ')+'\n'+words.slice(k).join(' '));
 const best=candidates.map(str=>{
   const lines=str.split('\n');
   const size=Math.min((wide?142:188)*c.scale,th*.54/lines.length,tw/Math.max(...lines.map(measure)));
   return {lines,size,rank:size*(lines.length===1?1.28:1)};
 }).sort((a,b)=>b.rank-a.rank)[0];
 const anchor=c.align==='middle'?x+tw/2:c.align==='end'?x+tw:x;
 const brandSize=Math.min(th*.135,wide?37:54,tw/width(b.brand));
 const detailSize=Math.min(th*.115,wide?27:38,tw/width(b.detail));
 const txt=(s:string,base:number,px:number,heading=false)=>`<text x="${anchor}" y="${base}" text-anchor="${c.align}" font-family="${heading?face:'Helvetica,Arial,sans-serif'}" font-size="${px}" font-weight="${heading&&c.font==='serif'?400:700}" letter-spacing="${heading?-px*.036:0}">${xml(s)}</text>`;
 const title=best.lines.map((s,i)=>txt(s,y+th*.5+best.size*(.33+i-(best.lines.length-1)/2),best.size,true)).join('');
 const label=txt(b.brand,y+brandSize*.85,brandSize)+title+txt(b.detail,y+th-detailSize*.2,detailSize);
 const warnings:string[]=[];
 if(best.size/w<.04)warnings.push('Shorten the headline for small screens.');
 if(detailSize/w<.018)warnings.push('Shorten the detail line.');
 if(brandSize/w<.021)warnings.push('Shorten the brand name.');
 const box={x:image.x+rim,y:image.y+rim,w:image.w-rim*2,h:image.h-rim*2};
 return {box,panel,ink,label,contrastRatio,headlineSize:best.size,warnings};
}
export function compose(b:Brief,c:Composition,photo:string){
 return [[1200,630],[1080,1080],[1080,1920]].map(([width,height])=>{
   const {box,ink,label}=layout(b,c,width,height);
   const src='data:image/jpeg;base64,'+photo;
   const strip=box.w/box.h>2.45;
   const mainWidth=strip?Math.round(box.h*1.5):box.w;
   const side=(box.w-mainWidth)/2;
   const visual=`<defs><image id="source" width="1440" height="960" xlink:href="${src}"/></defs>`+
     (strip?[{x:box.x,w:side-5,view:'0 450 560 510'},{x:box.x+side,w:mainWidth,view:'0 0 1440 960'},{x:box.x+side+mainWidth+5,w:side-5,view:'880 380 560 510'}]:
     [{x:box.x,w:box.w,view:'0 0 1440 960'}]).map(a=>`<svg x="${a.x}" y="${box.y}" width="${a.w}" height="${box.h}" viewBox="${a.view}" preserveAspectRatio="xMidYMid ${a.w===mainWidth?'meet':'slice'}" overflow="hidden"><use xlink:href="#source"/></svg>`).join('');
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${c.paper}"/>${visual}<g fill="${ink}">${label}</g></svg>`;
   return {name:`campaign-${width}x${height}.svg`,width,height,svg};
 });
}

export function tokens(accent:string,paper:string){
 const blend=(hex:string,t:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(accent.slice(i,i+2),16)*(1-t)+parseInt(hex.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
 const scale=[.94,.84,.66,.44,.22,0,-.16,-.32,-.5,-.7].map(n=>blend(n<0?'#000000':'#ffffff',Math.abs(n)));
 return {paper,ink:contrast(paper).ink,accent,onAccent:contrast(accent).ink,mutedSurface:blend('#ffffff',.96),scale};
}
export const blindQuestions=[
 'What does this business sell?',
 'Who would choose it?',
 'What price would you expect?',
 'Which one detail stayed with you?',
 'Which parts could belong to any competing brand?'
];
