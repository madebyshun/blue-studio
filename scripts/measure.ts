import sharp from 'sharp';
import type {Measure} from '../packages/agents/wall-standard';
/** Edges and color families of a picture, read at 320 pixels wide. Nothing of the picture is kept. */
export async function measure(bytes:Buffer):Promise<Omit<Measure,'w'|'h'>>{
  const small=await sharp(bytes).resize(320).median(3).png().toBuffer();
  const {data,info:{width:W,height:H}}=await sharp(small).flatten({background:'#fff'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const N=W*H,light=new Float32Array(N),slices=new Array<number>(12).fill(0);
  for(let i=0;i<N;i++){
    const [r,g,b]=[data[i*3],data[i*3+1],data[i*3+2]],hi=Math.max(r,g,b),d=hi-Math.min(r,g,b);light[i]=.2126*r+.7152*g+.0722*b;
    if(hi>60&&d/hi>.35)slices[Math.floor((hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4)*2)%12]++;
  }
  let edges=0;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(Math.abs(light[i+1]-light[i-1])+Math.abs(light[i+W]-light[i-W])>48)edges++;}
  // Neighbouring slices of the color wheel are one family; under 2% of the picture does not count.
  const on=slices.map(n=>n/N>.02),hues=on.every(Boolean)?4:on.filter((v,i)=>v&&!on[(i+11)%12]).length;
  return {hues,clutter:Math.round(edges/N*1000)/10};
}
/** The color a picture stands on: the largest group of near colors, where the outer edge counts three times. */
export async function groundOf(bytes:Buffer):Promise<string>{
  const {data,info:{width:W,height:H}}=await sharp(bytes).resize(64,64,{fit:'fill'}).flatten({background:'#fff'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const px=Array.from({length:W*H},(_,i)=>({c:[data[i*3],data[i*3+1],data[i*3+2]],w:Math.min(i%W,W-1-i%W,Math.floor(i/W),H-1-Math.floor(i/W))<7?3:1}));
  const near=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<26;
  const bins=new Map<string,number>();for(const {c,w} of px){const k=c.map(v=>Math.floor(v/20)).join();bins.set(k,(bins.get(k)??0)+w);}
  let best:{at:number[];n:number}={at:[0,0,0],n:-1};
  for(const [k] of [...bins].sort((a,b)=>b[1]-a[1]).slice(0,8)){
    let at=k.split(',').map(v=>Number(v)*20+10),n=0;
    for(let t=0;t<3;t++){const sum=[0,0,0];n=0;for(const {c,w} of px)if(near(c,at)){n+=w;c.forEach((v,i)=>{sum[i]+=v*w;});}if(n)at=sum.map(v=>v/n);}
    if(n>best.n)best={at,n};
  }
  return '#'+best.at.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
}
