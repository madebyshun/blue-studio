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
