import { configured } from '../storage/config';
import { safePrice,micros,type Kind,type Project } from '../domain/types';
import { composeTasteDirective } from '../domain/taste';

const BASE='https://api.venice.ai/api/v1';
export type Model={id:string;type:string;model_spec?:{name?:string;offline?:boolean;privacy?:string;pricing?:Record<string,{usd?:number}>;constraints?:Record<string,unknown>;capabilities?:Record<string,unknown>}};
let cached:{at:number;models:Model[]}|undefined;

export async function catalog():Promise<Model[]>{
  if(cached&&Date.now()-cached.at<300_000)return cached.models;
  const all=await Promise.all(['text','image','inpaint','video'].map(async type=>{
    const r=await fetch(`${BASE}/models?type=${type}`,{signal:AbortSignal.timeout(15_000),cache:'no-store'});
    if(!r.ok)throw new Error('Venice model catalog is unavailable');
    return ((await r.json()).data||[]) as Model[];
  }));
  const models=all.flat().filter(m=>m.id&&!m.model_spec?.offline);
  cached={at:Date.now(),models};
  return models;
}

export class ProviderError extends Error{constructor(public status:number,public uncertain=false){super(`Venice request returned ${status}.`);}}

export async function request(endpoint:string,body:unknown,timeout=120_000){
  if(!configured())throw new Error('Add a dedicated Venice key to enable generation');
  let r:Response;
  try{
    r=await fetch(`${BASE}${endpoint}`,{method:'POST',headers:{Authorization:`Bearer ${process.env.VENICE_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout),redirect:'error'});
  }catch{
    throw new ProviderError(0,true);
  }
  if(!r.ok)throw new ProviderError(r.status,r.status>=500||r.status===408);
  return r;
}

export function typeFor(kind:Kind){
  return ['chat','directions','storyboard'].includes(kind)?'text':kind==='edit'?'inpaint':kind==='video'?'video':'image';
}

export function promptFor(kind:Kind,p:Project,prompt:string,options?:{tastePreset?:string;studioMode?:string}){
  if(kind==='video')return `Animate only the supplied reference image. Preserve its subject, background, composition and colors. Do not add text, letters, logos, subtitles, watermarks or new objects. Motion direction: ${prompt}`;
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
  if(kind==='edit'&&pricing?.inputImages)throw new Error('This edit model has additional reference pricing; choose a fixed-price edit model');
  const price=safePrice(kind==='edit'?pricing?.inpaint?.usd:pricing?.generation?.usd);
  if(!price)throw new Error('This model has no fixed generation price; choose another');
  if(price>.5)throw new Error('This image exceeds the $0.50 per-image test cap');
  const rawVariants=typeof params.variants==='number'?Math.floor(params.variants):1;
  const variants=kind==='image'?Math.min(4,Math.max(1,rawVariants)):1;
  const total=price*variants;
  if(total>2)throw new Error('This batch exceeds the $2.00 per-batch test cap');
  return {capMicros:micros(total*1.05),label:variants>1?`${variants} variants × catalog price + 5% safety reserve`:'Catalog price + 5% budget safety reserve'};
}

export function imageBody(model:Model,prompt:string,format:string,variants=1){
  const dimensions=format==='9:16'?{width:768,height:1360}:format==='16:9'?{width:1360,height:768}:{width:1024,height:1024};
  const constraints=model.model_spec?.constraints;
  const max=typeof constraints?.promptCharacterLimit==='number'?constraints.promptCharacterLimit:6000;
  if(prompt.length>max)throw new Error(`Prompt is longer than this model supports (${max} characters)`);
  const safeVariants=Math.min(4,Math.max(1,Math.floor(Number.isFinite(variants)?variants:1)));
  return {model:model.id,prompt,format:'png',return_binary:false,variants:safeVariants,embed_exif_metadata:false,enhance_prompt:false,...dimensions};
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
