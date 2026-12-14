import {spec} from './director';
import {editorial,colors} from './editorial';
import {z} from 'zod';
import {TASTE_PRESETS} from '../domain/taste';

const label=(max:number)=>z.string().trim().min(1).max(max).regex(/^[\p{L}\p{N}\p{M}\p{P}\p{Sc}+%&= ]+$/u);
export const brief=z.strictObject({
  fact:z.string().trim().max(180).optional(),composition:spec.optional(),reference:z.enum(['drink','audio','bag','pace','dew','arch']).optional(),brand:label(26),headline:label(52),detail:label(60),
  preset:z.enum(TASTE_PRESETS.map(p=>p.id) as [string,...string[]]).default('cobalt-room'),
  color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
});
export type Brief=z.output<typeof brief>;
export const direction=z.strictObject({
  motif:z.enum(['orbit','wave','stack']),
  caption:z.string().trim().min(1).max(280).regex(/^[^\x00-\x1f]+$/)
});
export const sample:Brief={brand:'Blew',headline:'Design for agents',detail:'One brief. Three formats.',preset:'cobalt-room'};
const escapeXml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function ink(bg:string){
  const l=[.2126,.7152,.0722].reduce((sum,k,i)=>{
    const v=parseInt(bg.slice(1+2*i,3+2*i),16)/255;
    return sum+k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  return l>.179?'#000000':'#ffffff';
}
export function pack(input:unknown,art?:z.output<typeof direction>,photo?:Buffer){
  const b=brief.parse(input);
  if(b.reference){
    const reference=b.reference;
    return {mode:art?'venice':'preview',brand:{brand:b.brand,preset:b.preset,color:b.color||colors[reference],reference,...(b.composition?{composition:b.composition}:{})},motif:reference,caption:art?.caption??b.headline+' — '+b.detail,files:editorial(b,reference,photo?.toString('base64'))};
  }
  const preset=TASTE_PRESETS.find(p=>p.id===b.preset)!;
  const bg=b.color??preset.palette[0],fg=ink(bg);
  const index=TASTE_PRESETS.indexOf(preset);
  const motif=art?.motif??(['orbit','wave','stack'] as const)[TASTE_PRESETS.indexOf(preset)%3];
  const files=([[1200,630],[1080,1080],[1080,1920]] as const).map(([w,h])=>{
    const wide=w>h,story=h>w;
    const text=(value:string,y:number,max:number,width:number,weight=500)=>{
      const size=Math.min(max,width/Math.max(1,Array.from(value).length*.79));
      return `<text x="72" y="${y}" font-size="${size}" font-weight="${weight}" letter-spacing="${-size*.035}">${escapeXml(value)}</text>`;
    };
    const lines:string[]=[];
    for(const word of b.headline.split(/ +/)){
      if(lines.length&&lines.at(-1)!.length+word.length<16)lines[lines.length-1]+=' '+word;
      else lines.push(word);
    }
    const step=Math.min(wide?(photo?92:144):106,(wide?310:story?500:282)/lines.length);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="100%" height="100%" fill="${bg}"/>
<g fill="${fg}" font-family="Helvetica,Arial,sans-serif">
${text(b.brand,story?186:88,36,w-160,700)}
<path stroke="${fg}" d="M72 ${story?230:120}h${w-144}" opacity=".6"/>
<g transform="translate(${wide?897:540} ${wide?356:story?700:368}) scale(${story?1.81:wide?1:.96})" fill="none" color="${fg}" stroke="${fg}" stroke-width="2.3">${photo?`<image x="-189" y="-189" width="378" height="378" href="data:image/jpeg;base64,${photo.toString('base64')}"/>`:''}</g>
${lines.map((s,i)=>text(s,h-(wide?175:story?382:180)-(lines.length-i-1)*step,step*.97,wide?(photo?558:1080):930,700)).join('')}
${text(b.detail,h-(story?230:76),32,wide?560:928)}
</g></svg>`;
    return {name:`social-${w}x${h}.svg`,width:w,height:h,svg};
  });
  return {mode:art?'venice':'preview',brand:{brand:b.brand,preset:b.preset,color:bg,...(b.reference?{reference:b.reference}:{})},motif,caption:art?.caption??b.headline+' — '+b.detail,files};
}
