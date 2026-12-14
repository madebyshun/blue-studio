import {z} from 'zod';
import {INK,NIGHT,PAPER,WHITE,contrast,inkOn,mix,n} from './posts';
import {FACES,MARKS,capHeight,move,seeded,set,symbol,type Box,type Face,type Outline} from './marks';
export {FACES,MARKS,loadFace,missing,type Face,type FaceName,type Mark} from './marks';

// Logos, profile pictures and covers, drawn from geometry and open-licensed letter outlines. No inference.
// Every letter is a shape, so a file looks the same wherever it is opened.
export const LOCKUPS=['row','stack','mark','word'] as const;
export const COVERS=['banner','weave','arcs','pills','code','dusk','lobes','terrain'] as const;
export const BACKS=['flat','night','paper','glow','dusk'] as const;
export type Lockup=typeof LOCKUPS[number];
export type Cover=typeof COVERS[number];
export type Back=typeof BACKS[number];

const line=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\p{C}]+$/u,'Use plain text on one line.');
export const identity=z.strictObject({
  name:line(24).describe('Brand or person, exactly as it should appear'),
  color:z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#0d47ff').describe('Main color as #rrggbb'),
  mark:z.enum(MARKS).default('crop').describe('Symbol. Built from the first letter: crop, slab, split, slices, dots, echo. Abstract, shaped by the name: petals, quarters, sunset, rings, pinwheel, burst (an asterisk), clover (four lobes with a spark cut out), spark, chain (two links), discs (a stack).'),
  face:z.enum(FACES).default('grotesk').describe('Letter style of the wordmark'),
  lockup:z.enum(LOCKUPS).default('row').describe('row: symbol beside the name. stack: above it. mark or word: one of them alone.'),
  back:z.enum(BACKS).default('flat').describe('Background of the profile picture'),
  cover:z.enum(COVERS).default('weave').describe('Cover layout. banner: words across the top. weave: symbol pattern. arcs: large curves. pills: words in two labels. code: vertical bars. dusk: soft gradient. lobes: blurred shapes. terrain: halftone hills.'),
  line:line(60).optional().describe('The one sentence only this business can say, built from facts the user gave. Shown on the cover and the brand board. The name is used when left out.')
});
export type Identity=z.output<typeof identity>;

function words(f:Face,text:string,b:Box,o:{fill:string;max?:number;size?:number;lead?:number;anchor?:'start'|'middle'|'end';valign?:'top'|'middle'|'bottom';track?:number}){
  const parts=text.split(/\s+/),cap=capHeight(f),lead=o.lead??1.02,track=o.track??-12;
  let best:{size:number;lines:Outline[]}|undefined;
  for(let count=1;count<=Math.min(o.max??3,parts.length);count++){
    const widths=(from:number,to:number)=>set(f,parts.slice(from,to).join(' '),track);
    // Smallest possible longest line, by trying every split. Short text keeps this cheap.
    let pick:Outline[]|undefined,wide=Infinity;
    const walk=(from:number,left:number,lines:Outline[],most:number)=>{
      if(most>=wide)return;
      if(left===1){const l=widths(from,parts.length),m=Math.max(most,l.box.w);if(m<wide){wide=m;pick=[...lines,l];}return;}
      for(let to=from+1;to<=parts.length-left+1;to++){const l=widths(from,to);walk(to,left-1,[...lines,l],Math.max(most,l.box.w));}
    };
    walk(0,count,[],0);
    // Room for accents above the first line and tails under the last.
    const up=Math.max(cap,-pick![0].box.y),down=Math.max(0,pick!.at(-1)!.box.y+pick!.at(-1)!.box.h);
    const size=Math.min(o.size??Infinity,b.w/wide*1000,b.h/(up+down+(count-1)*lead*1000)*1000);
    if(!best||size>best.size*1.04)best={size,lines:pick!};
  }
  const {size,lines}=best!,k=size/1000,up=Math.max(cap,-lines[0].box.y)*k,down=Math.max(0,lines.at(-1)!.box.y+lines.at(-1)!.box.h)*k,h=up+down+(lines.length-1)*lead*size;
  const top=b.y+(o.valign==='top'?0:o.valign==='bottom'?b.h-h:(b.h-h)/2);
  const d=lines.map((l,i)=>{const w=l.box.w*k,x=b.x+(o.anchor==='middle'?(b.w-w)/2:o.anchor==='end'?b.w-w:0)-l.box.x*k,y=top+up+i*lead*size;return move(l.d,(p,q)=>[p*k+x,q*k+y]);}).join('');
  return {svg:`<path d="${d}" fill="${o.fill}"/>`,top,bottom:top+h,size};
}
const at=(x:number,y:number,size:number,svg:string)=>`<g transform="translate(${n(x)} ${n(y)}) scale(${(size/100).toFixed(4)})">${svg}</g>`;

function lockup(i:Identity,f:Face,id:string,mark:string,word:string,shape:Lockup=i.lockup){
  const name=set(f,i.name,-14),cap=capHeight(f),k=(shape==='word'?100:shape==='stack'?34:54)/cap,ww=name.box.w*k;
  const write=(x:number,base:number)=>`<path id="${id}-name" d="${move(name.d,(a,b)=>[(a-name.box.x)*k+x,b*k+base])}" fill="${word}"/>`;
  const up=Math.max(cap,-name.box.y)*k,down=Math.max(0,name.box.y+name.box.h)*k,sign=`<g id="${id}-symbol">${symbol(i,f,mark,id+'s')}</g>`;
  if(shape==='mark')return {w:100,h:100,svg:sign};
  if(shape==='word')return {w:ww,h:up+down,svg:write(0,up)};
  if(shape==='stack'){const w=Math.max(100,ww);return {w,h:100+24+up+down,svg:`<g transform="translate(${n((w-100)/2)} 0)">${sign}</g>`+write((w-ww)/2,124+up)};}
  const base=50+cap*k/2,top=Math.min(0,base-up),bottom=Math.max(100,base+down);
  return {w:100+26+ww,h:bottom-top,svg:`<g transform="translate(0 ${n(-top)})">${sign}${write(126,base)}</g>`};
}
const centered=(l:{w:number;h:number;svg:string},b:Box)=>{const k=Math.min(b.w/l.w,b.h/l.h);return `<g transform="translate(${n(b.x+(b.w-l.w*k)/2)} ${n(b.y+(b.h-l.h*k)/2)}) scale(${k.toFixed(4)})">${l.svg}</g>`;};
const doc=(w:number,h:number,body:string,bg?:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}">${bg?`<rect width="${n(w)}" height="${n(h)}" fill="${bg}"/>`:''}${body}</svg>`;
/** The brand color if it shows up on this background, or the nearest shade that does. */
const seen=(color:string,bg:string,least=2.6)=>{let c=color;for(let t=.15;contrast(c,bg)<least&&t<1;t+=.15)c=mix(color,inkOn(bg),t);return c;};

/** Transparent logo file, cropped to the artwork. tone picks the colors for the surface it will sit on. */
export type Tone='color'|'reversed'|'black'|'white';
export function logo(i:Identity,f:Face,tone:Tone='color'){
  const [mark,word]=tone==='black'?[INK,INK]:tone==='white'?[WHITE,WHITE]:tone==='reversed'?[seen(i.color,NIGHT),WHITE]:[seen(i.color,WHITE,1.8),INK];
  const l=lockup(i,f,'logo',mark,i.lockup==='word'&&(tone==='color'||tone==='reversed')?mark:word),width=Math.round(l.w*600/l.h);
  return {width,height:600,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="600" viewBox="0 0 ${n(l.w)} ${n(l.h)}">${l.svg}</svg>`};
}
/** The logo on a 1200 x 900 board, for looking at. */
export function board(i:Identity,f:Face,surface:'white'|'paper'|'night'|'color'|'glow'='white'){
  const lit=surface==='glow',bg=surface==='color'?i.color:surface==='night'||lit?NIGHT:surface==='paper'?PAPER:WHITE,fg=inkOn(bg),mark=surface==='color'||lit?fg:seen(i.color,bg),wordmark=i.lockup==='word';
  return {width:1200,height:900,svg:doc(1200,900,(lit?glows('bg',1200,900,i.color,true):'')+centered(lockup(i,f,'board',mark,wordmark?mark:fg),{x:170,y:wordmark||i.lockup==='row'?300:210,w:860,h:wordmark||i.lockup==='row'?300:480}),bg)};
}

const glows=(id:string,w:number,h:number,color:string,night:boolean)=>{
  const a=night?mix(color,NIGHT,.72):mix(color,NIGHT,.25),spots:[number,number,number,string][]=night?[[.82,.1,.62,color],[.1,1.05,.5,mix(color,WHITE,.25)]]:[[.15,.0,.75,mix(color,WHITE,.35)],[.95,.95,.7,mix(color,WHITE,.72)]];
  return `<defs>${spots.map(([,,,c],k)=>`<radialGradient id="${id}${k}"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs><rect width="${w}" height="${h}" fill="${a}"/>${spots.map(([x,y,r],k)=>`<ellipse cx="${n(x*w)}" cy="${n(y*h)}" rx="${n(r*Math.max(w,h))}" ry="${n(r*Math.max(h,w*.6))}" fill="url(#${id}${k})"/>`).join('')}`;
};
/** Square profile picture. X crops it to a circle, so the symbol stays inside one. */
export function avatar(i:Identity,f:Face){
  const s=800,size=['petals','sunset','rings','pinwheel','burst','clover','spark','discs'].includes(i.mark)?452:i.mark==='crop'||i.mark==='quarters'?410:420,bg=i.back==='paper'?PAPER:i.back==='night'?NIGHT:i.color;
  const mark=i.back==='flat'?inkOn(i.color):i.back==='glow'||i.back==='dusk'?WHITE:seen(i.color,bg),art=i.back==='glow'?glows('av',s,s,i.color,true):i.back==='dusk'?glows('av',s,s,mix(i.color,NIGHT,contrast(i.color,WHITE)<3?.35:.1),false):'';
  return {width:s,height:s,svg:doc(s,s,art+at((s-size)/2,(s-size)/2,size,symbol(i,f,mark,'avs')),bg)};
}

/** X header, 1500 x 500. The profile picture covers the lower left, so words stay out of x < 430 below y = 300. */
export function cover(i:Identity,f:Face){
  const w=1500,h=500,c=i.color,fg=inkOn(c),text=i.line??i.name,rand=seeded(i.name+i.cover),wrap=(bg:string,body:string)=>({width:w,height:h,svg:doc(w,h,`<clipPath id="cv"><path d="M0 0H1500V500H0Z"/></clipPath><g clip-path="url(#cv)">${body}</g>`,bg)});
  const small=(x:number,y:number,wide:number,mark:string,word:string)=>{const l=lockup(i,f,'cvl',mark,word,'row'),k=Math.min(64/l.h,wide/l.w);return `<g transform="translate(${n(x-l.w*k)} ${n(y-l.h*k)}) scale(${k.toFixed(4)})">${l.svg}</g>`;};
  const deep=mix(c,NIGHT,.8),soft=mix(c,WHITE,.82);
  switch(i.cover){
    case 'banner':{const t=words(f,text,{x:56,y:50,w:1388,h:text.length>22?250:270},{fill:fg,max:2,valign:'top',lead:.98});return wrap(c,t.svg+small(1444,452,560,fg,fg));}
    case 'weave':{
      const size=76,ink=mix(c,fg,.16),def=`<defs><g id="cvm">${symbol(i,f,ink,'cvs')}</g></defs>`;let out='';
      for(let y=0,row=0;y<h+size;y+=118,row++)for(let x=row%2?-59:0;x<w+size;x+=118)out+=`<use href="#cvm" transform="translate(${x} ${y-8}) scale(.76)"/>`;
      const l=lockup(i,f,'cvl',fg,fg,'row'),k=Math.min(150/l.h,720/l.w),ww=l.w*k,hh=l.h*k,x=960-ww/2,y=250-hh/2;
      return wrap(c,def+out+`<defs><radialGradient id="cvg"><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><ellipse cx="960" cy="250" rx="${n(ww*.5+190)}" ry="${n(hh*.5+150)}" fill="url(#cvg)"/><g transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(4)})">${l.svg}</g>`);
    }
    case 'arcs':{
      const bg=soft,tones=[c,mix(c,NIGHT,.45),mix(c,WHITE,.35),deep,c,mix(c,WHITE,.6)];
      const rings=tones.map((t,k)=>`<circle cx="0" cy="500" r="${660-k*104}" fill="${t}"/>`).join('');
      return wrap(bg,rings+words(f,text,{x:740,y:70,w:690,h:270},{fill:inkOn(bg),max:3,valign:'top'}).svg+small(1430,452,480,seen(c,bg),inkOn(bg)));
    }
    case 'pills':{
      const split=text.split(/\s+/),cutAt=split.length>1?split.reduce((best,_,k)=>k&&Math.abs(split.slice(0,k).join(' ').length-text.length/2)<Math.abs(split.slice(0,best).join(' ').length-text.length/2)?k:best,1):1;
      const rows=[split.slice(0,cutAt).join(' '),split.slice(cutAt).join(' ')].filter(Boolean),o=rows.map(r=>set(f,r,-10)),cap=capHeight(f),k=Math.min(92/1000*(700/cap),780/Math.max(...o.map(l=>l.box.w))),ph=k*1000*1.420,paper=fg===WHITE?PAPER:INK,ink=fg===WHITE?seen(mix(c,INK,.55),PAPER,7):WHITE;
      const tops=h/2-ph*rows.length/2;
      const art=`<defs><g id="cvm">${symbol(i,f,mix(c,fg,.18),'cvs')}</g></defs>`+[[60,-70,300,-12],[1240,-40,260,14],[1130,330,250,-18],[520,-150,230,20],[640,360,260,8]].map(([x,y,s,r])=>`<use href="#cvm" transform="rotate(${r} ${x+s/2} ${y+s/2}) translate(${x} ${y}) scale(${s/100})"/>`).join('');
      return wrap(c,art+o.map((l,r)=>{const ww=l.box.w*k+96,x=900-ww/2+(rows.length>1?(r?64:-64):0),y=tops+r*(ph-14);return `<rect x="${n(x)}" y="${n(y)}" width="${n(ww)}" height="${n(ph)}" rx="${n(ph/2)}" fill="${paper}"/>`;}).join('')+o.map((l,r)=>{const ww=l.box.w*k,x=900-ww/2+(rows.length>1?(r?64:-64):0)-l.box.x*k,y=tops+r*(ph-14)+ph/2+cap*k/2;return `<path d="${move(l.d,(a,b)=>[a*k+x,b*k+y])}" fill="${ink}"/>`;}).join(''));
    }
    case 'code':{
      const bg=contrast(c,NIGHT)<2?PAPER:NIGHT,bar=inkOn(bg);let x=-6,out='';const special=9+Math.floor(rand()*14);
      for(let k=0;x<w;k++){const bw=4+Math.floor(rand()**2*34),gap=5+Math.floor(rand()*17);out+=`<rect x="${x}" width="${k===special?22:bw}" height="${h}" fill="${k===special?c:bar}"/>`;x+=(k===special?22:bw)+gap;}
      const l=lockup(i,f,'cvl',seen(c,bg),bar,'row'),k=Math.min(120/l.h,600/l.w),pw=l.w*k+110,ph=l.h*k+90;
      return wrap(bg,out+`<rect x="${n(1500-pw-70)}" y="${n(250-ph/2)}" width="${n(pw)}" height="${n(ph)}" fill="${bg}"/><g transform="translate(${n(1500-pw-15)} ${n(250-l.h*k/2)}) scale(${k.toFixed(4)})">${l.svg}</g>`);
    }
    case 'dusk':{const base=mix(c,NIGHT,contrast(c,WHITE)<3?.4:.12);return wrap(base,glows('cvd',w,h,base,false)+`<rect width="${w}" height="${h}" fill="${mix(base,NIGHT,.3)}" fill-opacity=".28"/>`+words(f,text,{x:470,y:90,w:940,h:230},{fill:WHITE,max:2,size:118,anchor:'middle'}).svg+(i.line?small(1440,462,420,WHITE,WHITE):''));}
    case 'lobes':{
      const bright=contrast(c,NIGHT)<2.5?mix(c,WHITE,.3):c;
      const lobe=([x,y,rx,ry,r]:number[],k:number)=>`<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#cvl${k%2})"/></g>`;
      return wrap(NIGHT,`<defs><filter id="cvb" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>${[0,1].map(k=>`<linearGradient id="cvl${k}" ${k?'x1="1" x2="0"':''}><stop stop-color="${bright}" stop-opacity="0"/><stop offset=".55" stop-color="${bright}"/><stop offset="1" stop-color="${mix(bright,WHITE,.55)}"/></linearGradient>`).join('')}</defs><g filter="url(#cvb)">${[[260,120,360,44,-9],[560,300,420,50,12],[150,390,330,42,16],[1010,60,380,38,-7],[1280,420,360,46,-14],[860,470,300,36,6]].map(lobe).join('')}</g>`+words(f,text,{x:560,y:150,w:860,h:200},{fill:WHITE,max:2,size:170,anchor:'end'}).svg);
    }
    case 'terrain':{
      const bg=deep,dot=contrast(c,bg)<2.2?mix(c,WHITE,.4):c,step=15,p=[rand()*6,rand()*6,rand()*6];let small2='',bright='';
      for(let y=0;y<34;y++)for(let x=0;x<101;x++){
        const u=x/100,v=y/33,ridge=.62+.16*Math.sin(u*5+p[0])+.09*Math.sin(u*11+p[1])+.05*Math.sin(u*23+p[2]);
        const level=(v-ridge+.18)*2.1+.22*Math.sin(u*17+v*9+p[1]);if(level<=.04)continue;
        const r=Math.min(1,level)*step*.48,mark=`M${x*step} ${n(y*step+4-r)}a${n(r)} ${n(r)} 0 1 0 .1 0Z`;
        if(level>.85&&Math.sin(u*31+v*13)>.2)bright+=mark;else small2+=mark;
      }
      return wrap(bg,`<path d="${small2}" fill="${dot}"/><path d="${bright}" fill="${mix(dot,WHITE,.55)}"/>`+words(f,text,{x:460,y:46,w:970,h:190},{fill:WHITE,max:2,size:120,anchor:'end',valign:'top'}).svg);
    }
  }
}

const slug=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'brand';
/** Everything a profile needs, ready to save. */
/** One picture of the whole brand: logo, symbol, palette, pattern, the line and the cover. No captions: the parts speak for themselves. */
export function brandBoard(i:Identity,f:Face){
  const w=1600,h=1000,c=i.color,on=inkOn(c),deep=mix(c,NIGHT,.6),tint=mix(c,WHITE,.82);
  const swatches=[c,deep,tint,INK,PAPER].map((fill,k)=>`<rect x="${k*180}" y="520" width="180" height="240" fill="${fill}"/>`+words(f,fill.toUpperCase(),{x:k*180+18,y:718,w:144,h:24},{fill:inkOn(fill),size:22,max:1,track:0}).svg).join('');
  let pattern='';
  for(let y=0,row=0;y<240+60;y+=84,row++)for(let x=row%2?-42:0;x<700+60;x+=84)pattern+=`<use href="#bdm" transform="translate(${900+x} ${520+y-14}) scale(.56)"/>`;
  const said=words(f,i.line??i.name,{x:56,y:800,w:788,h:160},{fill:INK,max:2,size:86,valign:'middle'}).svg;
  const cv=cover(i,f).svg.replace(/^<svg [^>]*>/,'<svg x="900" y="767" width="700" height="233" viewBox="0 0 1500 500">');
  return {width:w,height:h,svg:doc(w,h,
    `<defs><g id="bdm">${symbol(i,f,mix(deep,c,.45),'bdp')}</g><clipPath id="bdc"><path d="M900 520H1600V760H900Z"/></clipPath></defs>`+
    `<rect width="900" height="520" fill="${WHITE}"/>${centered(lockup(i,f,'bdl',seen(c,WHITE,1.8),i.lockup==='word'?seen(c,WHITE,1.8):INK),{x:120,y:i.lockup==='stack'?90:170,w:660,h:i.lockup==='stack'?340:180})}`+
    `<rect x="900" width="700" height="520" fill="${c}"/>${at(1090,100,320,symbol(i,f,on,'bds'))}`+
    swatches+`<rect x="900" y="520" width="700" height="240" fill="${deep}"/><g clip-path="url(#bdc)">${pattern}</g>`+
    `<rect y="760" width="900" height="240" fill="${PAPER}"/>${said}${cv}`,PAPER)};
}
// Hue, saturation and lightness, for comparing colors the way people name them.
function hsl(hex:string){
  const [r,g,b]=[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min;
  const s=d?d/(1-Math.abs(2*l-1)):0,hue=!d?0:max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4;
  return {h:hue*60,s,l};
}
const fromHsl=(h:number,s:number,l:number)=>{const a=s*Math.min(l,1-l),part=(k:number)=>{const t=(k+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(t-3,9-t,1)))).toString(16).padStart(2,'0');};return '#'+part(0)+part(8)+part(4);};
/** Does this color stand apart from the competitors'? When it does not, suggest the hue furthest from all of them. */
export function colorCheck(color:string,others:string[]){
  const mine=hsl(color),named=others.map(o=>({hex:o.toLowerCase(),...hsl(o)})).filter(o=>o.s>.18&&o.l>.12&&o.l<.9);
  const apart=(a:number,b:number)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
  if(mine.s<=.18||!named.length)return {clear:true,note:named.length?'Your color is neutral, so it does not compete on hue. Make sure the logo still stands out from theirs.':'None of the competitor colors has a clear hue, so any strong color stands apart.'};
  const nearest=named.reduce((a,b)=>apart(b.h,mine.h)<apart(a.h,mine.h)?b:a),gap=Math.round(apart(nearest.h,mine.h));
  if(gap>=40)return {clear:true,nearest:nearest.hex,hue_gap:gap,note:`Clear of every competitor. The nearest is ${nearest.hex}, ${gap} degrees of hue away.`};
  const hues=[...new Set(named.map(o=>Math.round(o.h)))].sort((a,b)=>a-b);
  let best=0,width=-1;
  hues.forEach((from,k)=>{const to=k+1<hues.length?hues[k+1]:hues[0]+360;if(to-from>width){width=to-from;best=(from+(to-from)/2)%360;}});
  return {clear:false,nearest:nearest.hex,hue_gap:gap,suggestion:fromHsl(best,Math.max(mine.s,.55),Math.min(Math.max(mine.l,.34),.56)),note:`Too close to ${nearest.hex}: only ${gap} degrees of hue apart. The suggestion sits in the widest gap between competitor colors. Show it to the user before using it.`};
}
/** Signs that a kit landed on a default every generated brand shares. Each note says what to do instead. */
export function defaultsCheck(i:Identity){
  const notes:string[]=[],{h,s,l}=hsl(i.color);
  if(i.mark==='crop'||i.mark==='slab')notes.push('A single letter in a tile is the most common generated logo. Prefer a symbol that says one thing about this business, and say that thing out loud.');
  if(!i.line)notes.push('No line yet. Write one sentence only this business can say, from facts the user gave, and pass it as line.');
  if(s>.5&&h>=230&&h<=290&&i.face==='round')notes.push('Purple with rounded lowercase letters is the default startup brand. Change the color or the letters unless the user chose them.');
  if(i.face==='serif'&&s<.6&&h>=10&&h<=40&&l>.35)notes.push('A serif name with a terracotta accent is the default artisan brand. Change one of them unless the user chose both.');
  return notes;
}
// The open fonts the letter outlines come from, so a site can set its headings in the same letters as the logo.
const FONTS:Record<Identity['face'],[family:string,weight:number,fallback:string]>={grotesk:['Bricolage Grotesque',700,'system-ui, sans-serif'],wide:['Unbounded',700,'system-ui, sans-serif'],serif:['Fraunces',400,'Georgia, serif'],poster:['Anton',400,'Impact, sans-serif'],tech:['Tektur',800,'ui-monospace, monospace'],round:['Baloo 2',800,'system-ui, sans-serif']};
/** The brand as rules a coding agent can build with: a design guide, tokens and a stylesheet. Text files, no drawing. */
export function brandFiles(i:Identity){
  const s=slug(i.name),c=i.color.toLowerCase(),[family,weight,fallback]=FONTS[i.face];
  const color={brand:[c,'Buttons, links and key shapes. Use it once per screen, where the eye should land.'],'on-brand':[inkOn(c),'Text and icons placed on the brand color.'],'brand-text':[seen(c,PAPER,4.5),'Brand-colored text on paper. Dark enough to read at body size.'],deep:[mix(c,NIGHT,.6),'Dark sections, footers and the back of cards.'],tint:[mix(c,WHITE,.82),'Quiet backgrounds, hover states and tags.'],ink:[INK,'Body text and headings on light backgrounds.'],paper:[PAPER,'The page background.']} as const;
  const space=[4,8,16,24,32,48,72],sizes=[14,16,20,28,40,56,80],radius={small:8,medium:14,large:24};
  const tokens={name:i.name,line:i.line??null,color:Object.fromEntries(Object.entries(color).map(([k,[value,use]])=>[k,{value,use}])),type:{display:{family,weight,fallback,use:'Headlines and anything that sits next to the logo.'},body:{family:'system-ui',weight:400,fallback:'sans-serif',use:'Paragraphs, labels and controls.'},sizes},space,radius,logo:{mark:i.mark,face:i.face,lockup:i.lockup}};
  const css=`/* ${i.name}: brand tokens. Made by Blew. Load "${family}" (${weight}) from Google Fonts or Fontsource. */
:root{
${Object.entries(color).map(([k,[v]])=>`  --${k}:${v};`).join('\n')}
  --font-display:'${family}',${fallback};
  --font-body:system-ui,sans-serif;
${space.map((v,k)=>`  --space-${k+1}:${v}px;`).join('\n')}
  --radius-small:${radius.small}px;--radius-medium:${radius.medium}px;--radius-large:${radius.large}px;
}
body{margin:0;background:var(--paper);color:var(--ink);font:400 16px/1.55 var(--font-body)}
h1,h2,h3{font-family:var(--font-display);font-weight:${weight};line-height:1.05;letter-spacing:-.01em;margin:0 0 var(--space-3)}
h1{font-size:clamp(40px,6vw,80px)}h2{font-size:clamp(28px,4vw,56px)}h3{font-size:28px}
a{color:var(--brand-text)}
.button{display:inline-flex;align-items:center;min-height:48px;padding:0 var(--space-4);border:0;border-radius:var(--radius-medium);background:var(--brand);color:var(--on-brand);font-weight:600;text-decoration:none}
.section-deep{background:var(--deep);color:#fff}.section-tint{background:var(--tint)}
`;
  const md=`# ${i.name}: design guide

${i.line?`> ${i.line}

Everything below serves that sentence. When a choice is unclear, pick the one that makes it easier to believe.

`:''}## Color

| Role | Value | Use |
| --- | --- | --- |
${Object.entries(color).map(([k,[v,use]])=>`| \`${k}\` | \`${v}\` | ${use} |`).join('\n')}

Stay in one tonal world: the brand color with its deep and its tint. Do not add a second hue.

## Type

- Display: **${family}**, weight ${weight}. The logo is drawn from these letters, so headings in it look like the brand.
- Body: the system font, weight 400, 16px with 1.55 line height.
- Sizes: ${sizes.join(', ')} px. Skip a step between a heading and its text.

## Space and shape

- Spacing: ${space.join(', ')} px. Use only these.
- Corners: ${radius.small}px for controls, ${radius.medium}px for buttons and cards, ${radius.large}px for large panels.

## Logo

- Symbol: ${i.mark}. Letters: ${i.face}. Arrangement: ${i.lockup}.
- Use the four supplied files: color on light, reversed on dark, black, white. Do not recolor, outline, stretch or add effects.
- Keep clear space around it equal to half the symbol’s height. Smallest size: 24px tall.

## Rules

1. One brand-colored thing per screen. If everything is in the brand color, nothing is.
2. Print only words and numbers the business has confirmed.
3. Check text on color with the \`on-brand\` and \`brand-text\` roles. They were chosen to be readable.

## Files

- \`${s}-tokens.json\`: the same values for tools.
- \`${s}-styles.css\`: CSS variables and base styles.

A starting point drawn by Blew. Check the logo against existing trademarks before relying on it.
`;
  return [{name:`${s}-DESIGN.md`,text:md},{name:`${s}-tokens.json`,text:JSON.stringify(tokens,null,2)+'\n'},{name:`${s}-styles.css`,text:css}];
}
export function kit(i:Identity,f:Face){
  const s=slug(i.name);
  return [
    {part:'board' as const,name:`${s}-brand-board.svg`,...brandBoard(i,f)},
    ...(['color','reversed','black','white'] as const).map(t=>({part:'logo' as const,name:`${s}-logo-${t}.svg`,...logo(i,f,t)})),
    {part:'avatar' as const,name:`${s}-profile-picture.svg`,...avatar(i,f)},
    {part:'cover' as const,name:`${s}-x-cover.svg`,...cover(i,f)}
  ];
}
