import { configured } from '../storage/config';
import { safePrice,micros,type Kind,type Project } from '../domain/types';
import { composeTasteDirective } from '../domain/taste';

const BASE='https://api.venice.ai/api/v1';
export type Model={id:string;type:string;created?:number;model_spec?:{name?:string;description?:string;offline?:boolean;uncensored?:boolean;model_sets?:string[];privacy?:string;pricing?:Record<string,any>;constraints?:Record<string,unknown>;capabilities?:Record<string,unknown>}};
let cached:{at:number;models:Model[]}|undefined;

export async function catalog():Promise<Model[]>{
  if(cached&&Date.now()-cached.at<300_000)return cached.models;
  const all=await Promise.all(['text','image','inpaint','upscale','video'].map(async type=>{
    const r=await fetch(`${BASE}/models?type=${type}`,{signal:AbortSignal.timeout(15_000),cache:'no-store'});
    if(!r.ok)throw new Error('Venice model catalog is unavailable');
    return ((await r.json()).data||[]) as Model[];
  }));
  const models=all.flat().filter(m=>m.id&&!m.model_spec?.offline);
  cached={at:Date.now(),models};
  return models;
}

let cachedAll:{at:number;models:Model[]}|undefined;
/** Every model Venice lists, of every kind. The catalog is public and free to read; this is for browsing, not for running. */
export async function fullCatalog():Promise<Model[]>{
  if(cachedAll&&Date.now()-cachedAll.at<300_000)return cachedAll.models;
  const r=await fetch(`${BASE}/models?type=all`,{signal:AbortSignal.timeout(15_000),cache:'no-store'});
  if(!r.ok)throw new Error('Venice model catalog is unavailable');
  const models=(((await r.json()).data||[]) as Model[]).filter(m=>m.id&&m.type&&!m.model_spec?.offline);
  cachedAll={at:Date.now(),models};
  return models;
}

export class ProviderError extends Error{constructor(public status:number,public uncertain=false,public detail?:string){super(`Venice request returned ${status}.`);}}
/** Venice's own short reason for refusing a request. It is its message, never the prompt that was sent. */
async function reason(r:Response){
  try{const b=await r.clone().json();const m=typeof b?.error==='string'?b.error:typeof b?.error?.message==='string'?b.error.message:'';const where=b?.details&&typeof b.details==='object'?Object.keys(b.details).filter(k=>k!=='_errors').slice(0,4).join(', '):'';return (m+(where?` (${where})`:'')).replace(/\s+/g,' ').slice(0,160)||undefined;}catch{return undefined;}
}

export async function request(endpoint:string,body:unknown,timeout=120_000){
  if(!configured())throw new Error('Add a dedicated Venice key to enable generation');
  let r:Response;
  try{
    r=await fetch(`${BASE}${endpoint}`,{method:'POST',headers:{Authorization:`Bearer ${process.env.VENICE_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout),redirect:'error'});
  }catch{
    throw new ProviderError(0,true);
  }
  if(!r.ok)throw new ProviderError(r.status,r.status>=500||r.status===408,await reason(r));
  return r;
}

/**
 * Removing a background runs on a Venice endpoint whose model is not in the public catalog and has no listed price.
 * It is on only when the operator sets the price they measured on their own account (0.03 USD on 2026-12-14).
 */
export const CUTOUT_ID='bria-bg-remover';
export function cutoutModel(env:Record<string,string|undefined>=process.env):Model|undefined{
  const usd=Number(env.VENICE_BACKGROUND_REMOVE_USD);
  return configured()&&Number.isFinite(usd)&&usd>0&&usd<=.5?{id:CUTOUT_ID,type:'cutout',model_spec:{name:'Background Remover',privacy:'not specified',pricing:{cutout:{usd}}}}:undefined;
}

export function typeFor(kind:Kind){
  return kind==='cutout'?'cutout':['chat','directions','storyboard'].includes(kind)?'text':kind==='edit'?'inpaint':kind==='upscale'?'upscale':kind==='video'?'video':'image';
}

export function promptFor(kind:Kind,p:Project,prompt:string,options?:{tastePreset?:string;studioMode?:string}){
  if(kind==='video')return `The supplied image is the first frame of a five second shot. Keep the same subject, place, light and colors. The camera is free to move through the scene as directed, and the things in it move naturally. Do not add text, letters, logos, subtitles or watermarks. Direction: ${prompt}`;
  const tasteBlock=composeTasteDirective(options?.studioMode,options?.tastePreset);
  const context=`Project: ${p.title}\nBrief: ${p.brief}\nAudience: ${p.audience}\nTone: ${p.tone}\nBrand colors: ${p.colors}\nOutput ratio: ${p.format}${tasteBlock?'\n'+tasteBlock:''}`;
  if(kind==='directions')return `${context}\nReturn ONLY JSON {"directions":[{"name":"...","description":"...","prompt":"detailed image prompt without typography","palette":["#hex","#hex"]}]} with exactly three distinct creative directions. Do not assert assets are generated.`;
  if(kind==='storyboard')return `${context}\nReturn ONLY JSON {"shots":[{"title":"...","prompt":"image-to-video camera/motion prompt","caption":"short exact overlay copy","duration":5}]} with exactly three shots. Do not invent metrics or claim work is done.`;
  return `${context}\n${kind==='chat'?'Recent conversation (context only):\n'+p.messages.slice(-8).map(m=>m.role+': '+m.content.slice(0,600)).join('\n'):''}\nUser request: ${prompt}\n${kind==='image'?'Create a polished, taste-driven visual with zero AI slop. No text, logo or watermark unless explicitly requested.':''}`;
}

export async function estimate(kind:Kind,model:Model,params:Record<string,unknown>){
  if(kind==='render')return {capMicros:0,label:'Local render · no AI charge'};
  const pricing=model.model_spec?.pricing;
  if(['chat','directions','storyboard'].includes(kind)){
    const input=safePrice(pricing?.input?.usd),output=safePrice(pricing?.output?.usd);
    if(input===null||output===null)throw new Error('This model has no usable text price; choose another');
    const bytes=Buffer.byteLength(String(params.prompt));
    const cap=micros(((bytes+4096)*input+1200*output)/1_000_000*1.2);
    if(cap>50_000)throw new Error('This text model exceeds the $0.05 request cap');
    return {capMicros:cap,label:'Conservative text cost reserve; unused capacity is not shown as actual spend'};
  }
  if(kind==='video'){
    const r=await request('/video/quote',videoOptions(model,String(params.format)),30_000);
    const q=await r.json();
    const price=safePrice(q.quote??q.price??q.price_usd??q.total_price);
    if(!price)throw new Error('Venice returned no usable video quote');
    const cap=micros(price*1.05);
    if(cap>1_500_000)throw new Error('This video exceeds the $1.50 per-shot test cap');
    return {capMicros:cap,label:'Venice video quote + 5% budget safety reserve'};
  }
  if(kind==='cutout'){
    const measured=safePrice(pricing?.cutout?.usd);
    if(!measured)throw new Error('Background removal has no price set on this server');
    return {capMicros:micros(measured*1.05),label:'Price measured on this server + 5% budget safety reserve'};
  }
  if(kind==='upscale'){
    // Venice lists one price for doubling and one for four times. Nothing else is quoted.
    const listed=safePrice(pricing?.upscale?.[params.scale===4?'4x':'2x']?.usd);
    if(!listed)throw new Error('This upscale model has no listed price; choose another');
    if(listed>.5)throw new Error('This upscale exceeds the $0.50 per-image test cap');
    return {capMicros:micros(listed*1.05),label:'Catalog price + 5% budget safety reserve'};
  }
  const price=kind==='edit'?editPrice(model):imagePlan(model,String(params.format??'1:1')).usd;
  if(!price)throw new Error(kind==='edit'?'This edit model has additional reference pricing or resolution tiers that are not quoted yet; choose a fixed-price edit model':'This model has no fixed generation price; choose another');
  if(price>.5)throw new Error('This image exceeds the $0.50 per-image test cap');
  const rawVariants=typeof params.variants==='number'?Math.floor(params.variants):1;
  const variants=kind==='image'?Math.min(4,Math.max(1,rawVariants)):1;
  const total=price*variants;
  if(total>2)throw new Error('This batch exceeds the $2.00 per-batch test cap');
  return {capMicros:micros(total*1.05),label:variants>1?`${variants} variants × catalog price + 5% safety reserve`:'Catalog price + 5% budget safety reserve'};
}

/** One edit sends one picture. Models that charge per input picture add that to the base price; models priced by resolution are not quoted yet. */
function editPrice(model:Model){
  const p=(model.model_spec?.pricing??{}) as Record<string,any>,base=safePrice(p.inpaint?.usd);
  if(!base||p.resolutions||p.quality)return null;
  if(!p.inputImages)return base;
  const included=Number(p.inputImages.included),extra=safePrice(p.inputImages.additional?.usd);
  if(!Number.isInteger(included)||included<0)return null;
  if(included>=1)return base;
  return extra?base+extra:null;
}
/** How an image model wants its size, and what one image then costs. Follows Venice's three sizing families. */
export type ImageSize={width?:number;height?:number;aspect_ratio?:string;resolution?:string;quality?:string};
/** Every shape Blew offers, as Venice names it. */
export const SHAPES=['16:9','1:1','9:16','4:5','3:2','2:3','3:4','21:9'] as const;
// Sent to models that list shapes; the model snaps to the listed shape nearest to this width and height.
const SNAP:Record<string,[number,number]>={'16:9':[1360,768],'1:1':[1024,1024],'9:16':[768,1360],'4:5':[1024,1280],'3:2':[1248,832],'2:3':[832,1248],'3:4':[960,1280],'21:9':[1344,576]};
// Sent to models that draw the exact canvas asked for: no side above 1280, both sides a multiple of 8.
const EXACT:Record<string,[number,number]>={'16:9':[1280,720],'1:1':[1024,1024],'9:16':[720,1280],'4:5':[1024,1280],'3:2':[1248,832],'2:3':[832,1248],'3:4':[960,1280],'21:9':[1232,528]};
export function imagePlan(model:Model,format:string):{fields:ImageSize;usd:number|null}{
  const c=(model.model_spec?.constraints??{}) as Record<string,unknown>,p=(model.model_spec?.pricing??{}) as Record<string,any>;
  const ratios=Array.isArray(c.aspectRatios)?c.aspectRatios as unknown[]:[],tiers=Array.isArray(c.resolutions)?(c.resolutions as unknown[]).filter((t):t is string=>typeof t==='string'):[];
  if(tiers.length){
    // Resolution tiers: the size and the quality are named in the request, so the price is the one listed for exactly that pair.
    if(!ratios.includes(format))throw new Error('This model does not make that shape');
    const tier=tiers.includes('1K')?'1K':tiers[0],qualities=Array.isArray(c.qualities)?(c.qualities as unknown[]).filter((q):q is string=>typeof q==='string'):[];
    const quality=qualities.length?(qualities.includes('medium')?'medium':qualities[0]):undefined;
    return {fields:{aspect_ratio:format,resolution:tier,...(quality?{quality}:{})},usd:safePrice(quality?p.quality?.[tier]?.[quality]?.usd:p.resolutions?.[tier]?.usd)};
  }
  const usd=safePrice(p.generation?.usd);
  // Models that list shapes pick the nearest one from width and height, as measured with the default model.
  // A shape the model does not list is refused here, before a price is quoted.
  if(ratios.length){
    if(!ratios.includes(format)||!SNAP[format])throw new Error('This model does not make that shape');
    return {fields:{width:SNAP[format][0],height:SNAP[format][1]},usd};
  }
  // Exact-canvas models refuse any side above 1280.
  if(!EXACT[format])throw new Error('This model does not make that shape');
  return {fields:{width:EXACT[format][0],height:EXACT[format][1]},usd};
}
/** True when this model can make a picture in this shape. */
export function makesShape(model:Model,format:string){try{imagePlan(model,format);return true;}catch{return false;}}
export function imageBody(model:Model,prompt:string,format:string,variants=1,extra:{seed?:unknown;avoid?:unknown}={}){
  const dimensions=imagePlan(model,format).fields;
  const constraints=model.model_spec?.constraints;
  const max=typeof constraints?.promptCharacterLimit==='number'?constraints.promptCharacterLimit:6000;
  if(prompt.length>max)throw new Error(`Prompt is longer than this model supports (${max} characters)`);
  const safeVariants=Math.min(4,Math.max(1,Math.floor(Number.isFinite(variants)?variants:1)));
  // A customer's picture should not carry the provider's mark. Venice may still add it for some content.
  return {model:model.id,prompt,format:'png',return_binary:false,variants:safeVariants,embed_exif_metadata:false,enhance_prompt:false,hide_watermark:true,...dimensions,
    ...(Number.isInteger(extra.seed)&&Number(extra.seed)>0?{seed:Number(extra.seed)}:{}),...(typeof extra.avoid==='string'&&extra.avoid.trim()?{negative_prompt:extra.avoid.trim().slice(0,300)}:{})};
}

export function videoOptions(model:Model,format:string){
  const c=model.model_spec?.constraints||{};
  if(c.model_type!=='image-to-video')throw new Error('Choose an image-to-video model');
  if(Array.isArray(c.durations)&&!c.durations.includes('5s'))throw new Error('This model does not support 5-second shots');
  if(Array.isArray(c.resolutions)&&c.resolutions.length&&!c.resolutions.includes('720p'))throw new Error('This model does not support 720p');
  const ratios=Array.isArray(c.aspect_ratios)?c.aspect_ratios:[];
  if(ratios.length&&!ratios.includes(format))throw new Error('This model does not support the project aspect ratio');
  return {model:model.id,duration:'5s',...(Array.isArray(c.resolutions)&&c.resolutions.length?{resolution:'720p'}:{}),...(ratios.length?{aspect_ratio:format}:{}),...(c.audio_configurable?{audio:false}:{})};
}
