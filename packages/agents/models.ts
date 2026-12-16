import {z} from 'zod';
import {configured} from '../storage/config';
import {fullCatalog,type Model} from '../venice/client';

// Venice's live model catalog, as an assistant can browse it. Reading it is free and needs no account.
// A model only runs here once the operator has switched it on, so nothing unmeasured can be charged.
export const TASKS={image:'image',edit:'inpaint',video:'video',upscale:'upscale',speech:'tts',music:'music',transcribe:'asr',text:'text',embedding:'embedding'} as const;
export type Task=keyof typeof TASKS;
export type Runnable='image'|'edit'|'upscale'|'video';
const TASK_OF=Object.fromEntries(Object.entries(TASKS).map(([task,type])=>[type,task])) as Record<string,Task>;
const ENV:Record<Runnable,[string,string]>={image:['VENICE_IMAGE_MODEL','VENICE_IMAGE_MODELS'],edit:['VENICE_EDIT_MODEL','VENICE_EDIT_MODELS'],upscale:['VENICE_UPSCALE_MODEL','VENICE_UPSCALE_MODELS'],video:['VENICE_VIDEO_MODEL','VENICE_VIDEO_MODELS']};
export const MODEL_ID=/^[\w./:-]{2,80}$/;

/** Model ids this server may run for a task: the default first, then the operator's list of other measured models. */
export function enabled(task:Runnable):string[]{
  if(!configured())return [];
  const [one,many]=ENV[task];
  return [...new Set([process.env[one],...(process.env[many]??'').split(',')].map(s=>s?.trim()).filter((s):s is string=>!!s&&MODEL_ID.test(s)))];
}

export const findInput=z.strictObject({
  task:z.enum(Object.keys(TASKS) as [Task,...Task[]]).optional().describe('What the model is for. Leave out to search every kind.'),
  query:z.string().trim().max(80).optional().describe('Words to look for in the name or description, such as “photoreal”, “fast”, “typography” or a maker’s name'),
  runs_here:z.boolean().default(false).describe('Only models this Blew server can run today'),
  limit:z.number().int().min(1).max(25).default(8)
});

const usd=(v:unknown)=>typeof v==='object'&&v!==null&&typeof (v as {usd?:unknown}).usd==='number'&&Number.isFinite((v as {usd:number}).usd)?(v as {usd:number}).usd:undefined;
// One credit is one US cent. Rounded up to a tenth, and never shown as less than it costs.
const toCredits=(dollars:number)=>Math.ceil(Math.round(dollars*1e6)/1e3)/10;
/** Venice's nested {usd, diem} prices as plain dollar numbers. */
function dollars(v:unknown,depth=0):unknown{
  const one=usd(v);
  if(one!==undefined)return one;
  if(typeof v!=='object'||v===null||depth>3)return undefined;
  const out=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,dollars(x,depth+1)]).filter(([,x])=>x!==undefined&&!(typeof x==='object'&&!Object.keys(x as object).length)).slice(0,8));
  return Object.keys(out).length?out:undefined;
}
function price(m:Model){
  const p=m.model_spec?.pricing as Record<string,unknown>|undefined;
  if(m.type==='image'||m.type==='inpaint'){
    const fixed=usd(p?.[m.type==='image'?'generation':'inpaint']);
    if(fixed!==undefined)return {credits:toCredits(fixed),per:'image'};
    const sizes=Object.values((p?.resolutions??{}) as Record<string,unknown>).map(usd).filter((v):v is number=>v!==undefined);
    if(sizes.length)return {credits_from:toCredits(Math.min(...sizes)),per:'image',note:'Priced by resolution.'};
  }
  if(m.type==='upscale'){const twice=usd((p?.upscale as Record<string,unknown>|undefined)?.['2x']);if(twice!==undefined)return {credits:toCredits(twice),per:'image',note:'For doubling each side. Four times costs more.'};}
  if(m.type==='video')return {note:'Venice quotes each clip. create_video returns the exact price.'};
  const listed=dollars(p);
  return listed===undefined?undefined:{listed_usd:listed,note:'Venice’s listed price, in the units Venice uses for this kind of model.'};
}
const list=(v:unknown,max=8)=>Array.isArray(v)&&v.length?v.filter(x=>typeof x==='string').slice(0,max):undefined;
function limits(m:Model){
  const c=(m.model_spec?.constraints??{}) as Record<string,unknown>;
  const out={ratios:list(c.aspectRatios??c.aspect_ratios),durations:list(c.durations),resolutions:list(c.resolutions),prompt_characters:typeof (c.promptCharacterLimit??c.prompt_character_limit)==='number'?c.promptCharacterLimit??c.prompt_character_limit:undefined};
  return Object.values(out).some(v=>v!==undefined)?out:undefined;
}
const fold=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const firstSentence=(s='')=>{const one=s.split(/(?<=[.!?])\s/)[0]??'';return one.length>220?one.slice(0,217).trimEnd()+'…':one;};

/**
 * What one run is quoted at, in credits: Venice's listed price plus the 5% a quote sets aside, rounded up the same way the quote is.
 * Pages use this so none of them shows less than the tool asks for. Nothing for a model Venice quotes run by run.
 */
export function quotedCredits(p:unknown){
  const v=p as {credits?:number;credits_from?:number}|undefined,n=v?.credits??v?.credits_from;
  return n===undefined?undefined:Math.ceil(Math.round(n*1050)/100)/10;
}
export type ModelEntry=Awaited<ReturnType<typeof findModels>>['models'][number];
/** `all` is for Blew's own pages, which list the whole catalog. The tool input cannot set it. */
export async function findModels(input:z.output<typeof findInput>&{all?:boolean}){
  // Adult models are in Venice's catalog. They are out of place in a tool for launch posts, so they are never listed.
  const all=(await fullCatalog()).filter(m=>TASK_OF[m.type]&&!m.model_spec?.uncensored&&!m.model_spec?.model_sets?.includes('uncensored'));
  const here:Record<Runnable,string[]>={image:enabled('image'),edit:enabled('edit'),upscale:enabled('upscale'),video:enabled('video')};
  const runs=(m:Model)=>{const task=TASK_OF[m.type];return (task==='image'||task==='edit'||task==='upscale'||task==='video')&&here[task].includes(m.id);};
  const words=fold(input.query??'').split(' ').filter(w=>w.length>1);
  const scored=all.filter(m=>(!input.task||m.type===TASKS[input.task])&&(!input.runs_here||runs(m))).map(m=>{
    const strong=` ${fold(m.id+' '+(m.model_spec?.name??''))} `,weak=` ${fold((m.model_spec?.description??'')+' '+(m.model_spec?.model_sets??[]).join(' ')+' '+String((m.model_spec?.constraints as Record<string,unknown>|undefined)?.model_type??''))} `;
    const score=words.reduce((n,w)=>n+(strong.includes(' '+w)?3:weak.includes(' '+w)?1:0),0);
    return {m,score,pick:m.model_spec?.model_sets?.some(s=>s==='venice_recommendations'||s==='featured')?1:0};
  }).filter(x=>!words.length||x.score>0).sort((a,b)=>Number(runs(b.m))-Number(runs(a.m))||b.score-a.score||b.pick-a.pick||(b.m.created??0)-(a.m.created??0));
  const tasks:Partial<Record<Task,number>>={};
  for(const m of all)tasks[TASK_OF[m.type]]=(tasks[TASK_OF[m.type]]??0)+1;
  return {
    provider:'Venice',venice_catalog:all.length,by_task:tasks,matches:scored.length,
    models:scored.slice(0,input.all?scored.length:input.limit).map(({m})=>({id:m.id,name:m.model_spec?.name??m.id,task:TASK_OF[m.type],made_for:(m.model_spec?.constraints as Record<string,unknown>|undefined)?.model_type as string|undefined,
      about:firstSentence(m.model_spec?.description),privacy:m.model_spec?.privacy??'not specified',price:price(m),limits:limits(m),runs_here:runs(m)})),
    runs_here:here,
    next:'Tell the user which models fit and what they cost. A model with runs_here true can be passed as model to create_image, edit_image or create_video, and the quote shows the exact price before anything is charged. The others are in Venice’s catalog but not switched on for this server yet. Prices are Venice’s and can change.'
  };
}
