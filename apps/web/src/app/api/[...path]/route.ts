import {NextRequest,NextResponse} from 'next/server';
import {cookies} from 'next/headers';
import {store,uid,now,assetDir} from '../../../../../../packages/storage/db';
import {configured,budgetMicros,localOnly} from '../../../../../../packages/storage/config';
import {briefSchema,idSchema,actionSchema,type Project,type Asset} from '../../../../../../packages/domain/types';
import {catalog,promptFor,typeFor,estimate,imageBody} from '../../../../../../packages/venice/client';
import fs from 'node:fs/promises';
import path from 'node:path';
import {exportPack} from '../../../../../../packages/storage/export';
import sharp from 'sharp';
import {demoAvailable,importDemo} from '../../../../../../packages/storage/demo';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;

async function owner(){
  const jar=await cookies();
  const existing=jar.get('bb_workspace')?.value;
  if(existing&&/^[a-f0-9]{64}$/.test(existing))return existing;
  const v=uid()+uid();
  jar.set('bb_workspace',v,{httpOnly:true,sameSite:'strict',secure:false,path:'/',maxAge:60*60*24*30});
  return v;
}

function guard(req:NextRequest){
  const host=req.headers.get('host')||'';
  if(!localOnly(host))throw new Error('This alpha is local-only; production authentication is not enabled');
  if(req.method!=='GET'){
    const origin=req.headers.get('origin');
    if(origin!==`http://${host}`)throw new Error('Request origin is not allowed');
  }
}

function output(data:unknown){return NextResponse.json(data,{headers:{'Cache-Control':'no-store'}});}

async function route(req:NextRequest,ctx:{params:Promise<{path:string[]}>}){
  try{
    guard(req);
    const o=await owner(),parts=(await ctx.params).path,db=store(),method=req.method;
    if(parts[0]==='state'&&method==='GET')return output({projects:await db.projects(o),jobs:(await db.jobs(o)).map(({params,...j})=>({...j,params:{}})),configured:configured(),budgetMicros:budgetMicros(),protectedMicros:await db.protectedMicros(),mode:'local-alpha',demoAvailable:await demoAvailable(),covers:Object.fromEntries(await Promise.all((await db.projects(o)).map(async p=>[p.id,(await db.assets(p.id,o)).find(a=>a.kind==='image')?.id]))),defaultModels:{text:process.env.VENICE_TEXT_MODEL||'',image:process.env.VENICE_IMAGE_MODEL||'',inpaint:process.env.VENICE_EDIT_MODEL||'',video:process.env.VENICE_VIDEO_MODEL||''}});
    if(parts[0]==='models'&&method==='GET'){const models=await catalog();return output({models:models.map(m=>({id:m.id,name:m.model_spec?.name||m.id,type:m.type,privacy:m.model_spec?.privacy||'not specified',pricing:m.model_spec?.pricing,capabilities:m.model_spec?.capabilities}))});}
    if(parts[0]==='projects'&&parts.length===1&&method==='POST'){const data=briefSchema.parse(await req.json());const p:Project={...data,id:uid(),owner:o,createdAt:now(),updatedAt:now(),directions:[],shots:[],messages:[],sample:false};return output(await db.save(p));}
    if(parts[0]==='demo'&&parts.length===1&&method==='POST')return output(await importDemo(o));
    if(parts[0]==='sample'&&method==='POST'){const {seed}=await import('../../../../../../packages/storage/seed');const body=await req.json().catch(()=>({}));const template=['bloom','orbit','studio'].includes(body.template)?body.template:'bloom';return output(await seed(o,template));}
    if(parts[0]==='projects'&&parts[1]){
      const id=idSchema.parse(parts[1]),p=await db.project(id,o);
      if(method==='GET')return output({project:p,assets:await db.assets(id,o)});
      if(method==='PATCH'){
        const body=await req.json();
        const next=briefSchema.parse({...p,...body});
        Object.assign(p,next);
        if(Array.isArray(body.shots)){
          if(body.shots.length>6)throw new Error('Maximum six shots');
          p.shots=await Promise.all(body.shots.map(async(s:{id:string;title:string;prompt:string;caption:string;assetId?:string;endAssetId?:string})=>{
            const sid=idSchema.parse(s.id);
            if(s.assetId){const a=await db.asset(idSchema.parse(s.assetId),o);if(a.projectId!==id)throw new Error('Asset is outside this project');}
            if(s.endAssetId){const a=await db.asset(idSchema.parse(s.endAssetId),o);if(a.projectId!==id)throw new Error('End frame asset is outside this project');}
            return {id:sid,title:String(s.title).slice(0,100),prompt:String(s.prompt).slice(0,4000),caption:String(s.caption).slice(0,120),duration:5,assetId:s.assetId||undefined,endAssetId:s.endAssetId||undefined};
          }));
        }
        return output(await db.save(p));
      }
      if(method==='DELETE'){
        const {assets,renders}=await db.deleteProject(id,o);
        for(const f of renders)await fs.unlink(path.join(assetDir(),f)).catch(()=>{});
        for(const a of assets)await fs.unlink(path.join(assetDir(),a.filename)).catch(()=>{});
        return output({ok:true});
      }
    }
    if(parts[0]==='upload'&&method==='POST'){
      if(Number(req.headers.get('content-length'))>12*1024*1024)throw new Error('Upload exceeds 8 MB');
      const form=await req.formData(),pid=idSchema.parse(form.get('projectId'));
      await db.project(pid,o);
      const f=form.get('file');
      if(!(f instanceof File)||f.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))throw new Error('Upload a PNG, JPEG or WebP under 8 MB');
      const bytes=Buffer.from(await f.arrayBuffer());
      const meta=await sharp(bytes,{limitInputPixels:20_000_000}).metadata();
      if(!['png','jpeg','webp'].includes(meta.format||''))throw new Error('Invalid image');
      const id=uid(),filename=id+'.png';
      await sharp(bytes,{limitInputPixels:20_000_000}).png().toFile(path.join(assetDir(),filename));
      const a:Asset={id,projectId:pid,owner:o,parentId:null,kind:'image',filename,mime:'image/png',label:f.name.slice(0,80),createdAt:now(),sample:false,prompt:'Uploaded reference',model:'upload'};
      return output(await db.addAsset(a));
    }
    if(parts[0]==='assets'&&parts[1]&&method==='GET'){
      const a=await db.asset(idSchema.parse(parts[1]),o);
      const b=await fs.readFile(path.join(assetDir(),a.filename));
      return new Response(new Uint8Array(b),{headers:{'Content-Type':a.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':req.nextUrl.searchParams.has('download')?`attachment; filename="blew-${a.id}.${a.filename.split('.').pop()}"`:'inline',...(a.mime==='image/svg+xml'?{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox"}:{})}});
    }
    if(parts[0]==='quote'&&method==='POST'){
      const action=actionSchema.parse(await req.json()),p=await db.project(action.projectId,o);
      if(action.kind!=='render'&&!configured())throw new Error('Connect your dedicated Venice key in .env.local to generate. You can still build projects and export samples.');
      const prompt=promptFor(action.kind,p,action.prompt,{tastePreset:action.tastePreset,studioMode:action.studioMode});
      const modelId=action.model||process.env[action.kind==='video'?'VENICE_VIDEO_MODEL':action.kind==='edit'?'VENICE_EDIT_MODEL':action.kind==='image'?'VENICE_IMAGE_MODEL':'VENICE_TEXT_MODEL']||'';
      const variants=action.kind==='image'?action.variants:1;
      const params:Record<string,unknown>={...action,variants,prompt,format:p.format,label:action.prompt.slice(0,65)||p.title};
      let model={id:'local',type:'local'};
      if(action.kind!=='render'){
        if(!modelId)throw new Error('Choose a Venice model first');
        const found=(await catalog()).find(m=>m.id===modelId&&m.type===typeFor(action.kind));
        if(!found)throw new Error('Selected model is not available for this action');
        model=found;
        if(action.kind==='image')imageBody(found,prompt,p.format,variants);
      }
      if(['edit','video'].includes(action.kind)){
        if(!action.assetId)throw new Error('Choose a reference image');
        const a=await db.asset(action.assetId,o);
        if(a.projectId!==p.id||a.kind!=='image'||a.mime==='image/svg+xml')throw new Error('Use an uploaded or generated PNG/JPEG/WebP reference in this project');
      }
      if(action.kind==='video'&&action.endAssetId){
        const endAsset=await db.asset(action.endAssetId,o);
        if(endAsset.projectId!==p.id||endAsset.kind!=='image'||endAsset.mime==='image/svg+xml')throw new Error('Use a PNG/JPEG/WebP end frame in this project');
      }
      if(action.kind==='render'&&!p.shots.some(s=>s.assetId))throw new Error('Attach an image or video to at least one storyboard shot');
      const price=await estimate(action.kind,model,params);
      if(await db.protectedMicros()+price.capMicros>budgetMicros())throw new Error('This request would exceed the $5 test budget');
      return output({...await db.quote(o,p.id,action.kind,model.id,params,price.capMicros),label:price.label});
    }
    if(parts[0]==='approve'&&method==='POST'){
      const {quoteId}=await req.json();
      const job=await db.approve(idSchema.parse(quoteId),o);
      const p=await db.project(job.projectId,o);
      if(['chat','directions','storyboard'].includes(job.kind)&&!p.messages.some(m=>m.id===job.id)){
        p.messages.push({id:job.id,role:'user',content:job.kind==='chat'?String(job.params.prompt).split('User request: ')[1]?.split('\n')[0]||'Explore this brief':job.kind==='directions'?'Explore three visual directions.':'Create a three-shot storyboard.',createdAt:now()});
        await db.save(p);
      }
      return output(job);
    }
    if(parts[0]==='export'&&parts[1]&&method==='GET'){
      const data=await exportPack(db,idSchema.parse(parts[1]),o);
      return new Response(new Uint8Array(data),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="blew-pack.zip"','Cache-Control':'no-store'}});
    }
    if(parts[0]==='render'&&parts[1]&&method==='GET'){
      const job=await db.job(idSchema.parse(parts[1]),o);
      if(job.kind!=='render'||job.state!=='ready'||!job.result||!/^([a-f0-9]{32})\.mp4$/.test(job.result))throw new Error('Export is not ready');
      return new Response(new Uint8Array(await fs.readFile(path.join(assetDir(),job.result))),{headers:{'Content-Type':'video/mp4','Content-Disposition':'attachment; filename="blew-film.mp4"','Cache-Control':'no-store'}});
    }
    return NextResponse.json({error:'Not found'},{status:404});
  }catch(e){
    const message=e instanceof Error?e.message:'Request failed';
    const status=/not found/i.test(message)?404:/origin|local-only/.test(message)?403:400;
    return NextResponse.json({error:message.startsWith('[')?'Please check the form fields':message},{status,headers:{'Cache-Control':'no-store'}});
  }
}

export const GET=route;export const POST=route;export const PATCH=route;export const DELETE=route;
