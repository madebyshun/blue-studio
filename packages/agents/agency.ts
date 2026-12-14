import {z} from 'zod';
import {brief,type Brief} from './pack';
import {layout,explore,spec,blindQuestions,type Composition} from './director';
import type {Intent} from './deliverables';
import {styleDNA} from './directions';

export const evidence=z.strictObject({
  name:z.string().trim().min(1).max(60),
  source:z.string().trim().url().max(300).refine(s=>s.startsWith('https://')&&URL.canParse(s)&&!new URL(s).username&&!new URL(s).password),
  claim:z.string().trim().min(5).max(240),
  color:z.string().regex(/^#[\da-f]{6}$/i).optional()
});
export type Rival=z.output<typeof evidence>;
export const demoResearch:Rival[]=[
 {name:'Kimino',source:'https://us.kimino.com/products/yuzu-sparkling-water',claim:'Emphasizes the origin of hand-picked Shikoku yuzu and regional Japanese water.'},
 {name:'Moshi',source:'https://tastemoshi.com/collections/yuzu-sparkling-drinks',claim:'Offers original sparkling yuzu alongside multiple flavor variants and variety packs.'}
];
export const agencyInput=z.strictObject({brief,role:z.enum(['Designer','Agency','Marketer']),audience:z.string().trim().min(1).max(90),cta:z.string().trim().min(1).max(60),alternative:z.string().trim().min(1).max(52),rivals:z.array(evidence).max(6).default([]),seed:z.number().int().min(0).max(99999).default(1),notes:z.string().max(700).default('')});
export const reviewSchema=z.strictObject({version:z.literal(1),proof:z.string().regex(/^[0-9a-f]{64}$/),answers:z.array(z.string().trim().min(1).max(500)).length(5)});
export type Review=z.output<typeof reviewSchema>;
const words=(s:string)=>new Set(s.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]);
function proximity(a:string,b:string){
 const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const second=rgb(b);
 return Math.hypot(...rgb(a).map((n,i)=>n-second[i]));
}
export function strategy(b:Brief,i:Intent,rivals:Rival[]){
 const fact=b.fact?.trim()||'';
 const vocabulary=words(fact);
 const comparisons=rivals.map(r=>({...r,sharedTerms:[...words(r.claim)].filter(t=>vocabulary.has(t))}));
 const candidates=[...new Set([b.color,...styleDNA(b.reference!).palette].filter((v):v is string=>!!v))];
 const competitors=rivals.flatMap(r=>r.color?[r.color]:[]);
 const suggested=competitors.length?candidates.sort((a,b)=>Math.min(...competitors.map(c=>proximity(b,c)))-Math.min(...competitors.map(c=>proximity(a,c))))[0]:null;
 return {positioning:fact?`${b.brand} for ${i.audience} — ${fact}`:'Add a verifiable detail before approving the campaign.',action:i.cta,comparisons,suggested,
  note:'Source notes are supplied evidence. Shared words and RGB distance do not establish uniqueness.'};
}
export function critic(b:Brief,c:Composition,i:Intent){
 const formats=[[1200,630],[1080,1080],[1080,1920]];
 const checks=formats.map(([w,h])=>{
   const r=layout(b,c,w,h);
   return {format:w+'×'+h,contrast:+r.contrastRatio.toFixed(2),headline:Math.floor(r.headlineSize),warnings:r.warnings};
 });
 const issues=[...new Set(checks.flatMap(x=>x.warnings))];
 if(!b.fact?.trim())issues.push('Add a verified product fact.');
 if(!i.audience.trim()||!i.cta.trim())issues.push('Define the intended buyer and action.');
 if(b.headline.toLowerCase().trim()===i.alternative.toLowerCase().trim())issues.push('Differentiate the test headline.');
 if(checks.some(x=>x.contrast<4.5))issues.push('Increase text contrast.');
 const readable=Math.min(...checks.map(x=>x.headline/parseInt(x.format)));
 return {checks,issues,rank:Math.round(100*readable)-10*issues.length,scope:'Layout and copy checks only. Verify imagery, rights and factual claims separately.'};
}
export function recommend(b:Brief,i:Intent,options:Composition[]){
 return options.map((idea,index)=>({idea,index,...critic(b,idea,i)})).sort((a,b)=>b.rank-a.rank||a.index-b.index);
}
export function agencyPlan(input:unknown){
 const data=agencyInput.parse(input),{brief:b,rivals,notes,role,seed,...i}=data;
 if(!b.reference)throw Error('Reference required');
 const research=strategy(b,i,rivals);
 const directions=explore(b,[research.positioning,role,i.cta,notes,...rivals.map(r=>r.claim)].join(' '),seed);
 const ranked=recommend(b,i,directions);
 return {research,ranked,recommended:ranked[0].index,selected:b.composition?critic(b,b.composition,i):null,
   review:{status:'pending',questions:blindQuestions},stage:!b.fact?'brief':!rivals.length?'research':!b.composition?'selection':'review'};
}
export function repair(b:Brief,i:Intent,c:Composition){
 const candidates=[c,...(['top','bottom','left','right'] as const).flatMap(edge=>[.42,.5,.6].map(share=>spec.parse({...c,edge,share,scale:1.12})))];
 return recommend(b,i,candidates)[0].idea;
}
export function reviewPacket(proof:string,images:string[]){
 if(!/^[a-f0-9]{64}$/.test(proof)||images.length!==3||images.some(x=>!/^data:image\/svg\+xml;charset=utf-8,[^"<> ]+$/.test(x)))throw Error('Invalid proof');
 return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>First impressions</title>
 <style>body{margin:5vw;font:18px system-ui;color:#141824}main{display:flex;align-items:center;gap:2%;flex-wrap:wrap}img{width:48%}img+img{width:30%}img:last-child{width:17%}textarea{display:block;width:95%;margin:10px 0 25px;padding:10px;font:inherit}button{padding:14px 24px;background:#133ce6;color:white;border:none;font:inherit}form{max-width:720px;margin:40px auto}@media(max-width:600px){main img,main img:last-child{width:100%;margin:10px 0}}</style>
 <main>${images.map(src=>'<img alt="Artwork" src="'+src+'">').join('')}</main><form><h1>First impressions</h1><p>Answer from the artwork alone. Return the downloaded response to the designer. Nothing is submitted online.</p>
 ${blindQuestions.map((q,j)=>'<label>'+q+'<textarea required maxlength="500" name="q'+j+'"></textarea></label>').join('')}
 <button>Save response</button></form><script>document.querySelector('form').onsubmit=e=>{e.preventDefault();const answers=Array.from(document.querySelectorAll('textarea'),x=>x.value.trim());if(answers.some(x=>!x)){alert('Answer each question.');return}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,proof:'${proof}',answers})],{type:'application/json'}));a.download='response.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}</script>`;
}
