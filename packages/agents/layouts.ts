import {INK,NIGHT,PAPER,WHITE,brandHead,contrast,escape,fit,inkOn,measure,mix,n,FRAMES,LABELS,type Post,type Size} from './posts';
import type {Face} from './marks';

// Full-frame layouts. Each takes the structure of a kind of post that works well on X and draws it from scratch
// with the user's words and color: no borrowed artwork, logo, photo or copy.
const SANS="'Helvetica Neue',Helvetica,Arial,sans-serif",SERIF="'Times New Roman',Times,serif";
type Set={size:number;lines:string[]};
type Style={fill:string;weight?:number;font?:string;anchor?:'start'|'middle';track?:number};
const PI=Math.PI;

// Large type reads well in white at a lower ratio than small type does.
const bigInk=(bg:string)=>contrast(bg,WHITE)>=3.6?WHITE:inkOn(bg);
function scheme({color,style}:Post['brand']){
  if(style==='signal'){const fg=inkOn(color);return {bg:color,fg,accent:mix(color,fg,.45),deep:mix(color,fg===WHITE?INK:WHITE,.35)};}
  const bg=style==='night'?NIGHT:style==='paper'?PAPER:WHITE,fg=style==='night'?PAPER:INK;
  return {bg,fg,accent:style==='night'?mix(color,WHITE,.18):color,deep:mix(bg,color,.16)};
}

export function compose(p:Post,size:Size,letters?:Face){
  const [w,h]=FRAMES[size],wide=size==='wide',story=size==='story',s=Math.min(w,h),c=scheme(p.brand),cx=w/2;
  const m=wide?64:72,small=wide?25:story?38:31,top=story?250:m,bottom=story?h-260:h-m,tw=w-m*2,id=p.layout+size;
  const counts=!!p.figure&&(p.kind==='funding'||p.kind==='metric'),serif=p.brand.style==='paper'||p.layout==='rays'&&counts,font=serif?SERIF:SANS;
  const label=(p.label||LABELS[p.kind])+(p.figure&&!counts?'  '+p.figure:'');
  const main=counts?p.figure!:p.headline,under=counts?p.headline:undefined;
  const text=(value:string,x:number,y:number,px:number,o:Style)=>`<text x="${n(x)}" y="${n(y)}" font-family="${o.font||SANS}" font-size="${n(px)}" font-weight="${o.weight||400}" fill="${o.fill}"${o.track?` letter-spacing="${n(o.track*px)}"`:''}${o.anchor==='middle'?' text-anchor="middle"':''}>${escape(value)}</text>`;
  const one=(value:string,width:number,px:number)=>Math.min(px,width/measure(value));
  const rows=(f:Set,x:number,base:number,leading:number,o:Style)=>f.lines.map((l,i)=>text(l,x,base-(f.lines.length-1-i)*f.size*leading,f.size,o)).join('');
  const layer=(name:string,markup:string)=>`<g id="${size}-${name}">${markup}</g>`;
  const left=['giant','poster','cursor','blocks','ledger'].includes(p.layout!),ax=left?m:cx,anchor=left?'start' as const:'middle' as const;

  // The quiet text at the foot of every layout. Returns where the main area may end.
  function foot(fg=c.fg){
    let y=bottom,out='';
    if(p.brand.url){out+=layer('url',text(p.brand.url,ax,y,one(p.brand.url,tw,small*.84),{fill:fg,weight:700,anchor}));y-=small*1.75;}
    if(p.points){const gap=small*1.5;out+=layer('points',[...p.points].reverse().map((item,i)=>text(item,ax,y-i*gap,one(item,tw,small),{fill:fg,weight:700,anchor})).join(''));y-=gap*p.points.length+small*.2;}
    if(p.detail){const d=fit(p.detail,left?Math.min(tw,small*26):Math.min(tw,small*24),small*4,small,1.32,3);out+=layer('detail',rows(d,ax,y,1.32,{fill:fg,anchor}));y-=d.height+small*.4;}
    return {out,y};
  }
  const head=(fg=c.fg)=>layer('brand',brandHead(p,size,letters,{x:ax,top,small,width:p.layout==='poster'?tw-s*.3:tw,fill:fg,centered:!left,fallback:text(p.brand.name,ax,top+small*.8,one(p.brand.name,tw,small*1.16),{fill:fg,weight:700,anchor,track:-.02})}));
  // Label, main line and the line under it, centered as one block between roof and floor.
  function middle(width:number,roof:number,floor:number,max:number,fg=c.fg,o:{label?:boolean;lead?:number;weight?:number}={}){
    const lead=o.lead??1.02,lh=o.label===false?0:small*2,room=floor-roof-lh;
    const u=under?fit(under,Math.min(width,small*22),room*.34,small*1.7,1.14,3):undefined,uh=u?u.height+small*.9:0;
    const f=fit(main,width,room-uh,max,lead,counts?1:4),total=lh+f.height+uh;
    let y=roof+(floor-roof-total)/2,out='';
    if(lh){out+=layer('label',text(label,ax,y+small,one(label,width,small),{fill:fg,weight:700,anchor}));y+=lh;}
    const base=y+f.height-f.size*(lead-.78)*.9;
    out+=layer(counts?'figure':'headline',rows(f,ax,base,lead,{fill:fg,font,weight:o.weight??(serif?400:700),anchor,track:serif?-.02:-.04}));
    if(u)out+=layer('headline',rows(u,ax,y+f.height+uh-small*.1,1.14,{fill:fg,font,weight:serif?400:700,anchor,track:-.015}));
    return {out,top:y-lh,bottom:y+f.height+uh};
  }
  const svg=(bg:string,defs:string,art:string,words:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}<clipPath id="c${id}"><path d="M0 0H${w}V${h}H0Z"/></clipPath></defs><rect width="${w}" height="${h}" fill="${bg}"/><g id="${size}-art" clip-path="url(#c${id})">${art}</g>${words}</svg>`;
  const blur=(name:string,by:number)=>`<filter id="${name}${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${n(by)}"/></filter>`;
  const use=(name:string)=>`filter="url(#${name}${id})"`;
  const roof=top+small*2.4;

  if(p.layout==='rays'){
    const light=contrast(c.bg,WHITE)<3,beam=light?p.brand.color:c.accent,f=foot();
    const art=Array.from({length:23},(_,i)=>{const a=(i-11)/11,x=cx+a*w*.92,wd=w*(.012+.02*((i*7)%5)/4);return `<path d="M${n(cx+a*w*.1)} ${n(-h*.05)}L${n(x-wd)} ${n(h*1.05)}H${n(x+wd)}Z" fill="${beam}" fill-opacity="${n((light?.1:.16)+.22*((i*5)%7)/6)}"/>`;}).join('');
    return svg(c.bg,blur('b',s*.006)+`<linearGradient id="g${id}" x2="0" y2="1"><stop stop-color="${c.bg}"/><stop offset=".5" stop-color="${c.bg}" stop-opacity=".72"/><stop offset="1" stop-color="${c.bg}" stop-opacity=".15"/></linearGradient>`,
      `<g ${use('b')}>${art}</g><rect width="${w}" height="${h}" fill="url(#g${id})"/>`,head()+middle(tw,roof,f.y-small*2,wide?230:story?330:300,c.fg,{label:false}).out+f.out);
  }
  if(p.layout==='glow'){
    const core=p.brand.color,fg=bigInk(core),edge=p.brand.style==='night'?NIGHT:p.brand.style==='signal'?mix(core,WHITE,.62):mix(core,p.brand.style==='paper'?PAPER:WHITE,.8),out=inkOn(edge),f=foot(out);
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
      `<g fill="none" stroke="${c.accent}" stroke-width="${n(s*.0022)}" stroke-opacity=".55">${art}</g><ellipse cx="${cx}" cy="${n((roof+f.y)/2)}" rx="${n(w*.52)}" ry="${n(h*.36)}" fill="url(#g${id})"/><rect y="${n(f.y-small*2.5)}" width="${w}" height="${n(h)}" fill="url(#f${id})"/>`,
      head()+middle(tw*.86,roof,f.y-small*1.6,wide?100:story?140:122).out+f.out);
  }
  if(p.layout==='neon'){
    const bg=p.brand.style==='signal'||p.brand.style==='night'?mix(p.brand.color,NIGHT,.82):c.bg,fg=inkOn(bg),tube=contrast(p.brand.color,bg)<2?mix(p.brand.color,WHITE,.35):p.brand.color,f=foot(fg);
    const y0=roof+small*.4,y1=f.y-small*1.8,x0=w*(wide?.17:.11),x1=w-x0,r=s*.06,g=s*.035;
    const lines=`<rect x="${n(x0)}" y="${n(y0)}" width="${n(x1-x0)}" height="${n(y1-y0)}" rx="${n(r)}"/>`+[[x0-g,-9,x0-g,y0-r],[x0-g,y1+r,x0-g,h+9],[x1+g,-9,x1+g,y0-r],[x1+g,y1+r,x1+g,h+9],[-9,y0-g,x0-g-r*.6,y0-g],[x1+g+r*.6,y0-g,w+9,y0-g],[-9,y1+g,x0-g-r*.6,y1+g],[x1+g+r*.6,y1+g,w+9,y1+g]].map(([a,b,d,e])=>`<path d="M${n(a)} ${n(b)}L${n(d)} ${n(e)}"/>`).join('');
    const tone=(width:number,color:string,o:number,fx='')=>`<g fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-opacity="${o}" ${fx}>${lines}</g>`;
    return svg(bg,blur('b',s*.028)+blur('d',s*.008),tone(s*.05,tube,.75,use('b'))+tone(s*.018,tube,1,use('d'))+tone(s*.005,mix(tube,WHITE,fg===WHITE?.75:.25),1),
      head(fg)+middle(x1-x0-s*.14,y0+small,y1-small,wide?92:story?132:112,fg).out+f.out);
  }
  if(p.layout==='giant'){
    const f=foot(),bars=6,tint=mix(c.bg,p.brand.style==='signal'?(c.fg===WHITE?INK:WHITE):p.brand.color,p.brand.style==='signal'?.24:.34);
    const art=Array.from({length:bars},(_,i)=>`<rect x="${n(w/bars*i)}" width="${n(w/bars+.5)}" height="${h}" fill="url(#g${id})"/>`).join('');
    const y0=roof,y1=f.y-small*1.5,u=under?fit(under,tw,small*5,small*1.8,1.12,2):undefined,g=fit(main,tw,y1-y0-(u?u.height+small:0),counts?560:wide?230:story?330:270,.92,counts?1:5);
    const base=y1-(u?u.height+small*.9:0)-g.size*.04;
    return svg(c.bg,`<linearGradient id="g${id}"><stop stop-color="${tint}"/><stop offset="1" stop-color="${c.bg}"/></linearGradient>`,art,
      head()+layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.92,{fill:c.fg,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.12,{fill:c.fg,weight:700,track:-.02})):'')+f.out);
  }
  if(p.layout==='cursor'){
    const f=foot(),step=s/22,tag=p.brand.style==='signal'?c.fg:c.accent;
    const pad=small*1.1,y0=roof+pad,y1=f.y-small*3.6,u=under?' '+under:'',g=fit(counts?main+u:main,tw-pad*2,y1-y0-pad*2,wide?104:story?150:128,1.04,5);
    const bw=Math.max(...g.lines.map(l=>measure(l)))*g.size*.97+pad*2,bh=g.height+pad*2,by=y0+(y1-y0-bh)/2,hs=s*.013;
    const box=`<rect x="${m}" y="${n(by)}" width="${n(bw)}" height="${n(bh)}" fill="none" stroke="${tag}" stroke-width="${n(s*.003)}"/>`+[[m,by],[m+bw,by],[m,by+bh],[m+bw,by+bh]].map(([x,y])=>`<rect x="${n(x-hs/2)}" y="${n(y-hs/2)}" width="${n(hs)}" height="${n(hs)}" fill="${c.bg}" stroke="${tag}" stroke-width="${n(s*.003)}"/>`).join('');
    const ts=one(label,tw*.5,small*.9),tx=Math.min(m+bw-pad,w-m-measure(label)*ts-small*2.4),ty=by+bh+small*.35,q=small*1.15;
    const pointer=`<path d="M${n(tx)} ${n(ty)}l${n(q*.32)} ${n(q*1.05)}l${n(q*.24)} ${n(-q*.44)}l${n(q*.5)} ${n(-q*.1)}z" fill="${tag}"/><rect x="${n(tx+q*.85)}" y="${n(ty+q*.8)}" width="${n(measure(label)*ts+small*1.1)}" height="${n(small*1.75)}" rx="${n(small*.4)}" fill="${tag}"/>`;
    return svg(c.bg,`<pattern id="g${id}" width="${n(step)}" height="${n(step)}" patternUnits="userSpaceOnUse"><circle cx="${n(step/2)}" cy="${n(step/2)}" r="${n(s*.0018)}" fill="${c.fg}" fill-opacity=".3"/></pattern>`,`<rect width="${w}" height="${h}" fill="url(#g${id})"/>${box}${pointer}`,head()+layer('headline',rows(g,m+pad,by+pad+g.height-g.size*.25,1.04,{fill:c.fg,font,weight:serif?400:700,track:-.035}))+layer('label',text(label,tx+q*.85+small*.5,ty+q*.8+small*1.2,ts,{fill:inkOn(tag),weight:700}))+f.out);
  }
  if(p.layout==='pair'){
    const f=foot(),names=p.headline.split(/\s+[×xX+&]\s+/),both=names.length===2?names:[p.brand.name,p.headline],t=s*(wide?.3:.27),gap=s*.15,ht=fit(p.headline,tw,small*4.4,small*2,1.1,2);
    const y0=roof,y1=f.y-small*1.6,total=t+small*2+ht.height,ty=y0+(y1-y0-total)/2,tiles=[p.brand.style==='signal'?c.fg:p.brand.color,p.brand.style==='signal'?c.deep:c.fg];
    const art=both.map((name,i)=>{const x=i?cx+gap/2:cx-gap/2-t,letter=Array.from(name.trim())[0]??'';return `<rect x="${n(x)}" y="${n(ty)}" width="${n(t)}" height="${n(t)}" rx="${n(t*.23)}" fill="${tiles[i]}"/>`+text(letter,x+t/2,ty+t*.5+t*.2,t*.56,{fill:inkOn(tiles[i]),weight:700,anchor:'middle'});}).join('');
    const a=s*.02,yy=ty+t/2;
    return svg(c.bg,`<radialGradient id="g${id}"><stop stop-color="${c.deep}"/><stop offset="1" stop-color="${c.bg}"/></radialGradient>`,`<rect width="${w}" height="${h}" fill="url(#g${id})"/>${art}<path d="M${n(cx-a)} ${n(yy-a)}L${n(cx+a)} ${n(yy+a)}M${n(cx+a)} ${n(yy-a)}L${n(cx-a)} ${n(yy+a)}" stroke="${c.fg}" stroke-width="${n(s*.006)}"/>`,
      head()+layer('headline',rows(ht,cx,ty+total-ht.size*.2,1.1,{fill:c.fg,font,weight:serif?400:700,anchor,track:-.02}))+f.out);
  }
  if(p.layout==='poster'){
    const f=foot(),r=s*.145,bx=w-m-r*.82,by=top+r*.75,ls=fit(label,r*1.25,r*.8,small*1.05,1.1,3),burst=p.brand.style==='signal'?c.fg:c.accent;
    const star='M'+Array.from({length:40},(_,i)=>{const a=i/40*2*PI-.2,rr=i%2?r*.83:r;return n(bx+rr*Math.cos(a))+' '+n(by+rr*Math.sin(a));}).join('L')+'Z';
    const y0=top+r*(wide?1.2:1.95),y1=f.y-small*1.9,u=under?fit(under,tw,small*5,small*1.9,1.1,2):undefined,g=fit(main,wide&&!counts?tw*.97:tw,y1-y0-(u?u.height+small:0),counts?520:wide?200:story?300:240,.94,counts?1:5),base=y1-(u?u.height+small*.9:0)-g.size*.16;
    return svg(c.bg,'',`<path d="${star}" fill="${burst}"/><path d="M${m} ${n(f.y-small*1.25)}H${w-m}" stroke="${c.fg}" stroke-width="${n(s*.005)}"/>`,
      head()+layer('label',`<g transform="rotate(-9 ${n(bx)} ${n(by)})">${rows(ls,bx,by+ls.height/2-ls.size*.28,1.1,{fill:inkOn(burst),weight:700,anchor:'middle'})}</g>`)+layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.94,{fill:c.fg,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.1,{fill:c.fg,weight:700,track:-.02})):'')+f.out);
  }
  if(p.layout==='labels'){
    // Each line of the headline is its own label strip, with a small tag above and two corner brackets.
    const f=foot(),strip=p.brand.style==='signal'?c.fg:c.accent,ink=inkOn(strip),shade=mix(strip,INK,.78),line=counts&&under?`${main} ${under}`:main;
    const y0=roof+small*2.8,y1=f.y-small*1.6,g=fit(line,tw*.78,(y1-y0)*.72,wide?92:story?132:112,1.5,4),padX=g.size*.38,bh=g.size*1.26,gap=g.size*.24,total=g.lines.length*bh+(g.lines.length-1)*gap,first=y0+(y1-y0-total)/2,drop=s*.009;
    const strips=g.lines.map((l,i)=>{const bw=measure(l)*g.size+padX*2;return {l,bw,x:cx-bw/2+(g.lines.length>1?(i%2?1:-1)*s*.016:0),y:first+i*(bh+gap)};});
    const ts=one(label,tw*.5,small),tagW=measure(label)*ts+small*1.3,tagY=first-small*2.7,k=s*.1,t=s*.02,e=m*.5;
    const art=`<g fill="none" stroke="${p.brand.style==='signal'?c.deep:c.accent}" stroke-width="${n(t)}"><path d="M${n(w-e-k)} ${n(e)}H${n(w-e)}V${n(e+k)}"/><path d="M${n(e)} ${n(h-e-k)}V${n(h-e)}H${n(e+k)}"/></g>`+
      strips.map(({x,y,bw})=>`<rect x="${n(x+drop)}" y="${n(y+drop)}" width="${n(bw)}" height="${n(bh)}" fill="${shade}"/><rect x="${n(x)}" y="${n(y)}" width="${n(bw)}" height="${n(bh)}" fill="${strip}"/>`).join('')+
      `<rect x="${n(cx-tagW/2)}" y="${n(tagY)}" width="${n(tagW)}" height="${n(small*1.8)}" fill="${c.bg}" stroke="${c.fg}" stroke-width="${n(s*.004)}"/>`;
    return svg(c.bg,'',art,head()+layer('label',text(label,cx,tagY+small*1.22,ts,{fill:c.fg,weight:700,anchor:'middle'}))+
      layer(counts?'figure':'headline',strips.map(({l,x,y,bw})=>text(l,x+bw/2,y+bh/2+g.size*.36,g.size,{fill:ink,font,weight:serif?400:700,anchor:'middle',track:-.02})).join(''))+f.out);
  }
  if(p.layout==='blocks'){
    // Color blocks lock together. The message gets the dark one, the quiet text gets a strip at the foot.
    const night=p.brand.style==='night',stripBg=night?mix(NIGHT,WHITE,.1):p.brand.style==='paper'?PAPER:WHITE,f=foot(inkOn(stripBg)),stripTop=Math.min(f.y-small*1.5,h*.84),tone=mix(p.brand.color,WHITE,.62),hot=contrast(p.brand.color,INK)<1.6?mix(p.brand.color,WHITE,.3):p.brand.color;
    const split=wide?w*.62:w,band=wide?0:s*.2,mainBottom=stripTop-band,width=wide?split-m*1.7:tw,y0=roof,y1=mainBottom-small*1.3;
    const u=under?fit(under,width,small*5,small*1.8,1.12,2):undefined,g=fit(main,width,y1-y0-small*2.2-(u?u.height+small:0),counts?420:wide?150:story?230:190,.98,counts?1:5),base=y1-(u?u.height+small*.9:0)-g.size*.08;
    const right=wide?{x:split,y:0,w:w-split,h:stripTop}:{x:0,y:mainBottom,w,h:band},bx=wide?right.x:right.x,bw=wide?right.w:right.w*.62,bhh=wide?right.h*.6:right.h;
    const art=`<rect width="${n(split)}" height="${n(mainBottom)}" fill="${INK}"/><rect x="${n(bx)}" y="${n(right.y)}" width="${n(bw)}" height="${n(bhh)}" fill="${hot}"/>`+
      `<circle cx="${n(bx+bw)}" cy="${n(right.y+bhh)}" r="${n(Math.min(bw,bhh)*.72)}" fill="${tone}" clip-path="url(#k${id})"/>`+
      (wide?`<rect x="${n(right.x)}" y="${n(right.h*.6)}" width="${n(right.w)}" height="${n(right.h*.4)}" fill="${tone}"/><circle cx="${n(right.x+right.w*.5)}" cy="${n(right.h*.8)}" r="${n(right.h*.11)}" fill="${hot}"/>`:`<rect x="${n(bw)}" y="${n(right.y)}" width="${n(w-bw)}" height="${n(band)}" fill="${tone}"/><circle cx="${n(bw+(w-bw)/2)}" cy="${n(right.y+band/2)}" r="${n(band*.26)}" fill="${hot}"/>`)+
      `<rect y="${n(stripTop)}" width="${w}" height="${n(h-stripTop)}" fill="${stripBg}"/>`;
    return svg(INK,`<clipPath id="k${id}"><rect x="${n(bx)}" y="${n(right.y)}" width="${n(bw)}" height="${n(bhh)}"/></clipPath>`,art,
      layer('brand',brandHead(p,size,letters,{x:m,top,small,width,fill:WHITE,fallback:text(p.brand.name,m,top+small*.8,one(p.brand.name,width,small*1.16),{fill:WHITE,weight:700,track:-.02})}))+
      layer('label',text(label,m,base-(g.lines.length-1)*g.size*.98-g.size*.8-small*.7,one(label,width,small),{fill:mix(hot,WHITE,.35),weight:700}))+
      layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.98,{fill:WHITE,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.12,{fill:WHITE,weight:700,track:-.02})):'')+f.out);
  }
  if(p.layout==='card'){
    // One white card with the whole message, over a soft room of color.
    const base=p.brand.style==='night'?NIGHT:p.brand.style==='signal'?mix(p.brand.color,NIGHT,.38):mix(p.brand.color,p.brand.style==='paper'?PAPER:WHITE,.72),out=inkOn(base),f=foot(out);
    const y0=roof+small*.6,y1=f.y-small*1.7,cw=Math.min(tw*.8,s*(wide?.92:.7)),ch=Math.min(y1-y0,s*(wide?.56:.66)),cy0=y0+(y1-y0-ch)/2,x=cx-cw/2,ts=one(label,cw*.6,small*.82),pw=measure(label)*ts+small*1.5,py=cy0+ch-small*3;
    const art=`<g ${use('b')}><ellipse cx="${n(w*.2)}" cy="${n(h*.3)}" rx="${n(w*.42)}" ry="${n(h*.3)}" fill="${mix(p.brand.color,WHITE,.25)}" fill-opacity=".8"/><ellipse cx="${n(w*.85)}" cy="${n(h*.72)}" rx="${n(w*.4)}" ry="${n(h*.34)}" fill="${mix(p.brand.color,NIGHT,.25)}" fill-opacity=".8"/></g>`+
      `<rect x="${n(x)}" y="${n(cy0+s*.012)}" width="${n(cw)}" height="${n(ch)}" rx="${n(s*.03)}" fill="${NIGHT}" fill-opacity=".22"/><rect x="${n(x)}" y="${n(cy0)}" width="${n(cw)}" height="${n(ch)}" rx="${n(s*.03)}" fill="${WHITE}"/>`+
      `<rect x="${n(cx-pw/2)}" y="${n(py)}" width="${n(pw)}" height="${n(small*1.7)}" rx="${n(small*.85)}" fill="none" stroke="${INK}" stroke-width="${n(s*.004)}"/>`;
    return svg(base,blur('b',s*.09),art,head(out)+middle(cw-small*3,cy0+small*1.1,py-small*.7,wide?76:story?108:92,INK,{label:false}).out+layer('label',text(label,cx,py+small*1.18,ts,{fill:INK,weight:700,anchor:'middle'}))+f.out);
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
      layer('label',text(label,m,base-(g.lines.length-1)*g.size*.96-g.size*.8-small*.7,one(label,lw,small),{fill:c.accent===c.bg?c.fg:c.accent,weight:700}))+
      layer(counts?'figure':'headline',rows(g,m-g.size*.04,base,.96,{fill:c.fg,font,weight:serif?400:700,track:-.045}))+(u?layer('headline',rows(u,m,y1,1.12,{fill:c.fg,weight:700,track:-.02})):'')+(cells?layer('points',cells):'')+quiet);
  }
  // spot: one small lit control in an empty frame
  const dark=p.brand.style==='signal'?mix(p.brand.color,NIGHT,.8):c.bg,fg=inkOn(dark),f=foot(fg),glow=contrast(p.brand.color,dark)<2.2?mix(p.brand.color,fg,.4):p.brand.color;
  const line=counts?`${p.figure} ${p.headline}`:p.headline,pad=small*1.5,g=fit(line,tw*.82-pad*2,small*6.5,small*1.75,1.2,3),pw=Math.max(...g.lines.map(l=>measure(l)))*g.size+pad*2,ph=g.height+pad*1.5,y=(roof+f.y-small)/2-ph/2,x=cx-pw/2,rx=Math.min(ph/2,small*1.9),panel=mix(dark,fg,.07);
  return svg(dark,blur('b',s*.07)+`<linearGradient id="g${id}"><stop stop-color="${glow}" stop-opacity=".15"/><stop offset=".5" stop-color="${mix(glow,fg,.35)}"/><stop offset="1" stop-color="${glow}" stop-opacity=".15"/></linearGradient>`,
    `<ellipse cx="${cx}" cy="${n(y+ph)}" rx="${n(pw*.46)}" ry="${n(ph*.55)}" fill="${glow}" fill-opacity=".6" ${use('b')}/><rect x="${n(x)}" y="${n(y)}" width="${n(pw)}" height="${n(ph)}" rx="${n(rx)}" fill="${panel}" stroke="url(#g${id})" stroke-width="${n(s*.0035)}"/>`,
    head(fg)+layer('label',text(label,cx,y-small*1.2,one(label,tw,small*.95),{fill:fg,weight:700,anchor}))+layer('headline',rows(g,cx,y+ph/2+g.height/2-g.size*.32,1.2,{fill:fg,font,weight:serif?400:500,anchor,track:-.02}))+f.out);
}
