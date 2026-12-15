import {z} from 'zod';
import {ARTS,KINDS,LAYOUTS,SET,SIZES,STYLES,SAMPLES,brandKit,contrast,post,postFields,render,wordsOf,type Post,type Size} from './posts';
import {lettersFor} from './marks';
import {FACES,MARKS,brandBoard,brandFiles,colorCheck,defaultsCheck,identity,kit,loadFace,missing} from './profile';
import {renderProofs} from './proof';
import {undrawable} from './letters';
import {MEDIA,REFERENCES,TOPICS,findReferences,postUrl} from './references';
import * as creative from './creative';
import {ToolError,type Context} from './creative';
import {idSchema} from '../domain/types';
import {trialCredits} from '../platform/accounts';
import {enabled,findInput,findModels} from './models';
import {WRITER_SAYS,WriterOff,brandInput,draftBrand,draftInput,draftPost,pickReferences} from './writer';
import {CREDITS_PER_USD,open as payOpen} from '../platform/payments';
import {guideFor,guideInput} from './guides';

// The public tool set. References, posts and brands cost nothing. Images and video go to Venice
// only after a quote is approved, and need an account (Context).
const sizes=z.array(z.enum(SIZES)).min(1).max(SIZES.length).optional().describe('wide 1200x630, square 1080x1080 and story 1080x1920 when left out. Also landscape 1200x675 and portrait 1080x1350.');
const image_id=idSchema.optional().describe('A photo or generated image from this account to use as the artwork');
const find=z.strictObject({
  query:z.string().max(100).default('').describe('Words such as dark, chart, serif, postcard, or a brand name'),
  topic:z.enum(TOPICS).optional(),media:z.enum(MEDIA).optional(),limit:z.number().int().min(1).max(10).default(4),
  post:z.string().max(200).optional().describe('One post to look up: its Blew link, its X link or its id. Use this when the user pastes a link.'),
  brief:z.string().trim().min(12).max(400).optional().describe('What the user wants to make, in a sentence. When given, a Venice text model picks the three posts that fit best and says what to borrow from each.')
});
const create=postFields.extend({image_id,sizes});
const brandChange=z.strictObject({name:brandKit.shape.name,color:z.string().regex(/^#[0-9a-fA-F]{6}$/),style:z.enum(STYLES),url:brandKit.shape.url.unwrap().nullable(),mark:z.enum(MARKS).nullable(),face:z.enum(FACES).nullable()}).partial();
const changes=z.strictObject({
  brand:brandChange,kind:z.enum(KINDS),headline:postFields.shape.headline,
  detail:postFields.shape.detail.unwrap().nullable(),figure:postFields.shape.figure.unwrap().nullable(),
  points:postFields.shape.points.unwrap().nullable(),label:postFields.shape.label.unwrap().nullable(),layout:z.enum(LAYOUTS).nullable(),ground:postFields.shape.ground.unwrap().nullable(),align:postFields.shape.align.unwrap().nullable(),art:z.enum(ARTS).nullable()
}).partial().describe('Only what should change. Use null to remove an optional field.');
const revise=z.strictObject({post:postFields.describe('The post object from the previous result, unchanged'),changes,image_id:image_id.describe('Pass the same image_id to keep the picture, or another one to swap it'),sizes});

const brandKitInput=identity.extend({competitor_colors:z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(8).optional().describe('Main colors of the nearest competitors as #rrggbb. Used only to check that color stands apart.')});
const PLACEHOLDERS=/^(\$0M|0,000|your brand|replace with .*|say what .*|day, place and city|save the date|we have a new look|one thing is easier now|.* [×+|] partner|(lead|second|third) investor|(first|second|third|fourth) (button|task|result|feature|step|point)|type what you need here|npx your-product init|four things are new|from idea to live|compared on one task|yours 40|second 30|third 20|fourth 10)$/i;
const schema=(s:z.ZodType)=>z.toJSONSchema(s,{io:'input'});
const hints=(readOnlyHint:boolean,openWorldHint=false,idempotentHint=true)=>({readOnlyHint,destructiveHint:false,idempotentHint,openWorldHint});
const FREE=[
  {name:'find_references',title:'Find real posts',description:'Search real posts on X by launch teams and studios. Each result has a link, what is on screen, what to borrow, and a matching start for create_post. Share the links with the user. Learn from the layout; never copy the wording, artwork or brand.',inputSchema:schema(find),annotations:hints(true)},
  {name:'create_post',title:'Create a post',description:'Turn product news into three matching graphics: wide, square and story, as editable SVG with named layers. Text is printed exactly as given. Use only facts and numbers the user supplied. Free.',inputSchema:schema(create),annotations:hints(false,false,false)},
  {name:'draft_post',title:'Draft a post with Venice',description:'Give the user’s news in their own words and a brand. A text model served by Venice chooses the kind and layout and writes the headline, using only facts and numbers found in the news. Returns the same three graphics as create_post, and the post object to pass to revise_post. Free for the user. Show the result and ask the user to check every word before they post it.',inputSchema:schema(draftInput),annotations:hints(false,true,false)},
  {name:'revise_post',title:'Revise a post',description:'Change part of a post and keep the rest identical. Pass the post object from the last result and only the fields to change. Free.',inputSchema:schema(revise),annotations:hints(false,false,false)},
  {name:'save_brand',title:'Save a brand',description:'Check a brand name, color and style, and return a brand object with a preview. Save it as blew.brand.json and pass it as brand in every later post.',inputSchema:schema(brandKit),annotations:hints(true)},
  {name:'draft_brand',title:'Draft a brand with Venice',description:'Give the name and what the business does. A text model served by Venice writes the one line and chooses a symbol, letter style, cover and, when none is given, a color. Returns the same files and checks as create_brand_kit. Free for the user. Read the line to the user and ask if it is true.',inputSchema:schema(brandInput),annotations:hints(false,true,false)},
  {name:'get_guide',title:'How to ask for it',description:'Read this before writing a prompt for a picture, an edit, a clip, an enlargement, a cut-out or a post. It returns what to put in the prompt and in what order, what to avoid, and a worked example. Free, and nothing runs.',inputSchema:schema(guideInput),annotations:hints(true)},
  {name:'find_models',title:'Find a model',description:'Search Venice’s live model catalog for images, edits, video, speech, music and more. Each result has what it is for, its privacy level, its price and whether this server can run it today. Free, and nothing runs. Use it to check the connection, to compare prices, or before passing model to create_image, edit_image or create_video.',inputSchema:schema(findInput),annotations:hints(true,true)},
  {name:'create_brand_kit',title:'Create a logo and X profile',description:'Draw a brand board, a logo in four color versions, a square profile picture and a 1500x500 X cover from a name, a color and one line. Write the line first: one sentence only this business can say. Pass competitor_colors to check the color stands apart. The result lists checks to act on. Letters are outlines, so files look the same everywhere. Tell the user to check a logo against existing trademarks. Free.',inputSchema:schema(brandKitInput),annotations:hints(false,false,false)}
];
const ACCOUNT=[
  {name:'create_image',title:'Quote an image',description:'Get a price for generating images with Venice. Nothing runs and nothing is charged until approve_quote. Pass model to choose one that find_models shows as running here.',inputSchema:schema(creative.image),annotations:hints(true,true,false)},
  {name:'edit_image',title:'Quote an edit',description:'Get a price for changing one thing in an image and keeping the rest. The original is kept. Nothing is charged until approve_quote.',inputSchema:schema(creative.edit),annotations:hints(true,true,false)},
  {name:'upscale_image',title:'Quote an upscale',description:'Get a price for enlarging a picture two or four times without changing it. The original is kept. Nothing is charged until approve_quote.',inputSchema:schema(creative.upscale),annotations:hints(true,true,false)},
  {name:'remove_background',title:'Quote a background removal',description:'Get a price for cutting the subject out of a picture. The result is a PNG with a see-through background, and the original is kept. Nothing is charged until approve_quote.',inputSchema:schema(creative.cutout),annotations:hints(true,true,false)},
  {name:'create_video',title:'Quote a video',description:'Get a price for a five second clip animated from an image in this account. Nothing is charged until approve_quote.',inputSchema:schema(creative.video),annotations:hints(true,true,false)},
  {name:'approve_quote',title:'Spend credits',description:'Start a quoted image, edit, enlargement, cut-out or video and reserve its credits. Call this only after the user has seen the cost and agreed. Pass wait_seconds 20 to get an image back in the same reply. Approving the same quote twice charges once.',inputSchema:schema(creative.approveInput),annotations:hints(false,true)},
  {name:'check_creation',title:'Check a creation',description:'Wait for an approved creation and get its files. Safe to repeat. Never approve a new quote because this one is slow.',inputSchema:schema(creative.check),annotations:hints(true)},
  {name:'cancel_creation',title:'Cancel a creation',description:'Stop an approved creation that is still waiting its turn and get its credits back. Once Venice has started on it, it cannot be stopped; the reply says so. Free.',inputSchema:schema(creative.cancelInput),annotations:hints(false,false)},
  {name:'add_photo',title:'Add a photo',description:'Bring a picture into the account to edit, enlarge, cut out, animate or use in a post. Pass url to fetch a public https picture straight away. With no url it returns a private link, valid for 15 minutes, where the user can drop a file from their computer. Free.',inputSchema:schema(creative.photoInput),annotations:hints(false,true,false)},
  {name:'list_creations',title:'List files',description:'Recent posts, images, videos and photos in this account, with fresh links. Pass link_minutes when the user needs links that last longer than 15 minutes.',inputSchema:schema(creative.list),annotations:hints(true)},
  {name:'get_account',title:'Check credits',description:'Credits left and what things cost.',inputSchema:schema(creative.none),annotations:hints(true)}
];
// Listed the way the product is used: models and pictures first, then the ready-made workflows.
const ORDER=['find_models','get_guide','create_image','edit_image','upscale_image','remove_background','create_video','approve_quote','check_creation','cancel_creation','add_photo','list_creations','get_account','find_references','draft_post','create_post','revise_post','draft_brand','create_brand_kit','save_brand'];
const inOrder=<T extends {name:string}>(list:T[])=>[...list].sort((a,b)=>ORDER.indexOf(a.name)-ORDER.indexOf(b.name));
export const toolsFor=(c?:Context)=>inOrder(c?[...FREE,...ACCOUNT]:FREE);

type Content=({type:'text';text:string}|{type:string;mimeType:string;data:string})[];
export type ToolResult={content:Content;isError?:true};
const json=(value:unknown)=>({type:'text' as const,text:JSON.stringify(value)});
const say=(text:string):ToolResult=>({isError:true,content:[{type:'text',text}]});
const fail=(error:z.ZodError)=>say('Fix these fields and call again:\n'+error.issues.map(i=>`- ${i.path.join('.')||'input'}: ${i.message}`).join('\n'));

async function deliver(p:Post,wanted:readonly Size[]|undefined,imageId:string|undefined,c:Context|undefined,extra:object={}):Promise<ToolResult>{
  // Sample words from a reference start or the gallery must never reach a finished post.
  const left=Object.entries({'brand.name':p.brand.name,headline:p.headline,detail:p.detail,figure:p.figure}).concat((p.points??[]).map((v,i)=>[`points[${i}]`,v] as [string,string])).filter(([,v])=>v&&PLACEHOLDERS.test(v.trim()));
  if(left.length)throw new ToolError('These are placeholder words, not the user’s: '+left.map(([k,v])=>`${k} “${v}”`).join(', ')+'. Ask the user for the real words and numbers, then call again.');
  if(imageId&&!c)throw new ToolError('Using a picture needs a Blew account. Connect over HTTP and sign in.');
  let letters;
  try{letters=await lettersFor(p.brand);}catch(e){throw new ToolError((e as Error).message);}
  const files=render(p,SIZES.filter(s=>(wanted??SET).includes(s)),imageId?await creative.photoData(c!,imageId):undefined,letters);
  // Said before the pictures are shown, because in them these letters are only boxes.
  const boxes=await undrawable(wordsOf(p)),warn=boxes.length?{png_warning:`Blew cannot draw these letters in a PNG or preview yet: ${boxes.slice(0,12).join(' ')}. Only the SVG shows them. Tell the user, and use the SVG or other words.`}:{};
  const proofs=await renderProofs(files.map(f=>f.svg)),keep={...extra,post:p,...(imageId?{image_id:imageId}:{}),...warn};
  if(!c)return {content:[json({...keep,files,next:'Show the images. Save each svg under its name. To edit, call revise_post with this post object.'}),...proofs]};
  const links=[];
  for(const {svg,...f} of files){
    const a=await creative.saveFile(c,svg,{ext:'svg',label:`${p.brand.name}: ${p.headline} (${f.size})`,prompt:JSON.stringify(keep.post),model:'layout'});
    links.push({...f,svg:creative.mediaLink(c,a),png:creative.mediaLink(c,a,'png')});
  }
  return {content:[json({...keep,files:links,next:'Show the images and give the user the links. They work for 15 minutes; list_creations makes new ones. The SVG stays editable in a design tool. To change it here, call revise_post with this post object.'}),...proofs]};
}

async function deliverKit(i:z.output<typeof identity>,rivals:string[]|undefined,c:Context|undefined,extra:object={}):Promise<ToolResult>{
  const face=await loadFace(i.face),bad=missing(face,i.name+(i.line??''));
  if(bad.length)return say(`The ${i.face} letters cannot draw: ${bad.join(' ')}. Spell it with Latin letters or pick another face.`);
  const made=kit(i,face),proofs=await renderProofs([brandBoard(i,face).svg]),checks={...(rivals?.length?{color:colorCheck(i.color,rivals)}:{}),defaults:defaultsCheck(i)};
  const note='The preview is the brand board. Act on checks before showing it: fix what they name, or tell the user why you kept it. Then show the board and ask what kind of business it looks like. To change something, call create_brand_kit again with this identity object and the new value. To put this logo on posts, pass post_brand as brand in create_post. When the user is building a site or app, save design_files into the project so the coding agent builds in this brand.',post_brand={name:i.name,color:i.color,mark:i.mark,face:i.face},design_files=brandFiles(i);
  if(!c)return {content:[json({...extra,identity:i,checks,post_brand,design_files,files:made,next:note+' Save each svg under its name.'}),...proofs]};
  const links=[];
  for(const {svg,...f} of made){
    const a=await creative.saveFile(c,svg,{ext:'svg',label:`${i.name}: ${f.name.replace(/^.*?-(logo|profile|x)/,'$1').replace('.svg','').replaceAll('-',' ')}`,prompt:JSON.stringify(i),model:'layout'});
    links.push({...f,svg:creative.mediaLink(c,a),png:creative.mediaLink(c,a,'png')});
  }
  return {content:[json({...extra,identity:i,checks,post_brand,design_files,files:links,next:note+' Give the user the links. They work for 15 minutes; list_creations makes new ones.'}),...proofs]};
}

async function run(name:string|undefined,args:unknown,c?:Context):Promise<ToolResult|undefined>{
  if(name==='find_references'){
    const parsed=find.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    const {post:link,limit,brief,...query}=parsed.data,one=link===undefined?undefined:REFERENCES.find(r=>r.id===link.match(/\d{8,20}/)?.[0]);
    if(link!==undefined&&!one)return say('That post is not in the library. Call find_references with a query or a topic instead.');
    const found=one?[one]:findReferences(query);
    // With a brief, the Venice text model orders the candidates. If it cannot, the plain search result is returned and says so.
    let chosen:{order:typeof found;why:Map<string,string>;by?:object;note?:string}|undefined;
    if(brief&&!one){
      const pool=(found.length?found:REFERENCES).filter(r=>r.shot);
      try{const {picks,by}=await pickReferences(brief,pool,c?.account.id,c?.db);chosen={order:picks.map(p=>p.r),why:new Map(picks.map(p=>[p.r.id,p.why])),by};}
      catch(e){if(!(e instanceof WriterOff))throw e;chosen={order:[],why:new Map(),note:'Venice could not rank these, so they are in plain search order.'};}
    }
    const shown=(chosen?.order.length?chosen.order:found.length?found:REFERENCES).slice(0,limit);
    return {content:[json({matches:found.length,library:REFERENCES.length,...(found.length?{}:{note:'Nothing matched, so these are the newest.'}),topics:TOPICS,
      ...(chosen?.by?{picked_by:chosen.by}:{}),...(chosen?.note?{ranking:chosen.note}:{}),
      posts:shown.map(r=>({...(chosen?.why.has(r.id)?{why_this_one:chosen.why.get(r.id)}:{}),id:r.id,by:`${r.name} (@${r.handle})`,link:postUrl(r),date:r.date,topic:r.topic,media:r.media,look:r.look,on_screen:r.notice,borrow:r.borrow,start:r.start})),
      next:'Show the user the links and say what each one does well. Then call create_post with a start (kind, layout, brand.style, and ground and align when given) and the user’s own words and color, or create_image with reference_id for a picture in that mood.'})]};
  }
  if(name==='get_guide'){
    const parsed=guideInput.safeParse(args??{});
    if(!parsed.success)return fail(parsed.error);
    return {content:[json(guideFor(parsed.data))]};
  }
  if(name==='find_models'){
    const parsed=findInput.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    return {content:[json(await findModels(parsed.data).catch(()=>{throw new ToolError('Venice’s model catalog is not answering right now. Try again in a minute.');}))]};
  }
  if(name==='create_post'){
    const parsed=create.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    const {sizes:wanted,image_id:picture,...fields}=parsed.data,checked=post.safeParse(fields);
    return checked.success?deliver(checked.data,wanted,picture,c):fail(checked.error);
  }
  if(name==='draft_post'){
    const parsed=draftInput.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    let made;
    try{made=await draftPost(parsed.data,c?.account.id,c?.db);}
    catch(e){if(e instanceof WriterOff)return say(WRITER_SAYS[e.why]);throw e;}
    return deliver(made.post,parsed.data.sizes,undefined,c,{written_by:made.by,check:'A model wrote these words from the user’s news. Read them back to the user and confirm before they are posted.'});
  }
  if(name==='revise_post'){
    const parsed=revise.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    const {post:before,changes:{brand,...rest},sizes:wanted,image_id:picture}=parsed.data;
    const drop=(o:object)=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==null&&v!==undefined));
    const checked=post.safeParse(drop({...before,...rest,brand:drop({...before.brand,...brand})}));
    return checked.success?deliver(checked.data,wanted,picture,c,{changed:[...Object.keys(rest),...Object.keys(brand??{}).map(k=>'brand.'+k)]}):fail(checked.error);
  }
  if(name==='create_brand_kit'){
    const parsed=brandKitInput.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    const {competitor_colors:rivals,...i}=parsed.data;
    return deliverKit(i,rivals,c);
  }
  if(name==='draft_brand'){
    const parsed=brandInput.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    let made;
    try{made=await draftBrand(parsed.data,c?.account.id,c?.db);}
    catch(e){if(e instanceof WriterOff)return say(WRITER_SAYS[e.why].replaceAll('create_post','create_brand_kit').replace('the user’s own words','a line you write with the user'));throw e;}
    return deliverKit(made.identity,parsed.data.competitor_colors,c,{written_by:made.by,...(made.why?{why:made.why}:{}),check:'A model chose this starting identity and wrote the line. Read the line to the user and ask if it is true before anything is saved or posted.'});
  }
  if(name==='save_brand'){
    const parsed=brandKit.safeParse(args);
    if(!parsed.success)return fail(parsed.error);
    const brand=parsed.data;let letters;
    try{letters=await lettersFor(brand);}catch(e){return say((e as Error).message);}
    const [file]=render({...SAMPLES.launch,headline:brand.name,detail:undefined,label:'Brand preview',brand},['square'],undefined,letters);
    const ratio=Math.round(Math.max(contrast(brand.color,'#ffffff'),contrast(brand.color,'#111216'))*10)/10;
    return {content:[json({brand,saveAs:'blew.brand.json',textContrastOnColor:ratio,next:'Pass this object as brand in create_post.'}),...await renderProofs([file.svg])]};
  }
  if(!ACCOUNT.some(t=>t.name===name))return;
  if(!c)throw new ToolError('This tool needs a Blew account. Connect over HTTP and sign in.');
  if(['create_image','edit_image','upscale_image','remove_background','create_video','approve_quote'].includes(name!)&&!c.scopes.includes('generate'))throw new ToolError('This connection may not spend credits. Reconnect and allow image and video generation.');
  const read=<T extends z.ZodType>(s:T)=>{const r=s.safeParse(args);if(!r.success)throw r.error;return r.data as z.output<T>;};
  switch(name){
    case 'create_image':return {content:[json(await creative.quoteImage(c,read(creative.image)))]};
    case 'edit_image':return {content:[json(await creative.quoteEdit(c,read(creative.edit)))]};
    case 'upscale_image':return {content:[json(await creative.quoteUpscale(c,read(creative.upscale)))]};
    case 'remove_background':return {content:[json(await creative.quoteCutout(c,read(creative.cutout)))]};
    case 'create_video':return {content:[json(await creative.quoteVideo(c,read(creative.video)))]};
    case 'approve_quote':{
      const input=read(creative.approveInput),started=await creative.approve(c,input.quote_id);
      if(!input.wait_seconds)return {content:[json(started)]};
      // One reply instead of two: wait here for the result, and hand it over if it arrived in time.
      const {data,files}=await creative.progress({...c,linkSeconds:input.link_minutes*60},started.creation_id,input.wait_seconds);
      return {content:[json({...data,credits:started.credits,credits_left:await creative.creditsLeft(c)}),...await creative.previews(files)]};
    }
    case 'check_creation':{
      const input=read(creative.check),{data,files}=await creative.progress({...c,linkSeconds:input.link_minutes*60},input.creation_id,input.wait_seconds);
      return {content:[json(data),...await creative.previews(files)]};
    }
    case 'cancel_creation':return {content:[json(await creative.cancel(c,read(creative.cancelInput).creation_id))]};
    case 'add_photo':{const given=read(creative.photoInput);if(given.url)return {content:[json(await creative.addPhotoFromUrl(c,given.url,given.name))]};const {page,api}=creative.uploadLink(c);return {content:[json({upload_link:page,upload_api:api,valid_for_minutes:15,next:'Give the user upload_link, then call list_creations to get the image_id. If the file is on a computer you control and the user asked for it, run: curl -F file=@photo.png <upload_api>. The reply holds the image_id.'})]};}
    case 'list_creations':{const input=read(creative.list);return {content:[json({files:await creative.listFiles({...c,linkSeconds:input.link_minutes*60},input.limit),links_valid_for_minutes:input.link_minutes})]};}
    case 'get_account':read(creative.none);return {content:[json({credits_left:await creative.creditsLeft(c),...(c.account.waiting?{early_access:'This account is on the early-access list. Paid tools open when Blew grants its credits; the user gets one email then. Free tools work now.'}:{trial_credits:trialCredits()}),free:FREE.map(t=>t.name),paid:['create_image','edit_image','upscale_image','remove_background','create_video'],models_running_here:{image:enabled('image'),edit:enabled('edit'),upscale:enabled('upscale'),video:enabled('video')},note:'One credit covers one US cent of Venice’s price. Every paid tool shows its price before anything runs.',account_page:c.origin+'/account',...(payOpen()?{add_credits:{page:c.origin+'/account#credits',rate:`1 USD buys ${CREDITS_PER_USD} credits`,note:'Only the user can pay. Give them this link; never ask for card or wallet details.'}}:{})})]};
  }
}

/** Returns undefined for names outside the public set. */
export async function callTool(name:string|undefined,args:unknown,c?:Context):Promise<ToolResult|undefined>{
  try{return await run(name,args,c);}
  catch(e){
    if(e instanceof ToolError)return say(e.message);
    if(e instanceof z.ZodError)return fail(e);
    throw e;
  }
}
