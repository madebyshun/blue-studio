import {z} from 'zod';
import sharp from 'sharp';
import {now,store as defaultStore,uid,type Store} from '../storage/db';
import {mediaBytes,putMedia} from '../storage/media';
import {budgetMicros,configured} from '../storage/config';
import {catalog,estimate,imageBody,promptFor,typeFor,cutoutModel,CUTOUT_ID,SHAPES} from '../venice/client';
import {TASTE_PRESETS,composeTasteDirective} from '../domain/taste';
import {idSchema,type Asset,type Job,type Kind,type Project} from '../domain/types';
import {fetchPublicImage,signAssetAccess} from '../platform/storage';
import {CREDIT_MICROS,type Account} from '../platform/accounts';
import {signingSecret} from '../platform/site';
import {drawable} from './letters';
import {REFERENCES} from './references';
import {MODEL_ID,enabled} from './models';
import {open as payOpen} from '../platform/payments';
import {countStep} from '../storage/funnel';

// Work that belongs to a signed-in account: photos, paid images and video, saved files.
/** linkSeconds: how long file links in this reply live. Fifteen minutes unless the caller asked for longer. */
export type Context={account:Account;scopes:string[];origin:string;db?:Store;linkSeconds?:number};
export class ToolError extends Error{}
export const FORMATS={wide:'16:9',square:'1:1',story:'9:16',portrait:'4:5',photo:'3:2',poster:'2:3',print:'3:4',cinema:'21:9'} as const;
const SHAPE_NAMES=Object.keys(FORMATS) as [keyof typeof FORMATS,...(keyof typeof FORMATS)[]];
export type Format=keyof typeof FORMATS;
const MAX_FILES=1000,MAX_RUNNING=3;
const prose=(max:number)=>z.string().trim().min(3).max(max);
const looks=TASTE_PRESETS.map(t=>t.id) as [string,...string[]];
const model=z.string().regex(MODEL_ID).optional().describe('A model id from find_models with runs_here true. Leave out for the default.');

export const image=z.strictObject({
  prompt:prose(1500).describe('Subject, setting, light and framing. Leave out words to print: add those with create_post.'),
  format:z.enum(SHAPE_NAMES).default('square').describe('wide 16:9, square 1:1, story 9:16, portrait 4:5 (social feed), photo 3:2, poster 2:3, print 3:4, cinema 21:9 (banner). A model that cannot make a shape says so before any price.'),
  count:z.number().int().min(1).max(4).default(1).describe('Variations. Each one costs credits.'),
  look:z.enum(looks).optional().describe('Optional art direction preset'),
  color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Brand color to work into the picture'),
  reference_id:z.string().regex(/^\d{8,20}$/).optional().describe('An id from find_references. Guides mood and composition only.'),
  avoid:z.string().trim().min(3).max(300).optional().describe('What must not appear, as a short list: “people, cars, fog”. Sent as the negative prompt; some models ignore it.'),
  seed:z.number().int().min(1).max(999_999_999).optional().describe('A number that fixes the starting noise. The same seed, prompt and model give nearly the same picture, so change one word and keep the seed to adjust a picture you like.'),
  model
});
export const edit=z.strictObject({image_id:idSchema,change:prose(1000).describe('The one thing to change. Everything else is kept.'),model});
export const upscale=z.strictObject({image_id:idSchema.describe('The picture to enlarge'),scale:z.union([z.literal(2),z.literal(4)]).default(2).describe('2 doubles each side. 4 makes each side four times longer and costs more.'),model});
export const cutout=z.strictObject({image_id:idSchema.describe('The picture to cut the subject out of')});
export const video=z.strictObject({image_id:idSchema.describe('The still to animate'),motion:prose(800).describe('How the shot moves, in film terms: one camera move (crane up, orbit, tracking shot, dolly in, handheld), what moves in the scene (wind, water, clouds, cloth), and the light. The picture is only the first frame, so the camera can travel. A vague “slow zoom” gives a nearly still clip.'),model});
export const quoteId=z.strictObject({quote_id:idSchema});
const link_minutes=z.number().int().min(15).max(1440).default(15).describe('How long the file links should work, from 15 minutes to 24 hours (1440). Ask for longer only when the user needs to open them later.');
export const approveInput=quoteId.extend({wait_seconds:z.number().int().min(0).max(25).default(0).describe('Wait this long for the result and return the files in the same reply. Use 20 for images. Leave at 0 for video.'),link_minutes});
export const cancelInput=z.strictObject({creation_id:idSchema});
export const check=z.strictObject({creation_id:idSchema,wait_seconds:z.number().int().min(0).max(25).default(20),link_minutes});
export const list=z.strictObject({limit:z.number().int().min(1).max(50).default(12),link_minutes});
export const none=z.strictObject({});
export const photoInput=z.strictObject({url:z.string().trim().max(2000).optional().describe('A public https address of a PNG, JPEG or WebP picture, up to 8 MB. Blew downloads it into the account. Leave out to get a link where the user can drop a file from their computer.'),name:z.string().trim().max(80).optional().describe('A short label for the picture')});

const db=(c:Context)=>c.db??defaultStore();
const credits=(micros:number)=>Math.ceil(micros/CREDIT_MICROS*10)/10;
export const creditsLeft=async(c:Context)=>Math.max(0,Math.floor((c.account.creditMicros-await db(c).spentMicros(c.account.id))/CREDIT_MICROS*10)/10);

/** One quiet project per account holds everything an agent makes. */
export async function workspace(c:Context):Promise<Project>{
  const found=(await db(c).projects(c.account.id))[0];
  if(found)return found;
  return db(c).save({id:uid(),owner:c.account.id,createdAt:now(),updatedAt:now(),title:'From your agent',brief:'',audience:'',tone:'',colors:'',format:'1:1',directions:[],shots:[],messages:[],sample:false});
}
export const mediaLink=(c:Context,a:Pick<Asset,'id'|'filename'>,ext=a.filename.split('.').pop()!)=>`${c.origin}/api/v1/media/${a.id}.${ext}?${signAssetAccess(a.id,c.account.id,signingSecret(),c.linkSeconds??900).query}`;
const linkLife=(c:Context)=>{const m=Math.round((c.linkSeconds??900)/60);return m>=120?`${Math.round(m/60)} hours`:`${m} minutes`;};

export async function saveFile(c:Context,bytes:Buffer|string,file:{ext:'png'|'svg';label:string;prompt:string;model:string}){
  const p=await workspace(c),files=await db(c).assets(p.id,c.account.id);
  if(files.length>=MAX_FILES)throw new ToolError(`This account holds ${MAX_FILES} files, which is the limit. Delete some on the account page.`);
  const id=uid(),filename=`${id}.${file.ext}`;
  await putMedia(filename,bytes);
  return db(c).addAsset({id,projectId:p.id,owner:c.account.id,parentId:null,kind:'image',filename,mime:file.ext==='svg'?'image/svg+xml':'image/png',label:file.label.slice(0,80),createdAt:now(),sample:false,prompt:file.prompt,model:file.model});
}
export async function addPhoto(c:Context,bytes:Buffer,name:string){
  if(bytes.length>8*1024*1024)throw new ToolError('Use an image under 8 MB.');
  let png:Buffer;
  try{
    const img=sharp(bytes,{limitInputPixels:40_000_000}),{format}=await img.metadata();
    if(!['png','jpeg','webp'].includes(format||''))throw new Error();
    png=await img.rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true}).png().toBuffer();
  }catch{throw new ToolError('Use a PNG, JPEG or WebP image.');}
  return saveFile(c,png,{ext:'png',label:name.replace(/\p{C}/gu,'')||'Photo',prompt:'Uploaded photo',model:'upload'});
}
export async function photo(c:Context,id:string){
  let a:Asset;
  try{a=await db(c).asset(id,c.account.id);}catch{throw new ToolError('No image with that id in this account. Call list_creations to see what is there.');}
  if(a.kind!=='image'||a.mime==='image/svg+xml')throw new ToolError('Use a photo or a generated image, not a video or an SVG post.');
  return a;
}
export async function photoData(c:Context,id:string){
  const file=await mediaBytes((await photo(c,id)).filename);
  return 'data:image/jpeg;base64,'+(await sharp(file).resize({width:1300,height:1300,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:84}).toBuffer()).toString('base64');
}
const BASIC=['16:9','1:1','9:16'];
/** The shape nearest to the picture, out of the ones allowed. */
async function ratioOf(a:Asset,allowed:readonly string[]=BASIC):Promise<string>{
  const {width=1,height=1}=await sharp(await mediaBytes(a.filename)).metadata(),r=Math.log(width/height);
  const value=(f:string)=>{const [w,h]=f.split(':').map(Number);return w/h;};
  return allowed.map(f=>[f,Math.abs(Math.log(value(f))-r)] as const).sort((x,y)=>x[1]-y[1])[0][0];
}
/** An edit keeps the shape of its picture when the edit model lists that shape; otherwise the nearest of wide, square and story. */
async function editShape(a:Asset,chosen?:string){
  const id=chosen??enabled('edit')[0],m=(await catalog().catch(()=>[])).find(x=>x.id===id&&x.type===typeFor('edit'));
  const listed=((m?.model_spec?.constraints as {aspectRatios?:unknown}|undefined)?.aspectRatios),ok=Array.isArray(listed)?SHAPES.filter(s=>listed.includes(s)):[];
  return ratioOf(a,ok.length?ok:BASIC);
}

export function imagePrompt(i:z.output<typeof image>){
  const ref=i.reference_id?REFERENCES.find(r=>r.id===i.reference_id):undefined;
  if(i.reference_id&&!ref)throw new ToolError('That reference_id is not in the gallery. Call find_references first.');
  return [i.prompt,i.color&&`Work the color ${i.color} into the scene.`,i.look&&composeTasteDirective(undefined,i.look),
    ref&&`Mood and composition only, without copying any existing artwork, brand or person: ${ref.look.join(', ')}.`,
    'A finished, believable image with one clear subject. No text, letters, logos or watermarks.'].filter(Boolean).join('\n');
}

async function quote(c:Context,kind:Extract<Kind,'image'|'edit'|'upscale'|'cutout'|'video'>,params:Record<string,unknown>,summary:string,chosen?:string){
  if(!configured())throw new ToolError('Image and video generation is switched off on this server.');
  // Only models the operator switched on can run. Any other id is refused before a price is asked for.
  if(kind==='cutout'&&!cutoutModel())throw new ToolError('Removing backgrounds is not switched on for this server. Nothing was charged.');
  const allowed=kind==='cutout'?[CUTOUT_ID]:enabled(kind),wanted=chosen??allowed[0];
  if(chosen&&!allowed.includes(chosen))throw new ToolError(`That model is not switched on for this server. Nothing was charged. For ${kind} these run here: ${allowed.join(', ')||'none yet'}. Call find_models with runs_here to see them.`);
  const model=kind==='cutout'?cutoutModel():(await catalog().catch(()=>{throw new ToolError('Venice is not answering right now. Nothing was charged. Try again in a minute.');})).find(m=>m.id===wanted&&m.type===typeFor(kind));
  if(!model)throw new ToolError('The model for this is not available right now. Nothing was charged.');
  if(kind==='image'){try{imageBody(model,String(params.prompt),String(params.format),Number(params.variants));}catch(e){throw new ToolError(`${e instanceof Error?e.message:'This request does not fit the model'}. Nothing was charged. Pick another shape or another model with find_models.`);}}
  const {capMicros}=await estimate(kind,model,params).catch(()=>{throw new ToolError('Venice did not return a usable price. Nothing was charged.');});
  const left=await creditsLeft(c);
  if(credits(capMicros)>left)throw new ToolError(c.account.waiting&&!left?`This would cost ${credits(capMicros)} credits. This account is on the early-access list and has no credits yet. One email arrives when they are ready. Nothing was charged. Posts, logos, brand kits and references are free meanwhile.${payOpen()?` Credits can also be bought at ${c.origin}/account`:''}`
    :`This needs ${credits(capMicros)} credits and the account has ${left}. Nothing was charged.${payOpen()?` Add credits at ${c.origin}/account`:''}`);
  if(await db(c).exposureMicros(c.account.id,capMicros)>budgetMicros())throw new ToolError(`Trial generation is paused because the shared trial budget is used up. Nothing was charged.${payOpen()?` Credits you buy are not affected: ${c.origin}/account`:''}`);
  const q=await db(c).quote(c.account.id,(await workspace(c)).id,kind,model.id,params,capMicros);
  return {quote_id:q.id,kind,summary,credits:credits(capMicros),credits_left:left,expires_at:q.expiresAt,model:model.model_spec?.name||model.id,provider:'Venice',privacy:model.model_spec?.privacy||'not specified',
    next:'Nothing has run yet. Tell the user the cost in credits and ask. Call approve_quote only after they agree.'};
}
export const quoteImage=(c:Context,i:z.output<typeof image>)=>quote(c,'image',{kind:'image',prompt:imagePrompt(i),format:FORMATS[i.format],variants:i.count,label:i.prompt.slice(0,65),...(i.seed?{seed:i.seed}:{}),...(i.avoid?{avoid:i.avoid}:{})},`${i.count} ${i.format} image${i.count>1?'s':''}.`,i.model);
export async function quoteEdit(c:Context,i:z.output<typeof edit>){
  const a=await photo(c,i.image_id);
  return quote(c,'edit',{kind:'edit',assetId:a.id,format:await editShape(a,i.model),label:i.change.slice(0,65),prompt:`Change only this: ${i.change}\nKeep everything else in the picture exactly as it is: subject, framing, light, colors and any existing lettering.`},'One edited image. The original stays.',i.model);
}
export async function quoteUpscale(c:Context,i:z.output<typeof upscale>){
  const a=await photo(c,i.image_id),{width=0,height=0}=await sharp(await mediaBytes(a.filename)).metadata();
  if(width*height<65_536)throw new ToolError('That picture is too small to enlarge.');
  if(width*height*i.scale*i.scale>16_777_216)throw new ToolError(i.scale===4?'At four times this picture would be larger than Venice allows. Try scale 2.':'This picture is already as large as Venice can make it.');
  return quote(c,'upscale',{kind:'upscale',assetId:a.id,scale:i.scale,format:await ratioOf(a),label:`${a.label.slice(0,55)} (${i.scale}x)`,prompt:'Enlarge without changing the picture.'},`The same picture at ${width*i.scale} by ${height*i.scale} pixels. The original stays.`,i.model);
}
export async function quoteCutout(c:Context,i:z.output<typeof cutout>){
  const a=await photo(c,i.image_id);
  return quote(c,'cutout',{kind:'cutout',assetId:a.id,format:await ratioOf(a),label:`${a.label.slice(0,50)} (no background)`,prompt:'Remove the background.'},'The same picture as a PNG with a see-through background. The original stays.');
}
export async function quoteVideo(c:Context,i:z.output<typeof video>){
  const a=await photo(c,i.image_id),format=await ratioOf(a);
  return quote(c,'video',{kind:'video',assetId:a.id,format,label:i.motion.slice(0,65),prompt:promptFor('video',await workspace(c),i.motion)},'One five second clip from this image, without sound.',i.model);
}

export async function approve(c:Context,id:string){
  if((await db(c).jobs(c.account.id)).filter(j=>['queued','submitting','processing'].includes(j.state)).length>=MAX_RUNNING)throw new ToolError(`${MAX_RUNNING} creations are already running. Wait for one to finish.`);
  let job:Job;
  try{job=await db(c).approve(id,c.account.id,undefined,c.account.creditMicros);}
  catch(e){
    const m=e instanceof Error?e.message:'';
    throw new ToolError(/expired/.test(m)?'That quote expired after five minutes. Ask for a new one.':/credits/.test(m)?'Not enough credits left for this. Nothing was charged.':/budget/.test(m)?'The shared trial budget is used up. Nothing was charged.':'No quote with that id in this account.');
  }
  void countStep(db(c),'create');
  return {creation_id:job.id,state:'running',credits:credits(job.capMicros),credits_left:await creditsLeft(c),next:'Call check_creation with this creation_id. Images take under a minute. Video can take several minutes.'};
}
/** Stops a creation that has not been sent to Venice yet. Once Venice has it, it cannot be stopped and the credits stay reserved until it ends. */
export async function cancel(c:Context,id:string){
  let job:Job;
  try{job=await db(c).job(id,c.account.id);}catch{throw new ToolError('No creation with that id in this account.');}
  if(job.state==='ready')throw new ToolError('That creation is already finished. Call check_creation for its files.');
  if(job.state==='failed')return {creation_id:id,state:'stopped',credits_returned:0,credits_left:await creditsLeft(c),next:'It had already stopped and its credits were returned then.'};
  try{await db(c).cancel(id,c.account.id);}
  catch{throw new ToolError('Too late to cancel: Venice is already working on it, and work that has started cannot be stopped. The credits stay reserved until it ends. Call check_creation for the result.');}
  return {creation_id:id,state:'cancelled',credits_returned:credits(job.capMicros),credits_left:await creditsLeft(c),next:'Nothing was sent to Venice and the credits are back.'};
}

const describe=(c:Context,a:Asset)=>({id:a.id,type:a.mime==='image/svg+xml'?'post':a.kind,label:a.label,created:a.createdAt,link:mediaLink(c,a),...(a.mime==='image/svg+xml'?{png:mediaLink(c,a,'png')}:{})});
export async function progress(c:Context,id:string,waitSeconds:number){
  const until=Date.now()+waitSeconds*1000;
  let job:Job;
  for(;;){
    try{job=await db(c).job(id,c.account.id);}catch{throw new ToolError('No creation with that id in this account.');}
    if(!['queued','submitting','processing'].includes(job.state)||Date.now()>=until)break;
    await new Promise(r=>setTimeout(r,700));
  }
  if(job.state==='ready'){
    const files=(await db(c).assets(job.projectId,c.account.id)).filter(a=>a.jobId===job.id||a.id===job.result).reverse();
    return {files,data:{creation_id:id,state:'ready',kind:job.kind,credits:credits(job.capMicros),files:files.map(a=>describe(c,a)),links_valid_for:linkLife(c),next:job.kind==='video'?`Give the user the link. It works for ${linkLife(c)}; call check_creation again for a new one.`:`Show the images. Use an id as image_id in create_post, edit_image, upscale_image, remove_background or create_video. Links work for ${linkLife(c)}.`}};
  }
  if(job.state==='failed')return {files:[],data:{creation_id:id,state:'failed',credits:0,reason:job.error,next:'The credits were returned. Adjust the request before asking for a new quote.'}};
  if(job.state==='unknown')return {files:[],data:{creation_id:id,state:'needs review',credits:credits(job.capMicros),next:'Venice did not confirm the result, so the credits stay reserved until it is checked. Do not start it again.'}};
  return {files:[],data:{creation_id:id,state:'running',next:job.state==='queued'?'Waiting its turn. Call check_creation again in a moment, or cancel_creation to stop it and get the credits back. Do not request it twice.':'Still working. Call check_creation again in a moment. Do not request it twice.'}};
}
export const listFiles=async(c:Context,limit:number)=>(await db(c).assets((await workspace(c)).id,c.account.id)).slice(0,limit).map(a=>describe(c,a));
/** Brings a picture in from a public address the user or their assistant gave. Free; the file lands in the account like any upload. */
export async function addPhotoFromUrl(c:Context,url:string,name?:string,fetchImage=fetchPublicImage){
  let bytes:Buffer;
  try{bytes=await fetchImage(url);}
  catch(e){throw new ToolError(`That picture could not be fetched: ${e instanceof Error?e.message:'unknown reason'}. Use a public https address that opens the picture itself, or call add_photo with no url for an upload link.`);}
  let label=name;
  if(!label){try{label=decodeURIComponent(new URL(url).pathname.split('/').pop()||'').slice(0,80);}catch{/* keep the default */}}
  const a=await addPhoto(c,bytes,label||'Photo');
  return {image_id:a.id,label:a.label,next:'Use image_id in edit_image, upscale_image, remove_background, create_video or create_post.'};
}
export function uploadLink(c:Context){
  const {exp,sig}=signAssetAccess('upload',c.account.id,signingSecret(),900);
  const token=`${c.account.id}.${exp}.${sig}`;
  return {page:`${c.origin}/upload/${token}`,api:`${c.origin}/api/v1/upload/${token}`};
}
export async function previews(files:Asset[]){
  return Promise.all(files.filter(a=>a.kind==='image').map(async a=>({type:'image',mimeType:'image/jpeg',data:(await sharp(await drawable(await mediaBytes(a.filename))).resize({width:900,height:900,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:82}).toBuffer()).toString('base64')})));
}
