import {toolsFor,callTool} from './tools';
import type {Context} from './creative';
import {intake,interview} from './interview';
import {quick,fromPrompt,workspace} from './handoff';
import {imageBlocks,renderProofs} from './proof';
import {critic} from './agency';
import type {Composition} from './director';
import type {Brief} from './pack';
import {research} from './research';
import {agencyInput,agencyPlan} from './agency';
import {explore,layout,principles,tokens,blindQuestions} from './director';
import {plan,services} from './deliverables';
import {searchDirections,styleDNA} from './directions';
import thumbnails from './thumbnails.json';
import {brief,pack} from './pack';
import {readBody} from './http';
import {promptFor,promptList} from './prompts';
import {z} from 'zod';

import {STUDIO_FORMATS,TASTE_PRESETS,composeTasteDirective} from '../domain/taste';




const query=z.strictObject({query:z.string().max(100).default('')});
const roleSchema=z.strictObject({role:z.enum(['Designer','Agency','Marketer']),brief,audience:z.string().trim().min(1).max(60),cta:z.string().trim().min(1).max(60),alternative:z.string().trim().min(1).max(52)});
const locks=z.array(z.enum(['paper','font','edge','align','inset','scale','share','art'])).max(8).optional();
type Locks=z.infer<typeof locks>;
const previewInput=brief.extend({view:z.enum(['landscape','square','story','all']).optional(),compact:z.boolean().optional()});
function preserve(b:Brief,idea:Composition,fields:Locks){
 const original=b.composition;
 if(!original)return idea;
 return {...idea,...Object.fromEntries((fields||[]).map(k=>[k,original[k]]))};
}
function preview(b:Brief,composition:Composition){
 return {name:'preview_social_pack',arguments:{...b,composition,compact:true}};
}
function dimensions(c:Composition){
 return [c.edge,c.font,c.align,c.paper.toLowerCase(),c.share,c.inset,c.scale,c.art.trim().toLowerCase()];
}
function describe(c:Composition){
 return [c.edge+' image',Math.round(c.share*100)+'% share',c.font+' headline',c.align+' alignment'].join(' · ');
}
const exploreInput=z.strictObject({brief,locks,notes:z.string().max(700).default(''),seed:z.number().int().min(0).max(1000000).default(0)});
const agencyRequest=agencyInput.extend({inline:z.boolean().optional(),locks,liveResearch:z.boolean().optional()});
// Earlier tools stay callable for /agents and saved handoffs, but agents only discover toolsFor().
function rpc(id:unknown,result:unknown){
  return Response.json({jsonrpc:'2.0',id:id??null,result},{headers:{'Cache-Control':'no-store'}});
}

function rpcError(id:unknown,code:number,message:string){
  return Response.json({jsonrpc:'2.0',id:id??null,error:{code,message}},{status:400,headers:{'Cache-Control':'no-store'}});
}

/** Without a context (stdio, tests) only the free tools are offered. */
export async function dispatch(req:Request,context?:Context){
  let body:{id?:unknown;method?:string;params?:{name?:string;arguments?:Record<string,unknown>}};
  // prompts/get carries its arguments the same way a tool call does.
  // Batches left the MCP spec in 2025-06-18. This server answers one request at a time and says so.
  try{body=await readBody(req);}catch(e){return (e as Error).message==='batch'?rpcError(null,-32600,'Send one request at a time. Batches are not supported.'):rpcError(null,-32700,'Invalid JSON');}
  const {id,method,params}=body;
  if(typeof method==='string'&&method.startsWith('notifications/')&&id===undefined)return new Response(null,{status:202});
  if(method==='ping')return rpc(id,{});
  if(method==='initialize'){
    return rpc(id,{protocolVersion:['2025-11-25','2025-06-18','2025-03-26','2024-11-05'].includes(String((params as any)?.protocolVersion))?(params as any).protocolVersion:'2025-03-26',serverInfo:{name:'blew-mcp',version:'0.21.0',title:'Blew'},capabilities:{tools:{},prompts:{}},instructions:'Blew makes and edits images on models served by Venice, and draws launch posts and brand kits. Pictures first: create_image makes a picture, and edit_image changes one thing in a picture the account already has (add_photo brings one in). upscale_image enlarges a picture two or four times without changing it. remove_background cuts the subject out as a PNG. All four return a price and nothing runs yet: tell the user the price, call approve_quote only after they agree (wait_seconds 20 returns an image in the same reply), then check_creation if it is still running. cancel_creation stops one that has not started and returns its credits. File links last 15 minutes; pass link_minutes, up to 1440, when the user needs them later. In create_image, format picks one of eight shapes (wide, square, story, portrait 4:5, photo 3:2, poster 2:3, print 3:4, cinema 21:9), avoid lists what must not appear and seed repeats a picture. An edit keeps the shape of its picture. find_models searches Venice’s live catalog with prices and privacy levels and shows which models run here; it is free, it is the right first call to check the connection, and one of its ids can be passed as model. create_video turns a still into a five second clip the same way. Before writing a prompt call get_guide with the topic (image, edit, video, upscale, cutout or post): it is free and says what the model needs, and a vague video prompt gives an almost still clip. add_photo with url brings in a public picture; with no url it returns an upload link for the user. Workflows: find_references shows real posts to learn from; pass brief and a Venice text model picks the ones that fit, or pass post when the user pastes a Blew link. draft_post lets a Venice text model write a post from one sentence of news, and create_post draws finished words exactly as given; put a picture into a post with image_id. draft_brand and create_brand_kit make a logo, brand board, profile picture and X cover: read the line back to the user and act on the checks. Never invent figures, customers or investors, and never copy a reference.'});
  }
  if(method==='prompts/list')return rpc(id,{prompts:promptList()});
  if(method==='prompts/get'){
    const made=promptFor(params?.name,params?.arguments);
    return typeof made==='string'?rpcError(id,-32602,made):rpc(id,made);
  }
  if(method==='tools/list'){
    return rpc(id,{tools:toolsFor(context)});
  }
  if(method==='tools/call'){
    const name=params?.name;
    const args=params?.arguments??{};
    if(typeof args!=='object'||Array.isArray(args))return rpcError(id,-32602,'Expected an argument object.');
    const result=await callTool(name,args,context);
    if(result)return rpc(id,result);
    if(name==='run_agency'){
      if('intake' in args||Object.keys(args).length===0){
        const state=intake.safeParse(args.intake??{});
        if(!state.success||Object.keys(args).some(k=>k!=='intake'))return rpcError(id,-32602,'Use intake alone. Keep answers under 180 characters and name under 48.');
        return rpc(id,await interview(state.data));
      }
      const simple='prompt' in args?quick.safeParse(args):null;
      const parsed=agencyRequest.safeParse(simple?.success?fromPrompt(simple.data):args);
      if(!parsed.success||!parsed.data.brief.reference)return rpcError(id,-32602,'Supply brand and prompt with a category (drink, audio, bag, dew, pace, arch), or a complete referenced brief.');
      const {liveResearch,locks,inline,...input}=parsed.data;
      if(locks?.length&&!input.brief.composition)return rpcError(id,-32602,'Provide brief.composition to lock fields.');
      const scan=liveResearch?await research(parsed.data.brief.reference):undefined;
      if(scan)input.rivals=[...input.rivals,...scan.rivals.filter(r=>!input.rivals.some(o=>o.source===r.source))].slice(0,6);
      const plan=agencyPlan(input);
      const pool=[];
      const seen=new Set<string>();
      for(let round=0;pool.length<10;round++){
        const batch=round===0?plan:agencyPlan({...input,seed:(input.seed+round)%100000});
        for(const candidate of batch.ranked){
          if(pool.length===10)break;
          const idea=preserve(input.brief,candidate.idea,locks);
          if(locks?.length)idea.reason=describe(idea);
          const key=JSON.stringify(dimensions(idea));
          const index:number=pool.length;
          if(seen.has(key)){pool.push(null);continue;}
          seen.add(key);
          pool.push({index,idea,...critic(input.brief,idea,input),preview:preview(input.brief,idea),proof:{name:'preview_social_pack',arguments:{...input.brief,composition:idea,view:'all'}}});
        }
      }
      const unique=pool.filter(c=>c!==null).sort((a,b)=>a.issues.length-b.issues.length||b.rank-a.rank||a.index-b.index);
      const ranked:typeof unique=[];
      for(const distinct of [true,false]){
        for(const item of unique){
          if(ranked.length===3)break;
          if(ranked.includes(item)||distinct&&ranked.some(r=>r.idea.art===item.idea.art))continue;
          ranked.push(item);
        }
      }
      const exploration={tested:pool.length,unique:unique.length,locks:locks||[],scope:'Local layout studies using a shared reference. Art describes a proposed shoot. Review before production.'};
      const chosen={...input.brief,composition:ranked[0].idea};
      const handoff=workspace.parse({version:1,input:{...input,brief:chosen},ideas:ranked.map(r=>r.idea)});
      const proofs=inline?await imageBlocks(ranked.map(r=>({...input.brief,composition:r.idea}))):[];
      const defaults=simple?.success?['headline','detail','audience','cta','alternative','reference'].filter(k=>!(k in args)):[];
      const result={...plan,ranked,recommended:ranked[0].index,exploration,scan,defaults,
        handoff,outputs:services[input.role],instructions:'Show layout previews first. To inspect a chosen layout, call its proof tool arguments. Save handoff as campaign.json and import in /agents. Review defaults and library imagery before production.',
        order:{name:'prepare_campaign_order',arguments:chosen},nextRelease:{name:'plan_next_release',arguments:chosen}};
      return rpc(id,{structuredContent:{brand:chosen.brand,review:plan.review.status,defaults,proof:ranked[0].proof},
        content:[{type:'text',text:JSON.stringify(result)},...proofs]});
    }
    if(name==='direct_campaign'){
      const parsed=exploreInput.safeParse(args);
      if(!parsed.success||!parsed.data.brief.reference)return rpcError(id,-32602,'Choose a reference and brief.');
      const {brief:b,notes,seed,locks}=parsed.data;
      if(locks?.length&&!b.composition)return rpcError(id,-32602,'Provide brief.composition to lock fields.');
      const seen=new Set<string>();
      const ideas=explore(b,notes,seed).map(c=>preserve(b,c,locks)).filter(c=>{
        if(locks?.length)c.reason=describe(c);
        const key=JSON.stringify(dimensions(c));
        if(seen.has(key))return false;
        seen.add(key);return true;
      }).map(composition=>({composition,preview:preview(b,composition),checks:[[1200,630],[1080,1080],[1080,1920]].map(([w,h])=>{
        const {warnings,headlineSize,contrastRatio}=layout(b,composition,w,h);
        return {w,h,warnings,headlineSize,contrastRatio};
      })}));
      return rpc(id,{content:[{type:'text',text:JSON.stringify({principles,ideas,blindQuestions,needsBrandFact:!b.fact})}]});
    }
    if(name==='plan_campaign_kit'){
      const v=roleSchema.safeParse(args);
      if(!v.success||!v.data.brief.reference||v.data.alternative.toLowerCase()===v.data.brief.headline.toLowerCase())return rpcError(id,-32602,'Provide a reference, audience, CTA and distinct headline B');
      const {role,brief:b,...intent}=v.data;
      const {calendar,...base}=plan(b,intent);
      return rpc(id,{content:[{type:'text',text:JSON.stringify({role,brief:b,...base,outputs:services[role],calendar:role==='Marketer'?calendar:undefined})}]});
    }
    if(name==='prepare_campaign_order'){
      const parsed=brief.safeParse(args);
      if(!parsed.success)return rpcError(id,-32602,'Invalid campaign');
      const b=parsed.data;
      const handoff={status:'testnet_only',livePayments:false,network:'eip155:84532',testUsdcMicros:250000,
        deliverables:['1200x630 SVG','1080x1080 SVG','1080x1920 SVG','Caption'],
        operation:b.reference?'reference edit':'image generation',dna:b.reference?styleDNA(b.reference):undefined,
        request:{method:'POST',path:'/api/v1/pack',body:b},approval:'Require a fresh HTTP quote and user approval. Never sign from this estimate.'};
      return rpc(id,{content:[{type:'text',text:JSON.stringify(handoff)}]});
    }
    if(name==='search_art_directions'){
      const parsed=query.safeParse(args);
      if(!parsed.success)return rpcError(id,-32602,'Invalid query');
      const matches=searchDirections(parsed.data.query);
      const content=matches.flatMap(({id,name,prompt,medium})=>[
        {type:'text',text:JSON.stringify({id,name,prompt,medium,dna:styleDNA(id),reference:id})},
        {type:'image',mimeType:'image/jpeg',data:thumbnails[id]}
      ]);
      return rpc(id,{content:content.length?content:[{type:'text',text:'No matching studies. Try citrus, headphones or handbag.'}]});
    }
    if(name==='preview_social_pack'||name==='plan_next_release'){
      const parsed=(name==='preview_social_pack'?previewInput:brief).safeParse(args);
      if(!parsed.success)return rpcError(id,-32602,'Invalid social brief');
      const b=brief.parse(Object.fromEntries(Object.entries(parsed.data).filter(([k])=>k!=='compact'&&k!=='view')));
      const result=pack(b);
      if(args.view){
        const key=String(args.view);
        const selection=result.files.filter((_,i)=>key==='all'||['landscape','square','story'][i]===key);
        const blocks=await renderProofs(selection.map(f=>f.svg));
        const summary={mode:'preview',brand:result.brand.brand,caption:result.caption,
          source:b.reference?'Shared library reference':'Local graphic',
          placements:selection.map(({name,width,height})=>({name,width,height})),render:{name,arguments:b}};
        return rpc(id,{structuredContent:summary,content:[{type:'text',text:JSON.stringify(summary)},...blocks]});
      }
      if(args.compact===true){
        const files=result.files.map(({name,width,height})=>({name,width,height}));
        return rpc(id,{content:[{type:'text',text:JSON.stringify({...result,files,render:{name,arguments:b}})}]});
      }
      const data=name==='preview_social_pack'?result:{nextTool:'preview_social_pack',arguments:{...parsed.data,...result.brand},reviewAfterDays:3};
      return rpc(id,{content:[{type:'text',text:JSON.stringify(data)}]});
    }
    if(name==='list_taste_presets'){
      return rpc(id,{content:[{type:'text',text:JSON.stringify({formats:STUDIO_FORMATS,tastePresets:TASTE_PRESETS},null,2)}]});
    }
    if(name==='compose_taste_prompt'){
      const idea=String(args.idea||'').trim();
      if(!idea)return rpcError(id,-32602,'idea is required');
      const directive=composeTasteDirective(typeof args.studioMode==='string'?args.studioMode:undefined,typeof args.tastePreset==='string'?args.tastePreset:'cobalt-room');
      const compiled=`${idea}\n\n${directive}\nNo text, logo, or watermark unless explicitly requested. Zero AI slop.`;
      return rpc(id,{content:[{type:'text',text:compiled}]});
    }
    if(name==='get_studio_capabilities'){
      return rpc(id,{content:[{type:'text',text:JSON.stringify({studio:'Blew',domain:'tryblue.studio',formats:STUDIO_FORMATS.map(f=>f.id),tastePresetCount:TASTE_PRESETS.length,livePayments:false,primaryWorkflow:toolsFor(context).map(t=>t.name),imageViews:['wide','square','story'],endpoints:{setup:'/mcp',create:'/create',models:'/models',posts:'/inspiration',kit:'/kit',preview:'/agents',testnetPack:'/api/v1/pack',taste:'/api/v1/taste',status:'/api/v1/status',tools:'/tools',llms:'/llms.txt',skill:'/SKILL.md'}},null,2)}]});
    }
    return rpcError(id,-32601,`Unknown tool: ${String(name)}`);
  }
  return rpcError(id,-32601,`Unsupported MCP method: ${String(method)}`);
}
