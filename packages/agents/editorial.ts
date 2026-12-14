import {compose} from './director';
import type {Brief} from './pack';
import type {Ref} from './directions';
import photos from './photos.json';
export const examples={
  drink:['YUZU','Citrus on ice','Sparkling yuzu / Shop the six-pack'],
  audio:['Aural','Turn it up','Over-ear headphones / Explore A01'],
  bag:['Ceria','Cherry hour','Shoulder bag / Shop the edit'],
  pace:['Relay','Find your pace','Run club / Saturdays at 06.00'],
  dew:['Nami','Morning dew','Botanical serum / 30 ml'],
  arch:['Forma','Open spaces','Architecture lecture series']
};
export const colors={drink:'#fff48f',audio:'#071923',bag:'#ffdcda',pace:'#ff5423',dew:'#eef1da',arch:'#2b1b16'};
export function example(id:Ref):Brief{
  const [brand,headline,detail]=examples[id];
  return {brand,headline,detail,preset:'editorial',reference:id,color:colors[id]};
}
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function editorial(b:Brief,id:Ref,base64?:string){
 if(b.composition)return compose(b,b.composition,base64||photos[id]);
 const bg=b.color||colors[id];
 const lum=[.2126,.7152,.0722].reduce((sum,n,i)=>sum+n*((parseInt(bg.slice(1+2*i,3+2*i),16)/255+.055)/1.055)**2.4,0);
 const fg=lum>.179?'#101010':'#fffefa';
 const serif=['dew','bag','arch'].includes(id);
 const photo=base64||photos[id];
 const lines:string[]=[];
 for(const word of b.headline.split(/ +/)){
   if(lines.length&&lines.at(-1)!.length+word.length<14)lines[lines.length-1]+=' '+word;
   else lines.push(word);
 }
 function label(str:string,x:number,y:number,w:number,size:number,title=false){
   const s=title&&id==='pace'?str.toUpperCase():str;
   const measured=Array.from(s).reduce((n,c)=>n+(/[MW@]/.test(c)?1.05:/[ilI .,'']/i.test(c)?.34:/[A-Z]/.test(c)?.79:/[a-z]/.test(c)?.58:1),0);
   const px=Math.min(size,w/Math.max(1,measured));
   return `<text x="${x}" y="${y}" font-family="${title&&serif?'Georgia,Times New Roman,serif':'Helvetica,Arial,sans-serif'}" font-weight="${title&&serif?400:700}" font-style="${title&&['dew','pace','bag'].includes(id)?'italic':'normal'}" letter-spacing="${-px*.038}" font-size="${px}">${escape(s)}</text>`;
 }
 const pic=(x:number,y:number,w:number,h:number)=>`<svg x="${x}" y="${y}" width="${w}" height="${h}" overflow="hidden"><image width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/jpeg;base64,${photo}"/></svg>`;
 return [[1200,630],[1080,1080],[1080,1920]].map(([w,h])=>{
   const wide=w>h,story=h>w;
   const x=wide?42:56,tw=wide?420:968;
   const step=Math.min(wide?105:story?190:136,(wide?300:story?355:162)/lines.length);
   const bottom=wide?444:story?1495:985;
   const heading=lines.map((s,i)=>label(s,x,bottom-(lines.length-1-i)*step,tw,step*1.03,true)).join('');
   const body=wide?
    pic(504,0,696,630)+label(b.brand,x,80,402,48)+label(b.detail,x,574,420,26):
    story?pic(0,343,1080,720)+label(b.brand,x,258,970,100)+label(b.detail,x,1645,970,45):
    pic(0,0,1080,700)+label(b.brand,x,775,380,44)+label(b.detail,465,775,558,26);
   const rule=wide?'M42 520H460':story?'M56 1560H1024':'M56 808H1024';
   let design=body+'<path d="'+rule+'" stroke="'+fg+'" stroke-width="2"/>'+heading;
   if(id==='pace'||id==='arch'){
     const left=id==='arch'&&wide?590:x;
     const available=w-left-x;
     const hStep=Math.min(wide?142:178,(wide?265:story?510:400)/lines.length);
     const base=h-(story?335:wide?102:150);
     const name=label(b.brand,x,story?218:wide?85:110,wide?670:860,wide?60:77);
     design=(story&&(id==='pace'||id==='arch')?pic(-455,0,w+455,h):pic(0,0,w,h))+`<defs><linearGradient id="shade" x2="0%" y2="100%"><stop stop-opacity=".68"/><stop offset=".32" stop-opacity="0"/><stop offset=".50" stop-opacity=".04"/><stop offset="1" stop-opacity=".93"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#shade)"/><g fill="white">${name}${lines.map((s,i)=>label(s,left,base-(lines.length-i-1)*hStep,available,hStep*.98,true)).join('')}${label(b.detail,left,h-(story?214:wide?42:62),available,wide?32:44)}</g><rect x="${w-x-68}" y="${story?168:wide?45:64}" width="68" height="36" fill="${bg}"/>`;
   }else if(id==='dew'&&wide){
     design=pic(36,36,510,558)+label(b.brand,608,103,510,66)+lines.map((s,i)=>label(s,608,405-(lines.length-1-i)*step,532,step,true)).join('')+label(b.detail,608,565,528,30);
   }
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/><g fill="${fg}">${design}</g></svg>`;
   return {name:`campaign-${w}x${h}.svg`,width:w,height:h,svg};
 });
}
