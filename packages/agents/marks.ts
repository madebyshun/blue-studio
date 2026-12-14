// Letter outlines and logo symbols. Nothing here imports the post or profile code, so both can use it.
export const FACES=['grotesk','wide','serif','poster','tech','round'] as const;
export const MARKS=['crop','slab','split','slices','dots','echo','petals','quarters','sunset','rings','pinwheel','burst','clover','spark','chain','discs'] as const;
export type FaceName=typeof FACES[number];
export type Mark=typeof MARKS[number];
export type Face={space:number;g:Record<string,[advance:number,path:string]>;kern:Record<string,number>};
const n=(v:number)=>String(Math.round(v*10)/10);

const files:Record<FaceName,()=>Promise<unknown>>={
  grotesk:()=>import('./glyphs/grotesk.json'),wide:()=>import('./glyphs/wide.json'),serif:()=>import('./glyphs/serif.json'),
  poster:()=>import('./glyphs/poster.json'),tech:()=>import('./glyphs/tech.json'),round:()=>import('./glyphs/round.json')
};
const loaded:Partial<Record<FaceName,Promise<Face>>>={};
export const loadFace=(name:FaceName)=>loaded[name]??=files[name]().then(m=>(m as {default:Face}).default);
/** Characters this face cannot draw. */
export const missing=(f:Face,text:string)=>[...new Set(Array.from(text.normalize('NFC')))].filter(c=>c!==' '&&!f.g[c]);

// ---- Outlines ----
export type Box={x:number;y:number;w:number;h:number};
export type Outline={d:string;box:Box};
/** Every number in our path data belongs to an x, y pair, so one map moves and scales any outline. */
export const move=(d:string,to:(x:number,y:number)=>[number,number])=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>{const [a,b]=to(+x,+y);return n(a)+' '+n(b);});
export type Point=[number,number];
export function contours(d:string){
  const out:Point[][]=[];let at:Point=[0,0];
  for(const [,c,args] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)){
    const v=args.match(/-?[\d.]+/g)?.map(Number)??[];
    if(c==='Z')continue;
    const end:Point=[v.at(-2)!,v.at(-1)!];
    if(c==='M')out.push([end]);
    else if(c==='L')out.at(-1)!.push(end);
    else for(let i=1;i<=6;i++){
      const t=i/6,u=1-t,mixed=(k:0|1)=>c==='Q'?u*u*at[k]+2*u*t*v[k]+t*t*end[k]:u**3*at[k]+3*u*u*t*v[k]+3*u*t*t*v[2+k]+t**3*end[k];
      out.at(-1)!.push([mixed(0),mixed(1)]);
    }
    at=end;
  }
  return out;
}
export function outline(d:string):Outline{
  const p=contours(d).flat();
  if(!p.length)return {d,box:{x:0,y:0,w:1,h:1}};
  let a=Infinity,b=Infinity,c=-Infinity,e=-Infinity;
  for(const [x,y] of p){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);e=Math.max(e,y);}
  return {d,box:{x:a,y:b,w:Math.max(1,c-a),h:Math.max(1,e-b)}};
}
/** A line of text, 1000 units to the em, baseline at 0. */
export function set(f:Face,text:string,track=0):Outline{
  let x=0,d='',before='';
  for(const c of text.normalize('NFC')){
    if(c===' '){x+=f.space;before='';continue;}
    const g=f.g[c]??f.g['?'];
    x+=f.kern[before+c]??0;const at=x;
    d+=move(g[1],(a,b)=>[a+at,b]);x+=g[0]+track;before=c;
  }
  return outline(d);
}
export const capHeight=(f:Face)=>outline(f.g.H[1]).box.h;
export const fitIn=(o:Outline,b:Box)=>{
  const k=Math.min(b.w/o.box.w,b.h/o.box.h),x=b.x+(b.w-o.box.w*k)/2-o.box.x*k,y=b.y+(b.h-o.box.h*k)/2-o.box.y*k;
  return move(o.d,(a,c)=>[a*k+x,c*k+y]);
};
export function inside(shape:Point[][],x:number,y:number){
  let wind=0;
  for(const ring of shape)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [x1,y1]=ring[j],[x2,y2]=ring[i];
    if(y1<=y!==y2<=y&&x<x1+(y-y1)/(y2-y1)*(x2-x1))wind+=y2>y1?1:-1;
  }
  return wind!==0;
}
/** Fit words in a box on up to max lines, at the largest size any balanced split allows. */
// ---- Symbols, each in a 100 x 100 box ----
export function seeded(text:string){
  let h=2166136261;for(const c of text.toLowerCase())h=Math.imul(h^c.codePointAt(0)!,16777619);
  return ()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);h^=h>>>16;return (h>>>0)/4294967296;};
}
const initial=(name:string)=>Array.from(name.normalize('NFC')).find(c=>/[\p{L}\p{N}]/u.test(c))?.toLocaleUpperCase()??'?';
/** Symbols marked with a letter use a mask, so the letter is a real hole and not a patch of background color. */
export function symbol(i:{name:string;mark:Mark},f:Face,fill:string,id:string){
  const char=initial(i.name),o=outline((f.g[char]??f.g['?'])[1]),rand=seeded(i.name),all=(inner:string)=>`<g fill="${fill}">${inner}</g>`;
  const cut=(shape:string,hole:string)=>`<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140">${shape}${hole}</mask>${all(`<path d="M-20 -20H120V120H-20Z" mask="url(#${id})"/>`)}`;
  switch(i.mark){
    case 'crop':return cut('<rect width="100" height="100" rx="27" fill="#fff"/>',`<path d="${fitIn(o,{x:20,y:20,w:96,h:88})}" fill="#000"/>`);
    case 'slab':{const d=move(fitIn(o,{x:24,y:27,w:52,h:46}),(x,y)=>[x-(y-50)*.22,y]);return cut('<path d="M25.6 14H92Q100 14 98.200 22L84.500 78Q82.500 86 74.400 86H8Q0 86 1.800 78L15.500 22Q17.500 14 25.600 14Z" fill="#fff"/>',`<path d="${d}" fill="#000"/>`);}
    case 'split':{const d=fitIn(o,{x:9,y:4,w:82,h:92});return `<clipPath id="${id}a"><path d="M-20 -20H120V28L-20 65Z"/></clipPath><clipPath id="${id}b"><path d="M-20 70L120 33V120H-20Z"/></clipPath>`+all(`<g transform="translate(6 0)"><path d="${d}" clip-path="url(#${id}a)"/></g><g transform="translate(-6 0)"><path d="${d}" clip-path="url(#${id}b)"/></g>`);}
    case 'slices':{
      let y=2;const bars=Array.from({length:8},(_,k)=>{const h=14.500-k*1.550,b=`M-5 ${n(y)}H105V${n(y+h)}H-5Z`;y+=h+2.200+k*.350;return b;}).join('');
      return `<clipPath id="${id}"><path d="${bars}"/></clipPath>`+all(`<path d="${fitIn(o,{x:3,y:2,w:94,h:96})}" clip-path="url(#${id})"/>`);
    }
    case 'dots':{
      const shape=contours(fitIn(o,{x:4,y:2,w:92,h:96})),cells=13,s=100/cells;let out='';
      for(let a=0;a<cells;a++)for(let b=0;b<cells;b++){
        let hit=0;for(let p=0;p<4;p++)for(let q=0;q<4;q++)if(inside(shape,(a+(p+.5)/4)*s,(b+(q+.5)/4)*s))hit++;
        if(hit>1)out+=`<circle cx="${n((a+.5)*s)}" cy="${n((b+.5)*s)}" r="${(s*.5*(.3+.66*Math.sqrt(hit/16))).toFixed(2)}"/>`;
      }
      return all(out);
    }
    case 'echo':{const d=fitIn(o,{x:27,y:27,w:46,h:46});return cut([54,44,35,26,18,9].map((w,k)=>`<path d="${d}" fill="none" stroke="${k%2?'#000':'#fff'}" stroke-width="${w}" stroke-linejoin="round"/>`).join(''),`<path d="${d}" fill="#fff"/>`);}
    case 'petals':{const count=[5,6,8][Math.floor(rand()*3)],rx=count===8?9.500:count===6?13:16;return cut(Array.from({length:count},(_,k)=>`<ellipse cx="50" cy="25.500" rx="${rx}" ry="24.500" fill="#fff" transform="rotate(${n(360/count*k)} 50 50)"/>`).join(''),`<circle cx="50" cy="50" r="${count===8?9:7.500}"/>`);}
    case 'quarters':{
      const tile=(x:number,y:number,turn:number,whole:boolean)=>whole?`<circle cx="${x+24}" cy="${y+24}" r="24"/>`:`<path d="M0 0H48A48 48 0 0 1 0 48Z" transform="translate(${x} ${y}) rotate(${turn*90} 24 24)"/>`;
      const round=Math.floor(rand()*5);return all([[1,1],[51,1],[1,51],[51,51]].map(([x,y],k)=>tile(x,y,Math.floor(rand()*4),k===round)).join(''));
    }
    case 'sunset':return cut('<circle cx="50" cy="50" r="49" fill="#fff"/>',[46,57,67.500,77.500,87].map((y,k)=>`<rect x="-5" y="${y}" width="110" height="${n(2+k*1.500)}"/>`).join(''));
    case 'rings':return `<g fill="none" stroke="${fill}" stroke-width="9">${[45,30.500,16].map(r=>{const c=2*Math.PI*r,gap=.16+.22*rand();return `<circle cx="50" cy="50" r="${r}" stroke-dasharray="${n(c*(1-gap))} ${n(c*gap)}" transform="rotate(${Math.round(rand()*8)*45} 50 50)"/>`;}).join('')}</g>`+all('<circle cx="50" cy="50" r="5.500"/>');
    case 'burst':{const arms=[6,8,10,12][Math.floor(rand()*4)],wd=arms<=6?15:arms<=8?12:arms<=10?9.500:8;return all(Array.from({length:arms/2},(_,k)=>`<rect x="${n(50-wd/2)}" y="3" width="${wd}" height="94" rx="${n(wd/2)}" transform="rotate(${n(360/arms*k)} 50 50)"/>`).join(''));}
    case 'clover':return cut([[29,29],[71,29],[29,71],[71,71]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="27" fill="#fff"/>`).join('')+'<rect x="29" y="29" width="42" height="42" fill="#fff"/>','<path d="M50 24Q53 47 76 50Q53 53 50 76Q47 53 24 50Q47 47 50 24Z"/>');
    case 'spark':return all('<path d="M46 4Q51 50 96 54Q51 58 46 98Q41 58 2 54Q41 50 46 4Z"/><path d="M82 4Q83.500 16 95 17.500Q83.500 19 82 31Q80.500 19 69 17.500Q80.500 16 82 4Z"/>');
    case 'chain':return `<g fill="none" stroke="${fill}" stroke-width="13" transform="rotate(-38 50 50)"><rect x="3.500" y="30" width="54" height="40" rx="20"/><rect x="42.500" y="30" width="54" height="40" rx="20"/></g>`;
    case 'discs':return cut('<ellipse cx="50" cy="24" rx="42" ry="16" fill="#fff"/><rect x="8" y="24" width="84" height="52" fill="#fff"/><ellipse cx="50" cy="76" rx="42" ry="16" fill="#fff"/>',[24,50].map(y=>`<path d="M8 ${y}A42 16 0 0 0 92 ${y}" fill="none" stroke="#000" stroke-width="5.500"/>`).join(''));
    case 'pinwheel':{const count=3+Math.floor(rand()*3);return all(Array.from({length:count},(_,k)=>`<path d="M50 50V2A24 24 0 0 1 50 50Z" transform="rotate(${n(360/count*k)} 50 50)"/>`).join(''));}
  }
}
/** Symbol and name on one line, for the head of a post. x is the left edge, or the middle when centered. Returns nothing drawable as text: every letter is a path. */
export function signature(name:string,mark:Mark,f:Face,o:{x:number;top:number;height:number;width:number;fill:string;centered?:boolean;id:string}){
  const word=set(f,name,-14),cap=capHeight(f),k=o.height*.56/cap,gap=o.height*.3,total=o.height+gap+word.box.w*k,s=Math.min(1,o.width/total);
  const x=o.centered?o.x-total*s/2:o.x,size=o.height*s,base=o.top+size/2+cap*k*s/2;
  return `<g transform="translate(${n(x)} ${n(o.top)}) scale(${(size/100).toFixed(4)})">${symbol({name,mark},f,o.fill,o.id)}</g><path d="${move(word.d,(a,b)=>[(a-word.box.x)*k*s+x+size+gap*s,b*k*s+base])}" fill="${o.fill}"/>`;
}

/** The letters a post needs before it can be drawn, or nothing when its brand has no logo. Throws a readable error when the name has letters the style lacks. */
export async function lettersFor(brand:{name:string;mark?:Mark;face?:FaceName}){
  if(!brand.mark)return undefined;
  const face=await loadFace(brand.face??'grotesk'),bad=missing(face,brand.name);
  if(bad.length)throw new Error(`The logo letters cannot draw: ${bad.join(' ')}. Remove brand.mark or spell the name with Latin letters.`);
  return face;
}
