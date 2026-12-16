import {INK,NIGHT,PAPER,WHITE,brandHead,contrast,escape,fit,inkOn,measure,mix,n,FRAMES,LABELS,type Post,type Size} from './posts';
import {signature,symbol,type Face} from './marks';

// Full-frame layouts. Each takes the structure of a kind of post that works well on X and draws it from scratch
// with the user's words and color: no borrowed artwork, logo, photo or copy.
const SANS="'Helvetica Neue',Helvetica,Arial,sans-serif",SERIF="'Times New Roman',Times,serif",MONO="'SF Mono',Menlo,Consolas,'DejaVu Sans Mono',monospace";
type Set={size:number;lines:string[]};
type Style={fill:string;weight?:number;font?:string;anchor?:'start'|'middle'|'end';track?:number};
const PI=Math.PI;

// Large type reads well in white at a lower ratio than small type does.
const bigInk=(bg:string)=>contrast(bg,WHITE)>=3.6?WHITE:inkOn(bg);
/** tone says how the background behaves: signal is full of the brand color, night is dark, paper and grid are light. */
function scheme({ground,brand:{color,style}}:Post){
  // A background of its own: the words turn light or dark with it, and the brand color stays for the shapes.
  if(ground){
    const fg=contrast(ground,WHITE)>=3?WHITE:INK,dark=fg===WHITE,tone=contrast(color,ground)<1.3?'signal' as const:dark?'night' as const:style==='paper'?'paper' as const:'grid' as const;
    return {bg:ground,fg,tone,accent:tone==='signal'?mix(ground,fg,.45):dark?mix(color,WHITE,.18):color,deep:tone==='signal'?mix(ground,dark?INK:WHITE,.35):mix(ground,color,.16)};
  }
  if(style==='signal'){const fg=inkOn(color);return {bg:color,fg,tone:style,accent:mix(color,fg,.45),deep:mix(color,fg===WHITE?INK:WHITE,.35)};}
  const bg=style==='night'?NIGHT:style==='paper'?PAPER:WHITE,fg=style==='night'?PAPER:INK;
  return {bg,fg,tone:style,accent:style==='night'?mix(color,WHITE,.18):color,deep:mix(bg,color,.16)};
}

/** The same color with its hue turned a little, so a gradient has somewhere to go. Grays stay gray. */
export function turn(hex:string,by:number){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
  if(!d)return hex;
  const sat=d/(1-Math.abs(2*l-1)),hue=((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60+by+720)%360,k=(i:number)=>(i+hue/30)%12,a=sat*Math.min(l,1-l);
  return '#'+[0,8,4].map(i=>Math.round(255*Math.min(1,Math.max(0,l-a*Math.max(-1,Math.min(k(i)-3,9-k(i),1))))).toString(16).padStart(2,'0')).join('');
}
/** A background that was made for one color, carried over to another. Grays stay as they are, a full field of the brand color
 * becomes the new color, and everything else keeps its depth and takes the new hue. */
export function carry(ground:string,from:string,to:string){
  if(from.toLowerCase()===to.toLowerCase())return ground;
  const parts=(hex:string)=>{const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(...v),min=Math.min(...v),d=max-min,[r,g,b]=v;return {d,hue:d?((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360:0};},a=parts(ground),b=parts(to);
  if(a.d<.05)return ground;
  const apart=Math.hypot(...[1,3,5].map(i=>(parseInt(ground.slice(i,i+2),16)-parseInt(from.slice(i,i+2),16))/255));
  if(apart<.22)return to;
  // A vivid field beside another color: the new color, a step away from itself so the shapes on it still show.
  if(a.d>=.5)return mix(turn(to,-12),contrast(from,NIGHT)>contrast(ground,NIGHT)?NIGHT:WHITE,.2);
  if(b.d<.08){const l=Math.round([1,3,5].reduce((s,i)=>s+parseInt(ground.slice(i,i+2),16),0)/3).toString(16).padStart(2,'0');return '#'+l+l+l;}
  return turn(ground,b.hue-a.hue);
}
/** A point that ends in a number, such as "Ours 42" or "Cold start 1.2s", as a bar. Anything else is not one. */
export function bar(item:string){
  const m=/^(.*\S)\s+([$€£]?)(\d[\d,]*(?:\.\d+)?)\s?(%|x|ms|s|[KMBkmb])?$/.exec(item);
  return m?{name:m[1].replace(/[:–-]$/,'').trim()||m[1],value:Number(m[3].replace(/,/g,''))*({k:1e3,m:1e6,b:1e9}[(m[4]??'').toLowerCase()]??1),said:item.slice(m[1].length).trim()}:undefined;
}

export function compose(p:Post,size:Size,letters?:Face):string{
  const plain=()=>compose({...p,layout:'quiet'},size,letters);
  // A layout that draws the list has nothing to draw without one.
  if((p.layout==='tiles'||p.layout==='flow')&&!p.points)return plain();
  const bars=p.layout==='bars'?(p.points??[]).map(bar):[];
  if(p.layout==='bars'&&(bars.length<2||!bars.every(b=>b)||!bars.some(b=>b!.value>0)))return compose({...p,layout:'ledger'},size,letters);
  const [w,h]=FRAMES[size],wide=w>h,story=size==='story',s=Math.min(w,h),c=scheme(p),cx=w/2;
  const m=wide?64:72,small=wide?25:story?38:31,top=story?250:m,bottom=story?h-260:h-m,tw=w-m*2,id=p.layout+size;
  const counts=!!p.figure&&(p.kind==='funding'||p.kind==='metric'),serif=p.brand.style==='paper'||p.layout==='rays'&&counts,font=serif?SERIF:SANS;
  const label=(p.label||LABELS[p.kind])+(p.figure&&!counts?'  '+p.figure:'');
  const main=counts?p.figure!:p.headline,under=counts?p.headline:undefined;
  const text=(value:string,x:number,y:number,px:number,o:Style)=>`<text x="${n(x)}" y="${n(y)}" font-family="${o.font||SANS}" font-size="${n(px)}" font-weight="${o.weight||400}" fill="${o.fill}"${o.track?` letter-spacing="${n(o.track*px)}"`:''}${o.anchor&&o.anchor!=='start'?` text-anchor="${o.anchor}"`:''}>${escape(value)}</text>`;
  const one=(value:string,width:number,px:number)=>Math.min(px,width/measure(value));
  const rows=(f:Set,x:number,base:number,leading:number,o:Style)=>f.lines.map((l,i)=>text(l,x,base-(f.lines.length-1-i)*f.size*leading,f.size,o)).join('');
  const layer=(name:string,markup:string)=>`<g id="${size}-${name}">${markup}</g>`;
  const left=p.align&&['quiet','mesh','horizon','contour','rays','giant'].includes(p.layout!)?p.align==='left':['giant','poster','cursor','blocks','ledger','prompt','window','tiles','flow','bars','stack','dots'].includes(p.layout!),sides=p.layout==='halves'&&h<=w*1.1,ax=sides?w/4:left?m:cx,anchor=left?'start' as const:'middle' as const;

  // The quiet text at the foot of every layout. Returns where the main area may end.
  function foot(fg=c.fg,o:{points?:boolean;width?:number}={}){
    const tw=o.width??w-m*2;let y=bottom,out='';
    if(p.brand.url){out+=layer('url',text(p.brand.url,ax,y,one(p.brand.url,tw,small*.84),{fill:fg,weight:700,anchor}));y-=small*1.75;}
    if(p.points&&o.points!==false){const gap=small*1.5;out+=layer('points',[...p.points].reverse().map((item,i)=>text(item,ax,y-i*gap,one(item,tw,small),{fill:fg,weight:700,anchor})).join(''));y-=gap*p.points.length+small*.2;}
    if(p.detail){const d=fit(p.detail,left?Math.min(tw,small*26):Math.min(tw,small*24),small*4,small,1.32,3);out+=layer('detail',rows(d,ax,y,1.32,{fill:fg,anchor}));y-=d.height+small*.4;}
    return {out,y};
  }
  const head=(fg=c.fg)=>layer('brand',brandHead(p,size,letters,{x:ax,top,small,width:p.layout==='poster'?tw-s*.3:tw,fill:fg,centered:!left,fallback:text(p.brand.name,ax,top+small*.8,one(p.brand.name,tw,small*1.16),{fill:fg,weight:700,anchor,track:-.02})}));
  // Label, main line and the line under it, centered as one block between roof and floor.
  function middle(width:number,roof:number,floor:number,max:number,fg=c.fg,o:{label?:boolean;lead?:number;weight?:number;tint?:string}={}){
    const lead=o.lead??1.02,lh=o.label===false?0:small*2,room=floor-roof-lh;
    const u=under?fit(under,Math.min(width,small*22),room*.34,small*1.7,1.14,3):undefined,uh=u?u.height+small*.9:0;
    const f=fit(main,width,room-uh,max,lead,counts?1:4),total=lh+f.height+uh;
    let y=roof+(floor-roof-total)/2,out='';
    if(lh){out+=layer('label',text(label,ax,y+small,one(label,width,small),{fill:fg,weight:700,anchor}));y+=lh;}
    const base=y+f.height-f.size*(lead-.78)*.9;
    const look={font,weight:serif?400:o.weight??700,anchor,track:serif?-.02:-.04},last=o.tint&&f.lines.length>1?1:0;
    out+=layer(counts?'figure':'headline',rows({...f,lines:f.lines.slice(0,f.lines.length-last)},ax,base-last*f.size*lead,lead,{fill:fg,...look})+(last?rows({...f,lines:f.lines.slice(-1)},ax,base,lead,{fill:o.tint!,...look}):''));
    if(u)out+=layer('headline',rows(u,ax,y+f.height+uh-small*.1,1.14,{fill:fg,font,weight:serif?400:700,anchor,track:-.015}));
    return {out,top:y-lh,bottom:y+f.height+uh};
  }
  const svg=(bg:string,defs:string,art:string,words:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}<clipPath id="c${id}"><path d="M0 0H${w}V${h}H0Z"/></clipPath></defs><rect width="${w}" height="${h}" fill="${bg}"/><g id="${size}-art" clip-path="url(#c${id})">${art}</g>${words}</svg>`;
  const blur=(name:string,by:number)=>`<filter id="${name}${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${n(by)}"/></filter>`;
  const use=(name:string)=>`filter="url(#${name}${id})"`;
  const roof=top+small*2.4;
  // Never wider than asked, even when one long word cannot be broken.
  const snug=(value:string,width:number,height:number,max:number,leading:number,lines=9)=>{const f=fit(value,width,height,max,leading,lines),over=Math.max(...f.lines.map(l=>measure(l)))*f.size/width;return over>1?{...f,size:f.size/over}:f;};
  const wordy={font,weight:serif?400:700,track:serif?-.02:-.035},items=p.points??[],night=c.tone==='night',signal=c.tone==='signal';
  // Windows, boxes and cards are dark or light by the style, whatever they stand on.
  const shade=p.brand.style==='night',plate=(t:number)=>shade?contrast(c.bg,NIGHT)<1.7?mix(c.bg,p.ground?WHITE:PAPER,t):mix(c.bg,NIGHT,.84):WHITE;
  // hot fills shapes. tag writes small words, so it has to be readable as well.
  const hot=signal?c.fg:contrast(c.accent,c.bg)<1.5?c.fg:c.accent,tag=contrast(hot,c.bg)>=4.5?hot:c.fg,panel=signal?mix(c.bg,c.fg,.12):night?mix(c.bg,c.fg,.08):c.tone==='paper'||p.ground&&p.ground!==WHITE?WHITE:mix(c.bg,INK,.04),edge=`stroke="${c.fg}" stroke-opacity="${night?.16:.1}" stroke-width="${n(s*.0022)}"`;
  // Four plain shapes that stand where an icon would. They mean nothing on purpose.
  const glyph=(k:number,x:number,y:number,r:number,fill:string)=>[`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`,`<rect x="${n(x-r*.9)}" y="${n(y-r*.9)}" width="${n(r*1.8)}" height="${n(r*1.8)}" rx="${n(r*.35)}" fill="${fill}"/>`,`<path d="M${n(x)} ${n(y-r*1.15)}L${n(x+r*1.15)} ${n(y)}L${n(x)} ${n(y+r*1.15)}L${n(x-r*1.15)} ${n(y)}Z" fill="${fill}"/>`,`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r*.7)}" fill="none" stroke="${fill}" stroke-width="${n(r*.5)}"/>`][k%4];
  // The message at the top left, with its small label above. Returns where it ends.
  function opening(width:number,height:number,max:number,lines:number,y=roof+small*(wide?.3:.9)){
    const line=counts?`${p.figure} ${p.headline}`:p.headline,lh=small*1.55,f=snug(line,width,height-lh,max,1.04,lines);
    return {out:layer('label',text(label,m,y+small*.8,one(label,width,small*.92),{fill:tag,weight:700}))+layer('headline',rows(f,m-f.size*.03,y+lh+f.height-f.size*.24,1.04,{fill:c.fg,...wordy})),y:y+lh+f.height};
  }

  if(p.layout==='quiet'){
    // One statement in the middle of an empty frame. The last line may take the color.
    const f=foot();
    return svg(c.bg,'','',head()+middle(tw*(counts?1:wide?.8:.94),roof,f.y-small*1.6,counts?(wide?300:story?420:360):wide?76:story?116:96,c.fg,{weight:600,lead:1.08,tint:!signal&&contrast(c.accent,c.bg)>=3?c.accent:undefined}).out+f.out);
  }
  if(p.layout==='mark'){
    // The brand itself is the picture: its logo or name, large, with the message small at the foot.
    const f=foot(),line=counts?`${p.figure} ${p.headline}`:p.headline,g=snug(line,tw*.86,small*4.2,small*1.45,1.16,3),y1=f.y-small*(p.detail||p.brand.url||p.points?.length?1.5:.4),free=y1-g.height-small*2.4-top,cy=top+free/2,big=Math.min(s*(wide?.25:.19),free*.8);
    const px=Math.min(one(p.brand.name,tw*.84,wide?132:story?160:140),free*.9);
    if(free<s*.11)return plain();
    return svg(c.bg,'','',layer('brand',p.brand.mark&&letters?signature(p.brand.name,p.brand.mark,letters,{x:cx,top:cy-big/2,height:big,width:tw*.84,fill:c.fg,centered:true,id:'sg'+size}):brandHead(p,size,letters,{x:cx,top:cy,small,width:tw,fill:c.fg,fallback:text(p.brand.name,cx,cy+px*.36,px,{fill:c.fg,font,weight:serif?400:700,anchor:'middle',track:-.045})}))+
      layer('label',text(label,cx,y1-g.height-small*.75,one(label,tw,small*.9),{fill:tag,weight:700,anchor:'middle'}))+layer('headline',rows(g,cx,y1-g.size*.26,1.16,{fill:c.fg,...wordy,track:-.015,anchor:'middle'}))+f.out);
  }
  if(p.layout==='icon'){
    // One app icon with light on it, and the message under it.
    const f=foot(),y1=f.y-small*1.5,line=counts?`${p.figure} ${p.headline}`:p.headline,g=snug(line,tw*.86,small*(wide?3:4.6),small*(wide?1.9:2.2),1.12,2),t=Math.min(s*(wide?.33:.32),y1-roof-g.height-small*1.6),total=t+small*1.4+g.height,y=roof+(y1-roof-total)/2,x=cx-t/2;
    if(t<s*.1)return plain();
    const tile=signal?p.ground&&c.fg===INK?WHITE:c.fg:p.brand.color,ink=signal&&contrast(c.bg,tile)>=2?c.bg:bigInk(tile),letter=Array.from(p.brand.name.trim())[0]??'';
    const art=`<ellipse cx="${cx}" cy="${n(y+t*.92)}" rx="${n(t*.62)}" ry="${n(t*.3)}" fill="${night?tile:NIGHT}" fill-opacity="${night?.7:.3}" ${use('b')}/><rect x="${n(x)}" y="${n(y)}" width="${n(t)}" height="${n(t)}" rx="${n(t*.235)}" fill="${tile}"/><rect x="${n(x)}" y="${n(y)}" width="${n(t)}" height="${n(t)}" rx="${n(t*.235)}" fill="url(#g${id})"/><rect x="${n(x+s*.002)}" y="${n(y+s*.002)}" width="${n(t-s*.004)}" height="${n(t-s*.004)}" rx="${n(t*.233)}" fill="none" stroke="${WHITE}" stroke-opacity=".35" stroke-width="${n(s*.003)}"/>`+
      (p.brand.mark&&letters?`<g transform="translate(${n(x+t*.24)} ${n(y+t*.24)}) scale(${(t*.52/100).toFixed(4)})">${symbol({name:p.brand.name,mark:p.brand.mark},letters,ink,'si'+size)}</g>`:text(letter,cx,y+t*.71,t*.58,{fill:ink,weight:700,anchor:'middle'}));
    return svg(c.bg,blur('b',s*.05)+`<linearGradient id="g${id}" x2="0" y2="1"><stop stop-color="${WHITE}" stop-opacity=".28"/><stop offset=".55" stop-color="${WHITE}" stop-opacity="0"/><stop offset="1" stop-color="${NIGHT}" stop-opacity=".18"/></linearGradient>`,art,head()+layer('headline',rows(g,cx,y+total-g.size*.26,1.12,{fill:c.fg,...wordy,anchor:'middle'}))+f.out);
  }
  if(p.layout==='prompt'){
    // A box someone is typing in, larger than the frame. The sentence stays whole; the box and the last button run off.
    const x=w*(wide?.1:.09),pad=small*1.5,inner=w-x-pad-m*.5,px0=Math.min(small*1.06,(inner-items.length*small*3.6-small*3)/Math.max(1,items.reduce((a,i)=>a+measure(i),0))),fits=px0>=small*.62,chip=fits?items:[],f=foot(c.fg,{points:!fits}),box=plate(.1),ink=shade?PAPER:INK,faint=mix(box,ink,.07),y0=roof+small*1.4,y1=f.y-small*1.7,bh=small*2.7;
    const line=counts?`${p.figure} ${p.headline}`:p.headline,g=snug(line,inner-small,y1-y0-bh-pad*3,wide?60:story?88:78,1.16,wide?2:4),hh=pad*2.9+g.height+bh,y=y0+(y1-y0-hh)/2,base=y+pad+g.height-g.size*.28,by=y+hh-pad*.9-bh,caret=x+pad+measure(g.lines.at(-1)!)*g.size*(serif?.82:.87)+g.size*.14;
    if(hh>y1-y0+small*.6)return plain();
    const px=px0;let at=x+pad-small*.3,chips='',said='';
    chip.forEach((item,i)=>{const cw=measure(item)*px+small*3.1;chips+=`<rect x="${n(at)}" y="${n(by)}" width="${n(cw)}" height="${n(bh)}" rx="${n(bh/2)}" fill="${faint}"/>`+glyph(i+3,at+small*1.25,by+bh/2,small*.36,mix(box,ink,.55));said+=text(item,at+small*2.1,by+bh/2+px*.35,px,{fill:mix(box,ink,.72)});at+=cw+small*.5;});
    chips+=chip.length?`<rect x="${n(at)}" y="${n(by)}" width="${n(w)}" height="${n(bh)}" rx="${n(bh/2)}" fill="${faint}"/>`+glyph(2,at+small*1.4,by+bh/2,small*.36,mix(box,ink,.55)):`<path d="M${n(x+pad)} ${n(by+bh/2)}h${n(small*1.1)}m${n(-small*.55)} ${n(-small*.55)}v${n(small*1.1)}" stroke="${mix(box,ink,.6)}" stroke-width="${n(small*.12)}"/><circle cx="${n(w-m)}" cy="${n(by+bh/2)}" r="${n(bh*.46)}" fill="${p.brand.color}"/><path d="M${n(w-m)} ${n(by+bh*.68)}V${n(by+bh*.34)}m${n(-bh*.15)} ${n(bh*.15)}l${n(bh*.15)} ${n(-bh*.15)}l${n(bh*.15)} ${n(bh*.15)}" fill="none" stroke="${inkOn(p.brand.color)}" stroke-width="${n(small*.12)}"/>`;
    const r=s*.075,shape=(dy:number)=>`M${n(w+9)} ${n(y+dy)}H${n(x+r)}Q${n(x)} ${n(y+dy)} ${n(x)} ${n(y+dy+r)}V${n(y+dy+hh-r)}Q${n(x)} ${n(y+dy+hh)} ${n(x+r)} ${n(y+dy+hh)}H${n(w+9)}Z`;
    return svg(c.bg,blur('b',s*.022),`<path d="${shape(s*.014)}" fill="${NIGHT}" fill-opacity="${night?.5:.2}" ${use('b')}/><path d="${shape(0)}" fill="${box}"${!signal?' '+edge:''}/>${chips}<rect x="${n(Math.min(caret,w-m*.5))}" y="${n(base-g.size*.8)}" width="${n(g.size*.055)}" height="${n(g.size)}" fill="${contrast(p.brand.color,box)>=2?p.brand.color:ink}"/>`,
      head()+layer('label',text(label,m,y-small*1.05,one(label,tw,small*.95),{fill:c.fg,weight:700}))+layer('headline',rows(g,x+pad,base,1.16,{fill:ink,font,weight:400,track:serif?-.01:-.02}))+(said?layer('points',said):'')+f.out);
  }
  if(p.layout==='window'){
    // The message beside a product window that runs off the right and the foot of the frame.
    const col=wide?tw*.37:tw,o=opening(col,wide?h*.46:story?h*.2:h*.24,wide?56:story?92:76,wide?5:3),d=p.detail?snug(p.detail,col,small*4,small,1.32,3):undefined;let y=o.y+small*.7,note='';
    if(d){note+=layer('detail',rows(d,m,y+d.height-d.size*.3,1.32,{fill:c.fg}));y+=d.height+small*.5;}
    if(p.brand.url){note+=layer('url',text(p.brand.url,m,y+small*.8,one(p.brand.url,col,small*.84),{fill:c.fg,weight:700}));y+=small*1.5;}
    const x=wide?w*.46:m,wy=wide?h*.19:y+small*1.1,box=plate(.07),ink=shade?PAPER:INK,r=s*.028,bh=s*.062,rail=(w-x)*(wide?.25:.26),rowH=s*(wide?.118:.098),soft=mix(box,ink,.1),strong=contrast(p.brand.color,box)>=1.6?p.brand.color:ink;
    const path=(dy:number)=>`M${n(w+9)} ${n(wy+dy)}H${n(x+r)}Q${n(x)} ${n(wy+dy)} ${n(x)} ${n(wy+dy+r)}V${n(h+9)}H${n(w+9)}Z`,mx=x+rail+small*1.2;
    let inside=[0,1,2].map(i=>`<circle cx="${n(x+s*.036+i*s*.026)}" cy="${n(wy+bh/2)}" r="${n(s*.0075)}" fill="${i?mix(box,ink,.22):strong}"/>`).join('')+`<path d="M${n(x)} ${n(wy+bh)}H${n(w)}M${n(x+rail)} ${n(wy+bh)}V${n(h)}" stroke="${ink}" stroke-opacity=".12" stroke-width="${n(s*.0022)}"/>`,said='';
    const room=Math.ceil((h-wy-bh)/rowH);
    for(let i=0;i<room+1;i++){const ry=wy+bh+small*.8+i*s*.058;inside+=`<rect x="${n(x+s*.03)}" y="${n(ry)}" width="${n(rail*[.62,.5,.68,.44,.58,.52][i%6])}" height="${n(s*.016)}" rx="${n(s*.008)}" fill="${i?soft:mix(box,strong,.75)}"/>`;}
    for(let i=0;i<room;i++){
      const ry=wy+bh+i*rowH,my=ry+rowH/2,item=items[i];
      inside+=(i===0?`<rect x="${n(x+rail)}" y="${n(ry)}" width="${n(w)}" height="${n(rowH)}" fill="${strong}" fill-opacity=".1"/>`:'')+`<path d="M${n(x+rail)} ${n(ry+rowH)}H${n(w)}" stroke="${ink}" stroke-opacity=".09" stroke-width="${n(s*.0022)}"/>`+(i<items.length||!items.length&&i===0?`<circle cx="${n(mx+s*.016)}" cy="${n(my)}" r="${n(s*.016)}" fill="${strong}"/><path d="M${n(mx+s*.009)} ${n(my)}l${n(s*.005)} ${n(s*.005)}l${n(s*.009)} ${n(-s*.01)}" fill="none" stroke="${inkOn(strong)}" stroke-width="${n(s*.0036)}"/>`:`<circle cx="${n(mx+s*.016)}" cy="${n(my)}" r="${n(s*.0145)}" fill="none" stroke="${mix(box,ink,.25)}" stroke-width="${n(s*.003)}"/>`);
      if(item)said+=text(item,mx+s*.055,my+small*.36,one(item,w-mx-s*.055-m*.4,small*1.08),{fill:ink,weight:i?400:700});
      else inside+=`<rect x="${n(mx+s*.055)}" y="${n(my-s*.009)}" width="${n((w-mx)*[.46,.6,.38,.54][i%4])}" height="${n(s*.018)}" rx="${n(s*.009)}" fill="${soft}"/>`;
    }
    return svg(c.bg,blur('b',s*.03),`<path d="${path(s*.015)}" fill="${NIGHT}" fill-opacity="${night?.6:.22}" ${use('b')}/><path d="${path(0)}" fill="${box}" ${edge}/>${inside}`,head()+o.out+note+(said?layer('points',said):''));
  }
  if(p.layout==='code'){
    // The message typed as a command, with the list as the lines that come back.
    const f=foot(c.fg,{points:false}),pw=Math.min(tw,s*(wide?1.5:.87)),x=cx-pw/2,pad=small*1.6,bare=!!p.ground&&p.brand.style==='paper',box=bare?mix(c.bg,WHITE,.45):shade?plate(.06):mix(p.brand.color,NIGHT,.88),said=bare?INK:WHITE,y0=roof+small*.5,y1=f.y-small*1.7,wide2=pw-pad*2-small*1.7;
    const set=(value:string,width:number,max:number,lines:number)=>{for(let px=max;;px*=.96){const per=Math.max(1,Math.floor(width/(px*.615))),out:string[]=[];for(const word of value.split(/\s+/)){const j=out.length?out.at(-1)+' '+word:word;if(out.length&&j.length<=per)out[out.length-1]=j;else out.push(word);}const long=Math.max(...out.map(l=>Math.max(Array.from(l).length*.615,measure(l))));if(px<13||out.length<=lines&&long*px<=width)return {size:Math.min(px,width/long),lines:out};}};
    const line=counts?`${p.figure} ${p.headline}`:p.headline,first0=set(line,wide2,wide?50:story?58:52,4),bh=small*2,tall=(k:number)=>first0.lines.length*first0.size*k*1.4+(items.length?small*k*(.9+items.length*1.75):0),k=Math.min(1,(y1-y0-bh-small)/tall(1)),g={...first0,size:first0.size*k},gap=small*k,q=items.map(i=>set(i,wide2,small*1.05*k,1)),body=tall(k),hh=Math.min(y1-y0,Math.max(bh+pad*2+body,s*.4)),y=y0+(y1-y0-hh)/2,lift=contrast(p.brand.color,box)<3?mix(p.brand.color,said,.45):p.brand.color,first=y+bh+(hh-bh-body)/2,base=first+g.lines.length*g.size*1.4-g.size*.45,tx=x+pad+small*1.7,end=tx+Math.max(Array.from(g.lines.at(-1)!).length*.6,0)*g.size;
    const art=`<rect x="${n(x)}" y="${n(y+s*.02)}" width="${n(pw)}" height="${n(hh)}" rx="${n(s*.026)}" fill="${NIGHT}" fill-opacity="${bare?.12:.35}" ${use('b')}/><rect x="${n(x)}" y="${n(y)}" width="${n(pw)}" height="${n(hh)}" rx="${n(s*.026)}" fill="${box}" stroke="${said}" stroke-opacity=".14" stroke-width="${n(s*.0022)}"/>`+[0,1,2].map(i=>`<circle cx="${n(x+s*.036+i*s*.028)}" cy="${n(y+bh/2+small*.15)}" r="${n(s*.0085)}" fill="${said}" fill-opacity=".22"/>`).join('')+
      `<path d="M${n(x+pad)} ${n(first+g.size*.35)}l${n(small*.62)} ${n(g.size*.36)}l${n(-small*.62)} ${n(g.size*.36)}" fill="none" stroke="${lift}" stroke-width="${n(small*.17)}"/><rect x="${n(Math.min(end+g.size*.16,x+pw-pad))}" y="${n(base-g.size*.82)}" width="${n(g.size*.5)}" height="${n(g.size*1.04)}" fill="${lift}"/>`+q.map((_,i)=>glyph(0,x+pad+small*.3,base+g.size*.45+gap*.9+(i+.5)*gap*1.75,small*.2,lift)).join('');
    return svg(c.bg,blur('b',s*.03),art,head()+layer('label',text(label,cx,y+bh/2+small*.42,one(label,pw*.6,small*.76),{fill:mix(box,said,.6),font:MONO,anchor:'middle'}))+layer('headline',g.lines.map((l,i)=>text(l,tx,base-(g.lines.length-1-i)*g.size*1.4,g.size,{fill:said,font:MONO})).join(''))+(q.length?layer('points',q.map((l,i)=>text(l.lines.join(' '),tx,base+g.size*.45+gap*.9+(i+.5)*gap*1.75+l.size*.35,one(l.lines.join(' '),wide2,l.size),{fill:mix(box,said,.68),font:MONO})).join('')):'')+f.out);
  }
  if(p.layout==='tiles'){
    // The list as cards in a grid.
    const f=foot(c.fg,{points:false}),y1=f.y-small*1.6,o=opening(tw,(y1-roof)*(wide?.44:.36),wide?58:story?100:84,wide?2:3),y0=o.y+small*1.1,cols=wide?items.length:items.length%2?1:2,lines=Math.ceil(items.length/cols),gap=s*.022,cw=(tw-gap*(cols-1))/cols,ch=Math.min((y1-y0-gap*(lines-1))/lines,s*(cols===1?.17:.36)),pad=Math.min(small*1.15,ch*.2),row=cols===1;
    const cells=items.map((item,i)=>{const x=m+(i%cols)*(cw+gap),y=y0+Math.floor(i/cols)*(ch+gap),r=Math.min(small*.62,ch*.14),g=snug(item,cw-pad*2-(row?r*4:0),ch-pad*2-(row?0:r*2.6),small*1.22,1.14,3);return {art:`<rect x="${n(x)}" y="${n(y)}" width="${n(cw)}" height="${n(ch)}" rx="${n(s*.024)}" fill="${i?panel:signal?c.fg:p.brand.color}" ${edge}/>`+glyph(i,x+pad+r,row?y+ch/2:y+pad+r,r,i?hot:signal?c.bg:bigInk(p.brand.color)),said:rows(g,row?x+pad+r*4:x+pad,row?y+ch/2+g.height/2-g.size*.28:y+ch-pad-g.size*.16,1.14,{fill:i?c.fg:signal?c.bg:bigInk(p.brand.color),weight:700,track:-.015})};});
    return svg(c.bg,'',cells.map(x=>x.art).join(''),head()+o.out+layer('points',cells.map(x=>x.said).join(''))+f.out);
  }
  if(p.layout==='flow'){
    // The list as steps joined by arrows. The last one carries the color.
    const f=foot(c.fg,{points:false}),y1=f.y-small*1.6,o=opening(tw,(y1-roof)*(wide?.44:.34),wide?58:story?100:84,wide?2:3),y0=o.y+small*1.2,across=wide||!story&&items.length<4,k=items.length,gap=s*(across?.075:.05),nw=across?(tw-gap*(k-1))/k:tw,nh=Math.min(across?y1-y0:(y1-y0-gap*(k-1))/k,s*(across?.3:.15)),oy=y0+(y1-y0-(across?nh:nh*k+gap*(k-1)))*(across?.5:0);
    const nodes=items.map((item,i)=>{const x=across?m+i*(nw+gap):m,y=across?oy:oy+i*(nh+gap),last=i===k-1,fill=last?(signal?c.fg:p.brand.color):panel,ink=last?(signal?c.bg:bigInk(p.brand.color)):c.fg,r=Math.min(small*.6,nh*.14),pad=Math.min(small,nh*.2),g=snug(item,nw-pad*2-(across?0:r*4),nh-pad*2-(across?r*2.8:0),small*1.16,1.14,3),ax2=x+nw+gap*.16,ay=y+nh/2,hs=s*.011;
      return {art:`<rect x="${n(x)}" y="${n(y)}" width="${n(nw)}" height="${n(nh)}" rx="${n(s*.03)}" fill="${fill}" ${edge}/>`+glyph(i,x+(across?nw/2:pad+r),across?y+pad+r:y+nh/2,r,last?ink:hot)+(last?'':across?`<path d="M${n(ax2)} ${n(ay)}h${n(gap*.66)}m${n(-hs)} ${n(-hs)}l${n(hs)} ${n(hs)}l${n(-hs)} ${n(hs)}" fill="none" stroke="${c.fg}" stroke-width="${n(s*.0042)}"/>`:`<path d="M${n(x+nw/2)} ${n(y+nh+gap*.16)}v${n(gap*.66)}m${n(-hs)} ${n(-hs)}l${n(hs)} ${n(hs)}l${n(hs)} ${n(-hs)}" fill="none" stroke="${c.fg}" stroke-width="${n(s*.0042)}"/>`),
        said:rows(g,across?x+nw/2:x+pad+r*4,across?y+pad+r*2.8+(nh-pad*2-r*2.8)/2+g.height/2-g.size*.28:y+nh/2+g.height/2-g.size*.28,1.14,{fill:ink,weight:700,track:-.015,anchor:across?'middle':'start'})};});
    return svg(c.bg,'',nodes.map(x=>x.art).join(''),head()+o.out+layer('points',nodes.map(x=>x.said).join(''))+f.out);
  }
  if(p.layout==='bars'){
    // Each point ends in a number, and its bar is as long as that number. All bars start from zero.
    const f=foot(c.fg,{points:false}),y1=f.y-small*1.7,o=opening(tw,(y1-roof)*(wide?.4:.34),wide?54:story?96:80,wide?2:3),y0=o.y+small*1.2,k=bars.length,rowH=Math.min((y1-y0)/k,s*.15),most=Math.max(...bars.map(b=>b!.value)),lw=tw*(wide?.24:.3),x0=m+lw+small*.6,vw=tw*.14,full=w-m-x0-vw;
    const list=bars.map((b,i)=>{const y=y0+i*rowH,hh=rowH*.66,bw=Math.max(s*.004,full*b!.value/most);return {art:`<rect x="${n(x0)}" y="${n(y)}" width="${n(bw)}" height="${n(hh)}" rx="${n(Math.min(hh*.16,bw/2))}" fill="${i?mix(c.bg,c.fg,signal?.34:.2):signal?c.fg:contrast(p.brand.color,c.bg)<1.5?c.fg:p.brand.color}"/>`,said:text(b!.name,m,y+hh/2+small*.35,one(b!.name,lw,small*1.06),{fill:c.fg,weight:i?400:700})+text(b!.said,x0+bw+small*.5,y+hh/2+small*.37,one(b!.said,vw-small*.5,small*1.1),{fill:c.fg,weight:700})};});
    return svg(c.bg,'',`<path d="M${n(x0)} ${n(y0-small*.4)}V${n(y0+k*rowH)}" stroke="${c.fg}" stroke-opacity=".3" stroke-width="${n(s*.0028)}"/>`+list.map(x=>x.art).join(''),head()+o.out+layer('points',list.map(x=>x.said).join(''))+f.out);
  }
  if(p.layout==='lockup'){
    // Two names on one line with a thin rule between them, the way two logos are set together.
    // The sign the headline has between the names is the one drawn: a cross, a plus or a rule.
    const f=foot(),names=p.headline.split(/\s+[×xX+&|]\s+/),both=names.length===2?names:[p.brand.name,p.headline],sign=names.length===2?/\s([×xX+&|])\s/.exec(p.headline)![1]:'|',own=!p.brand.mark&&both.includes(p.brand.name),y0=roof,y1=f.y-small*1.6,gap=s*(wide?.11:.09),max=wide?76:story?100:88,ls=measure(both[0])+measure(both[1]),px=Math.min(max,(tw*.94-gap)/ls),row=px>=small*(wide?1.5:1.35);
    const cy=own&&row&&h/2+px<y1?h/2:(y0+y1)/2,each=row?[px,px]:both.map(b=>one(b,tw*.9,Math.min(max*1.15,(y1-y0)*.3))),mid=(x:number,y:number,r:number)=>/[×xX]/.test(sign)?`M${n(x-r)} ${n(y-r)}L${n(x+r)} ${n(y+r)}M${n(x+r)} ${n(y-r)}L${n(x-r)} ${n(y+r)}`:`M${n(x-r*1.2)} ${n(y)}H${n(x+r*1.2)}M${n(x)} ${n(y-r*1.2)}V${n(y+r*1.2)}`,stroke=`stroke="${c.fg}" stroke-opacity="${sign==='|'||sign==='&'?.45:.7}" stroke-width="${n(s*.003)}"`,ruled=sign==='|'||sign==='&';let art='',said='';
    if(row){const a=measure(both[0])*px,total=a+gap+measure(both[1])*px,x=cx-total/2;art=`<path d="${ruled?`M${n(x+a+gap/2)} ${n(cy-px*.62)}V${n(cy+px*.62)}`:mid(x+a+gap/2,cy,px*.2)}" ${stroke}/>`;said=text(both[0],x+a,cy+px*.35,px,{fill:c.fg,...wordy,anchor:'end'})+text(both[1],x+a+gap,cy+px*.35,px,{fill:c.fg,...wordy});}
    else{const g=Math.min(small*2.2,(y1-y0)*.17);art=`<path d="${ruled?`M${n(cx-s*.06)} ${n(cy)}H${n(cx+s*.06)}`:mid(cx,cy,small*.5)}" ${stroke}/>`;said=text(both[0],cx,cy-g,each[0],{fill:c.fg,...wordy,anchor:'middle'})+text(both[1],cx,cy+g+each[1]*.74,each[1],{fill:c.fg,...wordy,anchor:'middle'});}
    // On a background of its own, the signal style stays flat. The others get light in two corners.
    const near=contrast(p.brand.color,c.bg)<1.12,flat=!!p.ground&&p.brand.style==='signal',soft=p.ground?mix(c.bg,near?WHITE:p.brand.color,near?.16:signal?.7:.42):signal?mix(c.bg,c.fg===WHITE?NIGHT:WHITE,.14):mix(c.bg,p.brand.color,night?.3:.14);
    return svg(c.bg,flat?'':blur('b',s*.14),`${flat?'':`<g ${use('b')}><ellipse cx="${n(w*.14)}" cy="${n(h*.9)}" rx="${n(w*.34)}" ry="${n(h*.28)}" fill="${soft}"/><ellipse cx="${n(w*.9)}" cy="${n(h*.1)}" rx="${n(w*.3)}" ry="${n(h*.26)}" fill="${soft}"/></g>`}${art}`,(own?'':head())+layer('headline',said)+f.out);
  }
  if(p.layout==='halves'){
    // The frame in two, and each half holds one name. The brand keeps its color, the partner gets the background.
    // Side by side, or one above the other in a tall frame.
    const split=p.headline.split(/\s+[×xX+&|]\s+/),both=split.length===2&&split.includes(p.brand.name)?split:[p.brand.name,p.headline],own=both.indexOf(p.brand.name),back=p.ground??(signal?c.deep:c.bg),other=contrast(back,p.brand.color)<1.12?mix(back,inkOn(back),.16):back;
    const fill=both.map((_,i)=>i===own?p.brand.color:other),ink=fill.map(x=>contrast(x,WHITE)>=3?WHITE:INK),bw=sides?w/2:w,f=foot(ink[sides?0:1],{width:bw-m*1.5}),y1=f.y-small*1.6,room=sides?y1-top:Math.min(h/2-top,y1-h/2);
    if(room<small*3.4)return plain();
    const sets=both.map(b=>snug(b,bw*(sides?.74:.8),Math.min(room*.8,h*.3),wide?78:story?120:sides?76:104,1.08,3)),even=sets.every(x=>x.lines.length===1)?Math.min(...sets.map(x=>x.size)):0,mid=h/2+small*2<y1?h/2:(top+y1)/2;
    const at=(i:number)=>sides?{x:w/4+i*w/2,y:mid}:{x:cx,y:i?(h/2+Math.min(y1,h-(h/2-top)*.2))/2:(top+h/2)/2};
    const names=both.map((b,i)=>{const {x,y}=at(i),set=sets[i],size1=even||set.size,tall=(set.lines.length-1)*size1*1.08,high=Math.min(size1*1.5,room*.7);
      return i===own&&p.brand.mark&&letters?layer('brand',signature(p.brand.name,p.brand.mark,letters,{x,top:y-high/2,height:high,width:bw*.74,fill:ink[i],centered:true,id:'hf'+size})):layer(i===own?'brand':'headline',rows({...set,size:size1},x,y+tall/2+size1*.35,1.08,{fill:ink[i],...wordy,anchor:'middle'}));}).join('');
    return svg(fill[0],'',`<path d="${sides?`M${n(w/2)} 0H${w}V${h}H${n(w/2)}Z`:`M0 ${n(h/2)}H${w}V${h}H0Z`}" fill="${fill[1]}"/>`,names+f.out);
  }
  if(p.layout==='mesh'){
    // A soft gradient over the whole frame with one line on it. The middle stays calm so the words read.
    const pale=!signal&&!night,base=p.ground??(signal?p.brand.color:night?NIGHT:mix(p.brand.color,WHITE,.82)),ink=p.ground?c.fg:signal?bigInk(base):night?PAPER:INK,away=ink===INK?WHITE:NIGHT,f=foot(ink);
    const [a,b,d]=p.ground?[mix(base,p.brand.color,.86),mix(base,turn(p.brand.color,16),.72),mix(base,p.brand.color,.42)]:pale?[mix(p.brand.color,WHITE,.4),mix(turn(p.brand.color,32),WHITE,.5),WHITE]:signal?[mix(turn(p.brand.color,24),away,.25),mix(turn(p.brand.color,-30),away,.34),mix(p.brand.color,away,.6)]:[mix(p.brand.color,NIGHT,contrast(p.brand.color,NIGHT)>6?.35:.05),mix(turn(p.brand.color,28),NIGHT,contrast(p.brand.color,NIGHT)>6?.5:.25),mix(turn(p.brand.color,-22),NIGHT,.5)];
    const k=p.ground&&contrast(base,WHITE)>16.5?.78:1,spot=(x:number,y:number,rx:number,ry:number,fill:string,o=1)=>`<ellipse cx="${n(w*x)}" cy="${n(h*y)}" rx="${n(w*rx*(fill===base?1:k))}" ry="${n(h*ry*(fill===base?1:k))}" fill="${fill}" fill-opacity="${o}"/>`;
    return svg(base,blur('b',s*.13),`<g ${use('b')}>${spot(.02,.06,.42,.4,a)+spot(1,.2,.34,.5,b)+spot(.86,1.02,.46,.36,a)+spot(.12,1,.4,.3,d)+spot(left?.26:.5,.52,left?.44:.36,left?.34:.24,base,pale?.7:.82)+(pale?'':spot(.5,1,.32,.2,base,.75)+spot(.5,0,.16,.12,base,.7))}</g>`,head(ink)+middle(tw*(wide?.8:.94),roof,f.y-small*1.6,counts?(wide?250:story?380:320):wide?88:story?128:108,ink,{weight:600,lead:1.06}).out+f.out);
  }
  if(p.layout==='horizon'){
    // The lit edge of a planet, with the words in the dark above it.
    const bg=p.ground??(signal?mix(p.brand.color,NIGHT,.68):c.bg),ink=p.ground?c.fg:inkOn(bg),lit=contrast(p.brand.color,bg)<1.6?mix(p.brand.color,ink,.4):p.brand.color,core=mix(lit,WHITE,ink===INK?.35:.75),f=foot(ink),hy=Math.min(h*(wide?.66:story?.6:.64),f.y-small*(wide?2.4:3)),r=w*(wide?.92:1.05),ox=left&&wide?w*.92:cx,ring=(width:number,color:string,o:number,fx='')=>`<circle cx="${n(ox)}" cy="${n(hy+r)}" r="${n(r)}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-opacity="${o}" ${fx}/>`;
    if(hy<roof+s*.2)return plain();
    return svg(bg,blur('b',s*.075)+blur('d',s*.014)+`<linearGradient id="g${id}" x2="0" y2="1"><stop stop-color="${mix(bg,lit,.34)}"/><stop offset=".4" stop-color="${bg}"/></linearGradient>`,ring(s*.2,lit,.8,use('b'))+`<circle cx="${n(ox)}" cy="${n(hy+r)}" r="${n(r)}" fill="${bg}"/><path d="M0 ${n(hy)}H${w}V${h}H0Z" fill="${bg}" fill-opacity="0"/>`+ring(s*.03,lit,.95,use('d'))+ring(s*.0055,core,1),
      head(ink)+middle(tw*(wide?.8:.94),roof,hy-s*.085,counts?(wide?230:story?360:300):wide?78:story?118:98,ink,{weight:600,lead:1.06}).out+f.out);
  }
  if(p.layout==='dots'){
    // A field of dots that swells toward the top right and leaves the words alone.
    const f=foot(),step=s/22,tone=signal?mix(c.bg,c.fg,.5):hot,y1=f.y-small*1.6,u=under?snug(under,tw,small*5,small*1.8,1.12,2):undefined,g=snug(main,tw*(wide?.72:.94),Math.min((y1-roof)*(wide?.72:.5),y1-roof-small*1.9-(u?u.height+small*.9:0)),counts?(wide?240:340):wide?92:story?150:124,1,counts?1:4),base=y1-(u?u.height+small*.9:0)-g.size*.1,floor=base-g.size*(g.lines.length)-small*2.2;let art='';
    for(let j=0;(j+.5)*step<h;j++)for(let i=0;(i+.5)*step<w;i++){
      const x=(i+.5)*step,y=(j+.5)*step,a=x/w,b=1-y/h,v=Math.min(1,Math.max(0,(a*.95+b*.75-.62)*1.15+.2*Math.sin(a*7+b*5)))*Math.min(1,Math.max(0,(Math.max(floor-y,(a-(wide?.66:2))*h*.9))/(step*3)))*(y<top+small*2.4?Math.min(1,Math.max(0,(a-.42)/.3)):1);
      if(v>.09)art+=`<circle cx="${n(x)}" cy="${n(y)}" r="${n(step*.46*v)}"/>`;
    }
    return svg(c.bg,'',`<g fill="${tone}">${art}</g>`,head()+layer('label',text(label,m,base-(g.lines.length-1)*g.size-g.size*.8-small*.7,one(label,tw,small),{fill:c.fg,weight:700}))+layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,1,{fill:c.fg,...wordy}))+(u?layer('headline',rows(u,m,y1,1.12,{fill:c.fg,weight:700,track:-.02})):'')+f.out);
  }
  if(p.layout==='stack'){
    // The message at the top left and a pile of slabs at the right, drawn from the same angle an icon would be.
    const most=s*(wide?.31:story?.38:.34),col=wide?w-m*2.2-most*2:tw,o=opening(col,wide?foot(c.fg,{width:w-m*2.6-most*2}).y-roof-small:story?h*.22:h*.26,wide?70:story?108:92,wide?5:3),low=story?foot().y-small*2:wide?h*.9:bottom,a=Math.min(most,(low-(wide?h*.1:o.y+small*.8))/2.285),f=foot(c.fg,{width:story?tw:w-m*2.6-a*2}),b=a*.56,d=a*.16,e=a*.335,k=4,x=story?cx:w-m*.8-a,y=low-b-d;
    const tones=signal?[c.fg,mix(c.bg,c.fg,.62),mix(c.bg,c.fg,.38)]:[mix(hot,WHITE,.3),hot,mix(hot,NIGHT,.38)];
    const slab=(i:number)=>{const cy=y-i*e,lift=i===k-1?0:.1*(k-1-i),dim=(t:string)=>mix(t,signal||night?c.bg:INK,lift);return `<path d="M${n(x-a)} ${n(cy)}L${n(x)} ${n(cy+b)}V${n(cy+b+d)}L${n(x-a)} ${n(cy+d)}Z" fill="${dim(tones[1])}"/><path d="M${n(x+a)} ${n(cy)}L${n(x)} ${n(cy+b)}V${n(cy+b+d)}L${n(x+a)} ${n(cy+d)}Z" fill="${dim(tones[2])}"/><path d="M${n(x)} ${n(cy-b)}L${n(x+a)} ${n(cy)}L${n(x)} ${n(cy+b)}L${n(x-a)} ${n(cy)}Z" fill="${dim(tones[0])}"/>`;};
    return svg(c.bg,'',Array.from({length:k},(_,i)=>slab(i)).join(''),head()+o.out+f.out);
  }

  if(p.layout==='rays'){
    const light=contrast(c.bg,WHITE)<3,near=contrast(p.brand.color,c.bg)<1.3,beam=near?mix(c.bg,light?WHITE:c.fg,light?.9:.45):light?p.brand.color:c.accent,f=foot();
    const art=Array.from({length:23},(_,i)=>{const a=(i-11)/11,x=cx+a*w*.92,wd=w*(.012+.02*((i*7)%5)/4);return `<path d="M${n(cx+a*w*.1)} ${n(-h*.05)}L${n(x-wd)} ${n(h*1.05)}H${n(x+wd)}Z" fill="${beam}" fill-opacity="${n((light?.1:.16)+.22*((i*5)%7)/6)}"/>`;}).join('');
    return svg(c.bg,blur('b',s*.006)+`<linearGradient id="g${id}" x2="0" y2="1"><stop stop-color="${c.bg}"/><stop offset=".5" stop-color="${c.bg}" stop-opacity=".72"/><stop offset="1" stop-color="${c.bg}" stop-opacity=".15"/></linearGradient>`,
      `<g ${use('b')}>${art}</g><rect width="${w}" height="${h}" fill="url(#g${id})"/>`,head()+middle(tw,roof,f.y-small*2,wide?230:story?330:300,c.fg,{label:false}).out+f.out);
  }
  if(p.layout==='glow'){
    const core=p.brand.color,fg=bigInk(core),edge=p.ground??(p.brand.style==='night'?NIGHT:p.brand.style==='signal'?mix(core,WHITE,.62):mix(core,p.brand.style==='paper'?PAPER:WHITE,.8)),out=inkOn(edge),f=foot(out);
    const y0=roof,y1=f.y-small*1.8,steps=9;
    const art=Array.from({length:steps},(_,i)=>{const t=i/(steps-1),x=w*(.02+.15*t),y=y0+(y1-y0)*(.0+.13*t)-s*.06*(1-t),hh=(y1-y0)*(1-.26*t)+s*.12*(1-t);return `<rect x="${n(x)}" y="${n(y)}" width="${n(w-x*2)}" height="${n(hh)}" rx="${n(s*(.16-.07*t))}" fill="${mix(edge,core,t**1.3)}"/>`;}).join('');
    return svg(edge,blur('b',s*.016),`<g ${use('b')}>${art}</g>`,head(out)+middle(w*.58,y0+(y1-y0)*.17,y1-(y1-y0)*.17,wide?104:story?150:128,fg).out+f.out);
  }
  if(p.layout==='contour'){
    const f=foot(),peaks=[[.18,.2,1.1],[.86,.36,1.3],[.4,.94,1.2]];
    const art=peaks.map(([px,py,k],j)=>Array.from({length:9},(_,i)=>{
      const r=s*k*(.06+i*.062);
      return '<path d="'+Array.from({length:73},(_,a)=>{const t=a/72*2*PI,rr=r*(1+.13*Math.sin(3*t+j*2+i*.16)+.07*Math.sin(5*t+j+i*.1)+.04*Math.cos(2*t));return (a?'L':'M')+n(w*px+rr*Math.cos(t))+' '+n(h*py+rr*.82*Math.sin(t));}).join('')+'Z"/>';
    }).join('')).join('');
    return svg(c.bg,`<radialGradient id="g${id}"><stop stop-color="${c.bg}"/><stop offset=".55" stop-color="${c.bg}" stop-opacity=".9"/><stop offset="1" stop-color="${c.bg}" stop-opacity="0"/></radialGradient><linearGradient id="f${id}" x2="0" y2="${n(small*2.5/h)}"><stop stop-color="${c.bg}" stop-opacity="0"/><stop offset="1" stop-color="${c.bg}" stop-opacity=".88"/></linearGradient>`,
      `<g fill="none" stroke="${c.accent}" stroke-width="${n(s*.0022)}" stroke-opacity=".55">${art}</g><ellipse cx="${n(left?w*.3:cx)}" cy="${n((roof+f.y)/2)}" rx="${n(w*.52)}" ry="${n(h*.36)}" fill="url(#g${id})"/><rect y="${n(f.y-small*2.5)}" width="${w}" height="${n(h)}" fill="url(#f${id})"/>`,
      head()+middle(tw*.86,roof,f.y-small*1.6,wide?100:story?140:122).out+f.out);
  }
  if(p.layout==='neon'){
    const bg=p.ground??(signal||night?mix(p.brand.color,NIGHT,.82):c.bg),fg=inkOn(bg),tube=contrast(p.brand.color,bg)<2?mix(p.brand.color,WHITE,.35):p.brand.color,f=foot(fg);
    const y0=roof+small*.4,y1=f.y-small*1.8,x0=w*(wide?.17:.11),x1=w-x0,r=s*.06,g=s*.035;
    const lines=`<rect x="${n(x0)}" y="${n(y0)}" width="${n(x1-x0)}" height="${n(y1-y0)}" rx="${n(r)}"/>`+[[x0-g,-9,x0-g,y0-r],[x0-g,y1+r,x0-g,h+9],[x1+g,-9,x1+g,y0-r],[x1+g,y1+r,x1+g,h+9],[-9,y0-g,x0-g-r*.6,y0-g],[x1+g+r*.6,y0-g,w+9,y0-g],[-9,y1+g,x0-g-r*.6,y1+g],[x1+g+r*.6,y1+g,w+9,y1+g]].map(([a,b,d,e])=>`<path d="M${n(a)} ${n(b)}L${n(d)} ${n(e)}"/>`).join('');
    const tone=(width:number,color:string,o:number,fx='')=>`<g fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-opacity="${o}" ${fx}>${lines}</g>`;
    return svg(bg,blur('b',s*.028)+blur('d',s*.008),tone(s*.05,tube,.75,use('b'))+tone(s*.018,tube,1,use('d'))+tone(s*.005,mix(tube,WHITE,fg===WHITE?.75:.25),1),
      head(fg)+middle(x1-x0-s*.14,y0+small,y1-small,wide?92:story?132:112,fg).out+f.out);
  }
  if(p.layout==='giant'){
    const f=foot(),bars=p.ground?0:6,tint=mix(c.bg,p.brand.style==='signal'?(c.fg===WHITE?INK:WHITE):p.brand.color,p.brand.style==='signal'?.24:.34);
    const art=Array.from({length:bars},(_,i)=>`<rect x="${n(w/bars*i)}" width="${n(w/bars+.5)}" height="${h}" fill="url(#g${id})"/>`).join('');
    const y0=roof,y1=f.y-small*1.5,u=under?fit(under,tw,small*5,small*1.8,1.12,2):undefined,g=fit(main,tw,y1-y0-(u?u.height+small:0),counts?560:wide?230:story?330:270,.92,counts?1:5);
    const base=y1-(u?u.height+small*.9:0)-g.size*.04;
    return svg(c.bg,`<linearGradient id="g${id}"><stop stop-color="${tint}"/><stop offset="1" stop-color="${c.bg}"/></linearGradient>`,art,
      head()+layer(counts?'figure':'headline',rows(g,left?m-g.size*.04:cx,base,.92,{fill:c.fg,font,weight:serif?400:700,anchor,track:-.045}))+(u?layer('headline',rows(u,ax,y1,1.12,{fill:c.fg,weight:700,anchor,track:-.02})):'')+f.out);
  }
  if(p.layout==='cursor'){
    const f=foot(),step=s/22,tag=signal?c.fg:c.accent;
    const pad=small*1.1,y0=roof+pad,y1=f.y-small*3.6,u=under?' '+under:'',g=fit(counts?main+u:main,tw-pad*2,y1-y0-pad*2,wide?104:story?150:128,1.04,5);
    const bw=Math.max(...g.lines.map(l=>measure(l)))*g.size*.97+pad*2,bh=g.height+pad*2,by=y0+(y1-y0-bh)/2,hs=s*.013;
    const box=`<rect x="${m}" y="${n(by)}" width="${n(bw)}" height="${n(bh)}" fill="none" stroke="${tag}" stroke-width="${n(s*.003)}"/>`+[[m,by],[m+bw,by],[m,by+bh],[m+bw,by+bh]].map(([x,y])=>`<rect x="${n(x-hs/2)}" y="${n(y-hs/2)}" width="${n(hs)}" height="${n(hs)}" fill="${c.bg}" stroke="${tag}" stroke-width="${n(s*.003)}"/>`).join('');
    const ts=one(label,tw*.5,small*.9),tx=Math.min(m+bw-pad,w-m-measure(label)*ts-small*2.4),ty=by+bh+small*.35,q=small*1.15;
    const pointer=`<path d="M${n(tx)} ${n(ty)}l${n(q*.32)} ${n(q*1.05)}l${n(q*.24)} ${n(-q*.44)}l${n(q*.5)} ${n(-q*.1)}z" fill="${tag}"/><rect x="${n(tx+q*.85)}" y="${n(ty+q*.8)}" width="${n(measure(label)*ts+small*1.1)}" height="${n(small*1.75)}" rx="${n(small*.4)}" fill="${tag}"/>`;
    return svg(c.bg,`<pattern id="g${id}" width="${n(step)}" height="${n(step)}" patternUnits="userSpaceOnUse"><circle cx="${n(step/2)}" cy="${n(step/2)}" r="${n(s*.0018)}" fill="${c.fg}" fill-opacity=".3"/></pattern>`,`<rect width="${w}" height="${h}" fill="url(#g${id})"/>${box}${pointer}`,head()+layer('headline',rows(g,m+pad,by+pad+g.height-g.size*.25,1.04,{fill:c.fg,font,weight:serif?400:700,track:-.035}))+layer('label',text(label,tx+q*.85+small*.5,ty+q*.8+small*1.2,ts,{fill:inkOn(tag),weight:700}))+f.out);
  }
  if(p.layout==='pair'){
    const f=foot(),names=p.headline.split(/\s+[×xX+&]\s+/),both=names.length===2?names:[p.brand.name,p.headline],plus=/\s\+\s/.test(p.headline),t=s*(wide?.3:.27),gap=s*.15,ht=fit(p.headline,tw,small*4.4,small*2,1.1,2);
    const y0=roof,y1=f.y-small*1.6,total=t+small*2+ht.height,ty=y0+(y1-y0-total)/2,tiles=[signal?c.fg:p.brand.color,signal?c.deep:c.fg],own=!p.brand.mark&&both.includes(p.brand.name);
    // Too much to say for two tiles and a line: the plain layout has room for it.
    if(total>y1-y0)return plain();
    const art=both.map((name,i)=>{const x=i?cx+gap/2:cx-gap/2-t,letter=Array.from(name.trim())[0]??'';return `<rect x="${n(x)}" y="${n(ty)}" width="${n(t)}" height="${n(t)}" rx="${n(t*.23)}" fill="${tiles[i]}"/>`+text(letter,x+t/2,ty+t*.5+t*.2,t*.56,{fill:inkOn(tiles[i]),weight:700,anchor:'middle'});}).join('');
    const a=s*.02,yy=ty+t/2;
    return svg(c.bg,`<radialGradient id="g${id}"><stop stop-color="${c.deep}"/><stop offset="1" stop-color="${c.bg}"/></radialGradient>`,`<rect width="${w}" height="${h}" fill="url(#g${id})"/>${art}<path d="${plus?`M${n(cx-a*1.2)} ${n(yy)}H${n(cx+a*1.2)}M${n(cx)} ${n(yy-a*1.2)}V${n(yy+a*1.2)}`:`M${n(cx-a)} ${n(yy-a)}L${n(cx+a)} ${n(yy+a)}M${n(cx+a)} ${n(yy-a)}L${n(cx-a)} ${n(yy+a)}`}" stroke="${c.fg}" stroke-width="${n(s*.006)}"/>`,
      (own?'':head())+layer('headline',rows(ht,cx,ty+total-ht.size*.2,1.1,{fill:c.fg,font,weight:serif?400:700,anchor,track:-.02}))+f.out);
  }
  if(p.layout==='poster'){
    const f=foot(),r=s*.145,bx=w-m-r*.82,by=top+r*.75,ls=fit(label,r*1.25,r*.8,small*1.05,1.1,3),burst=signal?c.fg:c.accent;
    const star='M'+Array.from({length:40},(_,i)=>{const a=i/40*2*PI-.2,rr=i%2?r*.83:r;return n(bx+rr*Math.cos(a))+' '+n(by+rr*Math.sin(a));}).join('L')+'Z';
    const y0=top+r*(wide?1.2:1.95),y1=f.y-small*1.9,u=under?fit(under,tw,small*5,small*1.9,1.1,2):undefined,g=fit(main,wide&&!counts?tw*.97:tw,y1-y0-(u?u.height+small:0),counts?520:wide?200:story?300:240,.94,counts?1:5),base=y1-(u?u.height+small*.9:0)-g.size*.16;
    return svg(c.bg,'',`<path d="${star}" fill="${burst}"/><path d="M${m} ${n(f.y-small*1.25)}H${w-m}" stroke="${c.fg}" stroke-width="${n(s*.005)}"/>`,
      head()+layer('label',`<g transform="rotate(-9 ${n(bx)} ${n(by)})">${rows(ls,bx,by+ls.height/2-ls.size*.28,1.1,{fill:inkOn(burst),weight:700,anchor:'middle'})}</g>`)+layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.94,{fill:c.fg,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.1,{fill:c.fg,weight:700,track:-.02})):'')+f.out);
  }
  if(p.layout==='labels'){
    // Each line of the headline is its own label strip, with a small tag above and two corner brackets.
    const f=foot(),strip=signal?c.fg:c.accent,ink=inkOn(strip),shade=mix(strip,INK,.78),line=counts&&under?`${main} ${under}`:main;
    const y0=roof+small*2.8,y1=f.y-small*1.6,g=fit(line,tw*.78,(y1-y0)*.72,wide?92:story?132:112,1.5,4),padX=g.size*.38,bh=g.size*1.26,gap=g.size*.24,total=g.lines.length*bh+(g.lines.length-1)*gap,first=y0+(y1-y0-total)/2,drop=s*.009;
    const strips=g.lines.map((l,i)=>{const bw=measure(l)*g.size+padX*2;return {l,bw,x:cx-bw/2+(g.lines.length>1?(i%2?1:-1)*s*.016:0),y:first+i*(bh+gap)};});
    const ts=one(label,tw*.5,small),tagW=measure(label)*ts+small*1.3,tagY=first-small*2.7,k=s*.1,t=s*.02,e=m*.5;
    const art=`<g fill="none" stroke="${signal?c.deep:c.accent}" stroke-width="${n(t)}"><path d="M${n(w-e-k)} ${n(e)}H${n(w-e)}V${n(e+k)}"/><path d="M${n(e)} ${n(h-e-k)}V${n(h-e)}H${n(e+k)}"/></g>`+
      strips.map(({x,y,bw})=>`<rect x="${n(x+drop)}" y="${n(y+drop)}" width="${n(bw)}" height="${n(bh)}" fill="${shade}"/><rect x="${n(x)}" y="${n(y)}" width="${n(bw)}" height="${n(bh)}" fill="${strip}"/>`).join('')+
      `<rect x="${n(cx-tagW/2)}" y="${n(tagY)}" width="${n(tagW)}" height="${n(small*1.8)}" fill="${c.bg}" stroke="${c.fg}" stroke-width="${n(s*.004)}"/>`;
    return svg(c.bg,'',art,head()+layer('label',text(label,cx,tagY+small*1.22,ts,{fill:c.fg,weight:700,anchor:'middle'}))+
      layer(counts?'figure':'headline',strips.map(({l,x,y,bw})=>text(l,x+bw/2,y+bh/2+g.size*.36,g.size,{fill:ink,font,weight:serif?400:700,anchor:'middle',track:-.02})).join(''))+f.out);
  }
  if(p.layout==='blocks'){
    // Color blocks lock together. The message gets the dark one, the quiet text gets a strip at the foot.
    const main0=p.ground??INK,on=p.ground?c.fg:WHITE,stripBg=p.brand.style==='night'?mix(p.ground&&c.fg===WHITE?p.ground:NIGHT,WHITE,.1):p.brand.style==='paper'?PAPER:WHITE,f=foot(inkOn(stripBg)),stripTop=Math.min(f.y-small*1.5,h*.84),tone=mix(p.brand.color,WHITE,.62),hot=contrast(p.brand.color,main0)<(p.ground?1.15:1.6)?p.ground&&c.fg===INK?mix(main0,WHITE,.75):mix(p.brand.color,WHITE,.3):p.brand.color;
    const split=wide?w*.62:w,band=wide?0:s*.2,mainBottom=stripTop-band,width=wide?split-m*1.7:tw,y0=roof,y1=mainBottom-small*1.3;
    const u=under?fit(under,width,small*5,small*1.8,1.12,2):undefined,g=fit(main,width,y1-y0-small*2.2-(u?u.height+small:0),counts?420:wide?150:story?230:190,.98,counts?1:5),base=y1-(u?u.height+small*.9:0)-g.size*.08;
    const right=wide?{x:split,y:0,w:w-split,h:stripTop}:{x:0,y:mainBottom,w,h:band},bx=wide?right.x:right.x,bw=wide?right.w:right.w*.62,bhh=wide?right.h*.6:right.h;
    const art=`<rect width="${n(split)}" height="${n(mainBottom)}" fill="${main0}"/><rect x="${n(bx)}" y="${n(right.y)}" width="${n(bw)}" height="${n(bhh)}" fill="${hot}"/>`+
      `<circle cx="${n(bx+bw)}" cy="${n(right.y+bhh)}" r="${n(Math.min(bw,bhh)*.72)}" fill="${tone}" clip-path="url(#k${id})"/>`+
      (wide?`<rect x="${n(right.x)}" y="${n(right.h*.6)}" width="${n(right.w)}" height="${n(right.h*.4)}" fill="${tone}"/><circle cx="${n(right.x+right.w*.5)}" cy="${n(right.h*.8)}" r="${n(right.h*.11)}" fill="${hot}"/>`:`<rect x="${n(bw)}" y="${n(right.y)}" width="${n(w-bw)}" height="${n(band)}" fill="${tone}"/><circle cx="${n(bw+(w-bw)/2)}" cy="${n(right.y+band/2)}" r="${n(band*.26)}" fill="${hot}"/>`)+
      `<rect y="${n(stripTop)}" width="${w}" height="${n(h-stripTop)}" fill="${stripBg}"/>`;
    return svg(main0,`<clipPath id="k${id}"><rect x="${n(bx)}" y="${n(right.y)}" width="${n(bw)}" height="${n(bhh)}"/></clipPath>`,art,
      layer('brand',brandHead(p,size,letters,{x:m,top,small,width,fill:on,fallback:text(p.brand.name,m,top+small*.8,one(p.brand.name,width,small*1.16),{fill:on,weight:700,track:-.02})}))+
      layer('label',text(label,m,base-(g.lines.length-1)*g.size*.98-g.size*.8-small*.7,one(label,width,small),{fill:p.ground?on:mix(hot,WHITE,.35),weight:700}))+
      layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.98,{fill:on,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.12,{fill:on,weight:700,track:-.02})):'')+f.out);
  }
  if(p.layout==='card'){
    // One white card with the whole message, over a soft room of color.
    const gray=(x:string)=>{const v=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));return Math.max(...v)-Math.min(...v)<26;},face=p.ground&&shade?mix(c.bg,NIGHT,.9):WHITE,on=face===WHITE?INK:WHITE;
    const base=p.ground??(p.brand.style==='night'?NIGHT:p.brand.style==='signal'?mix(p.brand.color,NIGHT,.38):mix(p.brand.color,p.brand.style==='paper'?PAPER:WHITE,.72)),out=p.ground?c.fg:inkOn(base),f=foot(out);
    const y0=roof+small*.6,y1=f.y-small*1.7,cw=Math.min(tw*.8,s*(wide?.92:.7)),ch=Math.min(y1-y0,s*(wide?.56:.66)),cy0=y0+(y1-y0-ch)/2,x=cx-cw/2,ts=one(label,cw*.6,small*.82),pw=measure(label)*ts+small*1.5,py=cy0+ch-small*3;
    const art=`<g ${use('b')}><ellipse cx="${n(w*.2)}" cy="${n(h*.3)}" rx="${n(w*.42)}" ry="${n(h*.3)}" fill="${p.ground?mix(base,p.brand.color,gray(p.brand.color)?0:.4):mix(p.brand.color,WHITE,.25)}" fill-opacity=".8"/><ellipse cx="${n(w*.85)}" cy="${n(h*.72)}" rx="${n(w*.4)}" ry="${n(h*.34)}" fill="${p.ground?mix(base,turn(p.brand.color,18),gray(p.brand.color)?0:.3):out===INK?mix(p.brand.color,WHITE,.5):mix(p.brand.color,NIGHT,.25)}" fill-opacity=".8"/></g>`+
      `<rect x="${n(x)}" y="${n(cy0+s*.012)}" width="${n(cw)}" height="${n(ch)}" rx="${n(s*.03)}" fill="${NIGHT}" fill-opacity=".22"/><rect x="${n(x)}" y="${n(cy0)}" width="${n(cw)}" height="${n(ch)}" rx="${n(s*.03)}" fill="${face}"${contrast(face,base)<1.2?` stroke="${on}" stroke-opacity=".14" stroke-width="${n(s*.0025)}"`:''}/>`+
      `<rect x="${n(cx-pw/2)}" y="${n(py)}" width="${n(pw)}" height="${n(small*1.7)}" rx="${n(small*.85)}" fill="none" stroke="${on}" stroke-width="${n(s*.004)}"/>`;
    return svg(base,blur('b',s*.09),art,head(out)+middle(cw-small*3,cy0+small*1.1,py-small*.7,wide?76:story?108:92,on,{label:false}).out+layer('label',text(label,cx,py+small*1.18,ts,{fill:on,weight:700,anchor:'middle'}))+f.out);
  }
  if(p.layout==='ledger'){
    // A big figure on one side, names in ruled cells on the other.
    const rule=(x1:number,y1:number,x2:number,y2:number)=>`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${c.fg}" stroke-opacity=".28" stroke-width="${n(s*.0028)}"/>`;
    const items=p.points??[],splitX=wide&&items.length?w*.58:w,lw=splitX-m*(wide&&items.length?1.6:2);
    let y=bottom,quiet='',art='',cells='';
    if(p.brand.url){quiet+=layer('url',text(p.brand.url,m,y,one(p.brand.url,lw,small*.84),{fill:c.fg,weight:700}));y-=small*1.75;}
    if(items.length&&wide){
      const cell=(h-m*2)/Math.max(items.length,2),cwid=w-splitX-m*1.6;
      art+=rule(splitX,m,splitX,h-m)+items.map((_,i)=>i?rule(splitX,m+i*cell,w-m,m+i*cell):'').join('');
      cells=items.map((item,i)=>text(item,splitX+m*.6,m+i*cell+cell/2+small*.4,one(item,cwid,small*1.15),{fill:c.fg,weight:700})).join('');
    }else if(items.length){
      const per=2,rowsN=Math.ceil(items.length/per),cell=small*2.9,topY=y-rowsN*cell+small*.4,cwid=tw/per-small;
      art+=Array.from({length:rowsN+1},(_,r)=>rule(m,topY+r*cell-small*.4,w-m,topY+r*cell-small*.4)).join('')+(items.length>1?rule(cx,topY-small*.4,cx,topY+rowsN*cell-small*.4):'');
      cells=items.map((item,i)=>text(item,m+(i%per)*(tw/per)+(i%per?small*.6:0),topY+Math.floor(i/per)*cell+cell/2+small*.02,one(item,cwid,small*1.1),{fill:c.fg,weight:700})).join('');
      y=topY-small*1.5;
    }
    if(p.detail){const d=fit(p.detail,Math.min(lw,small*26),small*4,small,1.32,3);quiet+=layer('detail',rows(d,m,y,1.32,{fill:c.fg}));y-=d.height+small*.5;}
    if(!items.length)art+=rule(m,y-small*.3,w-m,y-small*.3);
    const y1=y-small*1.2,u=under?fit(under,lw,small*5,small*1.9,1.12,2):undefined,g=fit(main,lw,y1-roof-small*2.2-(u?u.height+small:0),counts?480:wide?170:story?250:210,.96,counts?1:5),base=y1-(u?u.height+small*.9:0)-g.size*.1;
    return svg(c.bg,'',art,layer('brand',brandHead(p,size,letters,{x:m,top,small,width:lw,fill:c.fg,fallback:text(p.brand.name,m,top+small*.8,one(p.brand.name,lw,small*1.16),{fill:c.fg,weight:700,track:-.02})}))+
      layer('label',text(label,m,base-(g.lines.length-1)*g.size*.96-g.size*.8-small*.7,one(label,lw,small),{fill:tag,weight:700}))+
      layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.96,{fill:c.fg,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.12,{fill:c.fg,weight:700,track:-.02})):'')+(cells?layer('points',cells):'')+quiet);
  }
  // spot: one small lit control in an empty frame
  const dark=p.ground??(signal?mix(p.brand.color,NIGHT,.8):c.bg),fg=p.ground?c.fg:inkOn(dark),f=foot(fg),glow=contrast(p.brand.color,dark)<2.2?mix(p.brand.color,fg,.4):p.brand.color;
  const line=counts?`${p.figure} ${p.headline}`:p.headline,pad=small*1.5,g=fit(line,tw*.82-pad*2,small*6.5,small*1.75,1.2,3),pw=Math.max(...g.lines.map(l=>measure(l)))*g.size+pad*2,ph=g.height+pad*1.5,y=(roof+f.y-small)/2-ph/2,x=cx-pw/2,rx=Math.min(ph/2,small*1.9),pill=p.ground?shade?plate(.07):WHITE:mix(dark,fg,.07),said=p.ground?inkOn(pill):fg;
  if(y-small*2<top+small*1.3)return plain(); // the label would run into the brand name
  return svg(dark,blur('b',s*.07)+`<linearGradient id="g${id}"><stop stop-color="${glow}" stop-opacity=".15"/><stop offset=".5" stop-color="${mix(glow,fg,.35)}"/><stop offset="1" stop-color="${glow}" stop-opacity=".15"/></linearGradient>`,
    `<ellipse cx="${cx}" cy="${n(y+ph)}" rx="${n(pw*.46)}" ry="${n(ph*.55)}" fill="${glow}" fill-opacity=".6" ${use('b')}/><rect x="${n(x)}" y="${n(y)}" width="${n(pw)}" height="${n(ph)}" rx="${n(rx)}" fill="${pill}" stroke="url(#g${id})" stroke-width="${n(s*.0035)}"/>`,
    head(fg)+layer('label',text(label,cx,y-small*1.2,one(label,tw,small*.95),{fill:fg,weight:700,anchor}))+layer('headline',rows(g,cx,y+ph/2+g.height/2-g.size*.32,1.2,{fill:said,font,weight:serif?400:500,anchor,track:-.02}))+f.out);
}
