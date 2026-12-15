import {cookies} from 'next/headers';
import {OAuthError,SCOPES,earlyAccess} from '../../../../../../../packages/platform/accounts';
import {countStep} from '../../../../../../../packages/storage/funnel';
import {MCP_PATH,SESSION_COOKIE,accounts,allow,fromOurPages,mailReady,publicOrigin,sendCode,siteOrigin} from '../../../../../../../packages/platform/site';
import {store} from '../../../../../../../packages/storage/db';
import {removeMedia} from '../../../../../../../packages/storage/media';
export const runtime='nodejs';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request,ctx:{params:Promise<{action:string}>}){
  const base=siteOrigin(req.headers.get('host')),{action}=await ctx.params,db=accounts();
  if(!base||!fromOurPages(action,req.headers.get('origin'),req.headers.get('host'),base))return reply({error:'This request came from another site.'},403);
  if(Number(req.headers.get('content-length')||Infinity)>8192)return reply({error:'Request too large.'},413);
  const jar=await cookies(),token=jar.get(SESSION_COOKIE)?.value;
  try{
    if(action==='consent'){
      const f=new URLSearchParams(await req.text()),get=(k:string)=>f.get(k)??'',account=await db.session(token);
      if(!account)return Response.redirect(base+'/sign-in',303);
      if(get('resource')!==base+MCP_PATH)throw new OAuthError('invalid_target','This request is for another server.');
      const code=await db.authorize(account.id,{client:get('client_id'),redirect:get('redirect_uri'),challenge:get('code_challenge'),resource:get('resource'),scopes:SCOPES.filter(s=>f.has('allow_'+s))});
      const to=new URL(get('redirect_uri'));
      to.searchParams.set('code',code);to.searchParams.set('iss',base);if(f.has('state'))to.searchParams.set('state',get('state'));
      return new Response(null,{status:303,headers:{Location:to.href,'Cache-Control':'no-store'}});
    }
    const body=await req.json().catch(()=>({})) as Record<string,unknown>,text=(k:string)=>typeof body[k]==='string'?body[k] as string:'';
    // What a page needs to decide whether to offer sign-in. Nothing about the person leaves in it.
    if(action==='me'){const a=await db.session(token);return reply({signedIn:!!a,early:earlyAccess(),waiting:!!a?.waiting});}
    // The list takes an email and nothing else. The answer is the same for an email it already knows.
    if(action==='join'){
      if(!allow('join',60))return reply({error:'Many people are joining right now. Try again in a minute.'},429);
      if((await db.joinList(text('email'))).fresh)void countStep(store(),'join');
      return reply({ok:true});
    }
    if(action==='start'){
      const pub=!!publicOrigin();
      if(pub&&!mailReady())return reply({error:'Sign-in is not open yet.'},503);
      const {id,code,email}=await db.startLogin(text('email'));
      if(mailReady())await sendCode(email,code);
      void countStep(store(),'ask');
      // Without a mail service this server only answers on this computer, so the code is shown on the page.
      return reply({id,...(!pub&&!mailReady()?{localCode:code}:{})});
    }
    if(action==='verify'){
      const {session,fresh}=await db.finishLogin(text('id'),text('code'));
      if(fresh)void countStep(store(),'join');
      jar.set(SESSION_COOKIE,session,{httpOnly:true,sameSite:'lax',secure:base.startsWith('https:'),path:'/',maxAge:60*60*24*30});
      return reply({ok:true});
    }
    const account=await db.session(token);
    if(!account)return reply({error:'Sign in first.'},401);
    if(action==='sign-out'){await db.endSession(token!);jar.delete(SESSION_COOKIE);return reply({ok:true});}
    if(action==='add-key')return reply({key:(await db.addKey(account.id,text('name'))).token});
    if(action==='remove-key'){await db.removeKey(account.id,text('id'));return reply({ok:true});}
    if(action==='disconnect'){await db.disconnect(account.id,text('id'));return reply({ok:true});}
    if(action==='delete-file'){
      const a=await store().removeAsset(text('id'),account.id);
      await removeMedia(a.filename);
      return reply({ok:true});
    }
    if(action==='delete-account'){
      const left=account.creditMicros-await store().spentMicros(account.id);
      for(const p of await store().projects(account.id)){
        const {assets,renders}=await store().deleteProject(p.id,account.id);
        for(const f of [...renders,...assets.map(a=>a.filename)])await removeMedia(f);
      }
      await db.forget(account,left);jar.delete(SESSION_COOKIE);
      return reply({ok:true});
    }
    return reply({error:'Not found'},404);
  }catch(e){return reply({error:e instanceof Error?e.message:'Something went wrong.'},e instanceof OAuthError?e.status:400);}
}
