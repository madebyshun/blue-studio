import {z} from 'zod';
import {compose} from './layouts';
import {FACES,MARKS,signature,type Face} from './marks';

// Product posts drawn from type and geometry. No photo library, no inference.
const line=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\p{C}]+$/u,'Use plain text on one line.');
export const KINDS=['launch','update','funding','hiring','metric'] as const;
export const STYLES=['signal','paper','night','grid'] as const;
export const ARTS=['rise','shift','orbit','seats','field'] as const;
/** Full-frame layouts in layouts.ts. Without one, a post is a panel of abstract art over text. */
export const LAYOUTS=['rays','glow','contour','neon','giant','cursor','pair','poster','spot','labels','blocks','card','ledger','quiet','mark','icon','prompt','window','code','tiles','flow','bars','lockup','mesh','horizon','dots','stack','halves'] as const;
/** Layouts that draw the list itself. Without points they fall back to a plainer one. */
export const LISTED:readonly Layout[]=['tiles','flow','bars'];
/** Every size a post can be drawn in. */
export const SIZES=['landscape','wide','square','portrait','story'] as const;
/** What a post comes in when nobody asks for a size. */
export const SET:readonly Size[]=['wide','square','story'];
export type Kind=typeof KINDS[number];
export type Style=typeof STYLES[number];
export type Art=typeof ARTS[number];
export type Layout=typeof LAYOUTS[number];
export type Size=typeof SIZES[number];

export const brandKit=z.strictObject({
  name:line(28).describe('Brand name exactly as it should appear'),
  color:z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#0d47ff').describe('Main brand color as #rrggbb'),
  style:z.enum(STYLES).default('signal').describe('signal: full color. paper: cream and serif. night: dark. grid: white and strict.'),
  url:line(36).optional().describe('Short address shown in the footer, such as relay.run'),
  mark:z.enum(MARKS).optional().describe('Logo symbol from create_brand_kit. Drawn with the name at the head of every post.'),
  face:z.enum(FACES).optional().describe('Letter style of the logo. Used with mark. Defaults to grotesk.')
});
const fields=z.strictObject({
  brand:brandKit,
  kind:z.enum(KINDS).describe('funding and metric need figure. update and hiring read best with points.'),
  headline:line(70).describe('Printed exactly as given'),
  detail:line(110).optional(),
  figure:line(10).optional().describe('A verified number from the user, such as $4M or 10,000. Never estimate it.'),
  points:z.array(line(44)).min(1).max(4).optional().describe('Short list: changes in an update, or open roles'),
  layout:z.enum(LAYOUTS).optional().describe('Full-frame layout. rays: a big figure over light beams. glow: words inside a soft glow. contour: map lines. neon: lit frame. giant: words fill the frame. cursor: words in a selection box. pair: two names, headline written as "A × B". poster: event poster with a burst. spot: one small lit control. labels: each line on its own label strip. blocks: color blocks with the message in the dark one. card: one white card over soft color. ledger: a big figure with the points in ruled cells, good for investors. quiet: one statement in an empty frame. mark: the brand’s logo or name is the picture. icon: an app icon with the message under it. prompt: the headline typed in an input box, points as its buttons. window: the headline beside a product window, points as its rows. code: the headline as a command, points as the output. tiles: each point is a card. flow: each point is a step with arrows between. bars: a bar chart; every point is a name and a number the user gave, such as “Ours 42”. lockup: two names on one line, headline written as “A × B”, “A + B” or “A | B”; that sign is drawn between them. halves: the frame in two, brand.color with your name and ground with the partner’s, headline written as “A | B”. mesh: words on a soft gradient. horizon: words above the lit edge of a planet. dots: a field of dots over large words. stack: the headline beside a pile of slabs. Leave out when using image_id.'),
  ground:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Background color as #rrggbb, for layouts. Text turns dark or light to stay readable. Left out, brand.style decides the background.'),
  align:z.enum(['left','center']).optional().describe('Where the words stand in quiet, mesh, horizon, contour, rays and giant. Left out, the layout decides.'),
  art:z.enum(ARTS).optional().describe('Abstract shape for posts without a layout. Each kind has a default.'),
  label:line(24).optional().describe('Small line above the headline. Set it when the post is not in English.')
});
const needsFigure=(p:{kind:Kind;figure?:string})=>!(p.kind==='funding'||p.kind==='metric')||!!p.figure;
export const post=fields.refine(needsFigure,{path:['figure'],message:'funding and metric posts need a figure supplied by the user.'});
export const postFields=fields;
export type Post=z.output<typeof post>;

/** Everything a post prints, one item a line. */
export const wordsOf=(p:Post)=>[p.brand.name,p.brand.url,p.label,p.headline,p.detail,p.figure,...(p.points??[])].filter(Boolean).join('\n');

export const LABELS:Record<Kind,string>={launch:'Introducing',update:'What’s new',funding:'Funding',hiring:'We’re hiring',metric:'Milestone'};
const DEFAULT_ART:Record<Kind,Art>={launch:'rise',update:'shift',funding:'orbit',hiring:'seats',metric:'field'};
export const FRAMES:Record<Size,[number,number]>={landscape:[1200,675],wide:[1200,630],square:[1080,1080],portrait:[1080,1350],story:[1080,1920]};
export const INK='#111216',PAPER='#fbf6ec',WHITE='#ffffff',NIGHT='#0b0d14';

const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
export const mix=(a:string,b:string,t:number)=>{const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const luminance=(hex:string)=>rgb(hex).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function contrast(a:string,b:string){const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);}
export const inkOn=(bg:string)=>contrast(bg,WHITE)>=4.5||contrast(bg,WHITE)>contrast(bg,INK)?WHITE:INK;

// Helvetica Bold advance widths, in thousandths of an em.
const WIDTHS:Record<string,number>={};
const widths=(n:number,chars:string)=>{for(const c of chars)WIDTHS[c]=n;};
widths(278,' .,iIjl/|');widths(333,'ft-:;!()[]`');widths(389,'r*');widths(238,"'‘’");widths(500,'z“”"');
widths(556,'aceksvxyJ0123456789$–_');widths(611,'bdghnopquFLTZ?');widths(667,'EPSVXY');
widths(722,'ABCDHKNRU&');widths(778,'wGOQ');widths(584,'+=<>~');widths(833,'M');widths(889,'m%');widths(944,'W');widths(975,'@');widths(1000,'—…');
const EM=1.03; // margin for the serif and for fallback fonts
export function measure(text:string){
  return Array.from(text.normalize('NFD').replace(/\p{M}/gu,'')).reduce((n,c)=>n+(WIDTHS[c]??(/[Ͱ-׿]/.test(c)?700:1000)),0)/1000*EM;
}
function wrap(text:string,size:number,width:number){
  const lines:string[]=[];
  for(const word of text.split(/\s+/)){
    const joined=lines.length?lines.at(-1)+' '+word:word;
    if(lines.length&&measure(joined)*size<=width)lines[lines.length-1]=joined;
    else lines.push(word);
  }
  return lines;
}
export function fit(text:string,width:number,height:number,max:number,leading:number,maxLines=9){
  for(let size=max;;size*=.965){
    const lines=wrap(text,size,width);
    if(size<14||lines.length<=maxLines&&lines.length*size*leading<=height&&lines.every(l=>measure(l)*size<=width))return {size,lines:balance(text,size,width),height:lines.length*size*leading};
  }
}
// Narrow the measure while the line count holds, so no line ends up with a lone word.
function balance(text:string,size:number,width:number){
  const count=wrap(text,size,width).length;
  let low=width*.45,high=width;
  for(let i=0;i<12;i++){const mid=(low+high)/2,l=wrap(text,size,mid);if(l.length<=count&&l.every(x=>measure(x)*size<=mid))high=mid;else low=mid;}
  return wrap(text,size,high);
}
export const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const n=(v:number)=>String(Math.round(v*10)/10);

type Box={x:number;y:number;w:number;h:number};
type Tones={back:string;a:string;b:string;c:string;light:string};
// Every motif is abstract on purpose: nothing here can be read as data.
function motif(kind:Art,{x,y,w,h}:Box,t:Tones){
  const s=Math.min(w,h),cx=x+w/2,cy=y+h/2;
  const dot=(px:number,py:number,r:number,fill:string)=>`<circle cx="${n(px)}" cy="${n(py)}" r="${n(r)}" fill="${fill}"/>`;
  if(kind==='rise'){
    const r=Math.min(w*.72,h*.8);
    return [1,.76,.52,.28].map((k,i)=>dot(cx,y+h,r*k,[t.a,t.b,t.c,t.back][i])).join('');
  }
  if(kind==='shift'){
    const rows=5,step=h/rows,{light}=t;
    return Array.from({length:rows},(_,i)=>`<rect x="${n(x+w*[.56,.34,.12,.34,.56][i])}" y="${n(y+i*step)}" width="${n(w)}" height="${n(step+.5)}" fill="${[light,t.b,t.a,t.b,light][i]}"/>`).join('');
  }
  if(kind==='orbit'){
    const r=s*.27;
    return dot(cx-r*.62,cy+r*.5,r,t.a)+dot(cx+r*.62,cy+r*.5,r,t.b)+dot(cx,cy-r*.56,r,t.c);
  }
  const cols=Math.max(3,Math.round(w/(s/4))),rows=Math.max(3,Math.round(h/(s/4))),dx=w/(cols+.6),dy=h/(rows+.6),cell=Math.min(dx,dy);
  const ox=x+(w-dx*(cols-1))/2,oy=y+(h-dy*(rows-1))/2;
  let out='';
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const px=ox+j*dx,py=oy+i*dy;
    if(kind==='seats'){
      const open=i===Math.floor(rows/2)&&j===cols-2;
      out+=open?`<circle cx="${n(px)}" cy="${n(py)}" r="${n(cell*.37)}" fill="none" stroke="${t.c}" stroke-width="${n(cell*.07)}" stroke-dasharray="${n(cell*.16)} ${n(cell*.11)}"/>`:dot(px,py,cell*.4,(i+j)%3?t.a:t.b);
    }else{
      const d=Math.hypot(px-(x+w),py-y)/Math.hypot(w,h);
      out+=dot(px,py,cell*(.5-.42*d),(i*2+j)%5===0?t.c:t.a);
    }
  }
  return out;
}

function palette({color,style}:Post['brand']){
  const light=mix(color,WHITE,.7);
  if(style==='signal'){
    const fg=inkOn(color),deep=fg===WHITE?INK:WHITE;
    return {bg:color,fg,mark:fg,panel:color,tones:{back:color,a:mix(color,deep,.2),b:mix(color,fg,.3),c:mix(color,fg,.88),light}};
  }
  const bg=style==='paper'?PAPER:style==='night'?NIGHT:WHITE,fg=style==='night'?PAPER:INK;
  const readable=contrast(color,bg)>=4.5?color:fg;
  if(style==='night')return {bg,fg,mark:readable,panel:bg,tones:{back:bg,a:mix(color,NIGHT,.45),b:color,c:light,light}};
  return {bg,fg,mark:readable,panel:color,tones:{back:color,a:mix(color,INK,.26),b:mix(color,WHITE,.42),c:bg,light}};
}

/** The brand at the head of a post: its logo when it has one, or its name in type. */
export function brandHead(p:Post,size:Size,letters:Face|undefined,o:{x:number;top:number;small:number;width:number;fill:string;centered?:boolean;fallback:string}){
  if(!p.brand.mark)return o.fallback;
  if(!letters)throw new Error('A post with a logo needs its letters loaded. Use lettersFor.');
  const height=o.small*1.8;
  return signature(p.brand.name,p.brand.mark,letters,{x:o.x,top:o.top+o.small*.38-height/2,height,width:o.width,fill:o.fill,centered:o.centered,id:'sg'+size});
}
function draw(p:Post,size:Size,photo?:string,letters?:Face){
  if(p.layout&&!photo)return compose(p,size,letters);
  const [w,h]=FRAMES[size],wide=w>h,story=size==='story',{style}=p.brand;
  const c=palette(p.brand),serif=style==='paper';
  const sans="'Helvetica Neue',Helvetica,Arial,sans-serif",display=serif?"Georgia,'Times New Roman',serif":sans;
  const m=wide?64:72,small=wide?25:story?38:31,inset=style==='paper'?(wide?32:40):0;
  const top=story?250:m,bottom=story?h-260:h-m; // keep clear of story controls
  const art:Box=wide?{x:772,y:inset,w:w-772-inset,h:h-inset*2}:story?{x:inset,y:380,w:w-inset*2,h:560}:{x:inset,y:m+62,w:w-inset*2,h:h-728};
  if(photo&&!wide)art.h=story?900:560; // a product needs more room than a pattern
  const tw=wide?660:w-m*2;
  const text=(value:string,x:number,y:number,px:number,o:{fill?:string;weight?:number;font?:string;anchor?:string;track?:number}={})=>
    `<text x="${n(x)}" y="${n(y)}" font-family="${o.font||sans}" font-size="${n(px)}" font-weight="${o.weight||400}" fill="${o.fill||c.fg}"${o.track?` letter-spacing="${n(o.track*px)}"`:''}${o.anchor?` text-anchor="${o.anchor}"`:''}>${escape(value)}</text>`;
  const fitLine=(value:string,width:number,px:number)=>Math.min(px,width/measure(value));
  let body='';
  const layer=(name:string,markup:string)=>`<g id="${size}-${name}">${markup}</g>`;

  // Header and footer
  body+=layer('brand',brandHead(p,size,letters,{x:m,top,small,width:tw,fill:c.fg,fallback:text(p.brand.name,m,top+small*.8,fitLine(p.brand.name,tw,small*1.16),{weight:700,track:-.02})}));
  let floor=bottom;
  if(p.brand.url){body+=layer('url',text(p.brand.url,m,bottom,fitLine(p.brand.url,tw,small*.84),{fill:c.mark,weight:700}));floor-=small*1.75;}

  // Supporting copy, laid out from the bottom up
  if(p.points){
    const gap=small*(wide?1.62:1.85);
    const block=[...p.points].reverse().map((item,i)=>{
      const y=floor-i*gap;
      return `<path d="M${m} ${n(y-gap*.72)}H${n(m+tw)}" stroke="${c.fg}" stroke-opacity=".22" stroke-width="1.5"/>`+text(item,m,y,fitLine(item,tw,small),{weight:700});
    });
    body+=layer('points',block.join(''));floor-=gap*p.points.length+small*.55;
  }
  if(p.detail){
    const d=fit(p.detail,tw,small*1.32*3,small,1.32,3);
    body+=layer('detail',d.lines.map((l,i)=>text(l,m,floor-(d.lines.length-1-i)*d.size*1.32,d.size)).join(''));
    floor-=d.height+small*.5;
  }

  // Headline, or the figure with the headline under it
  // A full post takes height from the artwork before it shrinks the headline.
  if(!wide){const want=story?430:photo?250:300,have=floor-(art.y+art.h+small*2.6);if(have<want)art.h=Math.max(story?240:130,art.h-(want-have));}
  const roof=(wide?top+small*1.9:art.y+art.h+small*1.1)+small*1.5;
  const room=Math.max(60,floor-roof),weight=serif?400:700;
  const set=(f:{size:number;lines:string[];height:number},base:number,leading:number)=>f.lines.map((l,i)=>text(l,m-f.size*.04,base-(f.lines.length-1-i)*f.size*leading,f.size,{weight,font:display,track:serif?-.025:-.04})).join('');
  let labelY:number;
  if(p.figure&&(p.kind==='funding'||p.kind==='metric')){
    const head=fit(p.headline,tw,room*.36,small*(wide?1.7:1.9),1.12,3);
    const figure=fit(p.figure,tw,room-head.height-small*1.1,wide?220:story?360:250,1,1);
    body+=layer('headline',set(head,floor,1.12));
    const drop=/[,;$()]/.test(p.figure)?.15:0,base=floor-head.height-small*.35-figure.size*drop;
    body+=layer('figure',set(figure,base,1));labelY=base-figure.size*(drop?.82:.74)-small*.75;
  }else{
    const head=fit(p.headline,tw,room,wide?112:story?150:photo?98:118,1.02,5);
    body+=layer('headline',set(head,floor-head.size*.06,1.02));labelY=floor-head.size*.06-(head.lines.length-1)*head.size*1.02-head.size*.76-small*.75;
  }
  const label=p.label||LABELS[p.kind];
  const chip=p.figure&&p.kind!=='funding'&&p.kind!=='metric'?label+'  '+p.figure:label;
  body+=layer('label',text(chip,m,labelY,fitLine(chip,tw,small),{fill:c.mark,weight:700}));

  // A photo fills whatever height the words left over.
  if(photo&&!wide)art.h=Math.max(art.h,labelY-small*2.1-art.y);
  const id='a'+size;
  const picture=photo?`<image href="${photo}" x="${art.x}" y="${art.y}" width="${art.w}" height="${art.h}" preserveAspectRatio="xMidYMid slice"/>`:motif(p.art??DEFAULT_ART[p.kind],art,c.tones);
  const panel=`<clipPath id="${id}"><rect x="${art.x}" y="${art.y}" width="${art.w}" height="${art.h}"/></clipPath><g id="${size}-art" clip-path="url(#${id})"><rect x="${art.x}" y="${art.y}" width="${art.w}" height="${art.h}" fill="${c.panel}"/>${picture}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${c.bg}"/>${panel}${body}</svg>`;
}

const slug=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'brand';
/** photo is a PNG or JPEG data URI that takes the place of the abstract art. letters are needed when the brand has a logo: see lettersFor in marks.ts. */
export function render(p:Post,sizes:readonly Size[]=SET,photo?:string,letters?:Face){
  if(photo&&!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(photo))throw new Error('Invalid image');
  return sizes.map(size=>({name:`${slug(p.brand.name)}-${p.kind}-${size}.svg`,size,width:FRAMES[size][0],height:FRAMES[size][1],svg:draw(p,size,photo,letters)}));
}
/** Example copy for style previews. Figures here are placeholders. */
export const SAMPLES:Record<Kind,Omit<Post,'brand'>>={
  launch:{kind:'launch',headline:'Ship notes that write themselves',detail:'Connect a repo. Get a changelog your customers will read.'},
  update:{kind:'update',headline:'Faster from first click',figure:'v2.4',points:['Search across every project','Keyboard shortcuts','Exports that keep your fonts']},
  funding:{kind:'funding',headline:'to build the calm inbox',figure:'$0M',detail:'Replace with your round and lead investor.'},
  hiring:{kind:'hiring',headline:'Come build the quiet web',points:['Founding engineer','Product designer']},
  metric:{kind:'metric',headline:'teams now plan here',figure:'0,000',detail:'Replace with a number you can verify.'}
};
