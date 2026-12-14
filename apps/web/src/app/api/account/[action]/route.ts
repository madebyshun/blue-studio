import fs from 'node:fs/promises';
import path from 'node:path';
import {cookies} from 'next/headers';
import {OAuthError,SCOPES} from '../../../../../../../packages/platform/accounts';
import {MCP_PATH,SESSION_COOKIE,accounts,mailReady,publicOrigin,sendCode,siteOrigin} from '../../../../../../../packages/platform/site';
import {assetDir,store} from '../../../../../../../packages/storage/db';
export const runtime='nodejs';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request,ctx:{params:Promise<{action:string}>}){
  const base=siteOrigin(req.headers.get('host')),{action}=await ctx.params,db=accounts();
  if(!base||req.headers.get('origin')!==base)return reply({error:'This request came from another site.'},403);
  if(Number(req.headers.get('content-length')||Infinity)>8192)return reply({error:'Request too large.'},413);
  const jar=await cookies(),token=jar.get(SESSION_COOKIE)?.value;
  try{
    if(action==='consent'){
      const f=new URLSearchParams(await req.text()),get=(k:string)=>f.get(k)??'',account=db.session(token);
      if(!account)return Response.redirect(base+'/sign-in',303);
      if(get('resource')!==base+MCP_PATH)throw new OAuthError('invalid_target','This request is for another server.');
      const code=db.authorize(account.id,{client:get('client_id'),redirect:get('redirect_uri'),challenge:get('code_challenge'),resource:get('resource'),scopes:SCOPES.filter(s=>f.has('allow_'+s))});
      const to=new URL(get('redirect_uri'));
      to.searchParams.set('code',code);to.searchParams.set('iss',base);if(f.has('state'))to.searchParams.set('state',get('state'));
      return new Response(null,{status:303,headers:{Location:to.href,'Cache-Control':'no-store'}});
    }
    const body=await req.json().catch(()=>({})) as Record<string,unknown>,text=(k:string)=>typeof body[k]==='string'?body[k] as string:'';
    if(action==='start'){
      const pub=!!publicOrigin();
      if(pub&&!mailReady())return reply({error:'Sign-in is not open yet.'},503);
      const {id,code,email}=db.startLogin(text('email'));
      if(mailReady())await sendCode(email,code);
      // Without a mail service this server only answers on this computer, so the code is shown on the page.
      return reply({id,...(!pub&&!mailReady()?{localCode:code}:{})});
    }
    if(action==='verify'){
      const {session}=db.finishLogin(text('id'),text('code'));
      jar.set(SESSION_COOKIE,session,{httpOnly:true,sameSite:'lax',secure:base.startsWith('https:'),path:'/',maxAge:60*60*24*30});
      return reply({ok:true});
    }
    const account=db.session(token);
    if(!account)return reply({error:'Sign in first.'},401);
    if(action==='sign-out'){db.endSession(token!);jar.delete(SESSION_COOKIE);return reply({ok:true});}
    if(action==='add-key')return reply({key:db.addKey(account.id,text('name')).token});
    if(action==='remove-key'){db.removeKey(account.id,text('id'));return reply({ok:true});}
    if(action==='disconnect'){db.disconnect(account.id,text('id'));return reply({ok:true});}
    if(action==='delete-file'){
      const a=store().removeAsset(text('id'),account.id);
      await fs.unlink(path.join(assetDir(),a.filename)).catch(()=>{});
      return reply({ok:true});
    }
    if(action==='delete-account'){
      const left=account.creditMicros-store().spentMicros(account.id);
      for(const p of store().projects(account.id)){
        const {assets,renders}=store().deleteProject(p.id,account.id);
        for(const f of [...renders,...assets.map(a=>a.filename)])await fs.unlink(path.join(assetDir(),f)).catch(()=>{});
      }
      db.forget(account,left);jar.delete(SESSION_COOKIE);
      return reply({ok:true});
    }
    return reply({error:'Not found'},404);
  }catch(e){return reply({error:e instanceof Error?e.message:'Something went wrong.'},e instanceof OAuthError?e.status:400);}
}
