import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {Accounts,checkRedirect,redirectMatches} from '../packages/platform/accounts';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blue-studio-test-'));
process.env.BLUE_STUDIO_DATA_DIR=dir;
// Imported after the data folder is set, so nothing here can reach the real one.
const {memoryDb}=await import('../packages/storage/sql');
delete process.env.BLUE_STUDIO_SITE_URL;
test.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
// Loaded after the data folder is set, so tests never open a real workspace.
const {POST}=await import('../apps/web/src/app/api/v1/mcp/route');
const media=await import('../apps/web/src/app/api/v1/media/[file]/route');
const upload=await import('../apps/web/src/app/api/v1/upload/[token]/route');
const site=await import('../packages/platform/site');
const {store}=await import('../packages/storage/db');
const {DATA}=await import('../packages/storage/config');
assert.equal(DATA,dir);

const HOST='localhost:3107',BASE='http://'+HOST,RESOURCE=BASE+site.MCP_PATH,BACK='https://claude.ai/api/mcp/auth_callback';
const verifier='v'.repeat(50),challenge=createHash('sha256').update(verifier).digest('base64url');
async function signIn(a:Accounts,email='a@example.com'){const {id,code}=await a.startLogin(email);return a.finishLogin(id,code);}
async function connect(a:Accounts,account:string,scopes=['design','generate']){
  const client=await a.register({client_name:'Test',redirect_uris:[BACK]});
  const code=await a.authorize(account,{client:client.id,redirect:BACK,challenge,resource:RESOURCE,scopes});
  return {client:client.id,code,tokens:()=>a.exchange({code,client:client.id,redirect:BACK,verifier,resource:RESOURCE})};
}
const fresh=()=>{let now=Date.UTC(2026,11,14);const a=new Accounts(memoryDb(),()=>now);return {a,wait:(ms:number)=>{now+=ms;}};};

test('redirects: https, app schemes and loopback on any port, nothing else',()=>{
  for(const ok of [BACK,'http://localhost/callback','http://127.0.0.1:9/x','cursor://anysphere.cursor-mcp/oauth/callback'])assert.ok(checkRedirect(ok),ok);
  for(const bad of ['http://example.com/cb','javascript:alert(1)','https://a@b.com/','https://b.com/#x','data:text/html,x','nope'])assert.equal(checkRedirect(bad),null,bad);
  assert.ok(redirectMatches(['http://localhost/callback'],'http://localhost:3118/callback'));
  for(const bad of ['http://localhost:1/other','http://127.0.0.1:1/callback','http://localhost.evil.com/callback'])assert.ok(!redirectMatches(['http://localhost/callback'],bad),bad);
  assert.ok(!redirectMatches([BACK],BACK+'/x'));
});
test('sign-in codes expire, lock after five tries and work once',async ()=>{
  const {a,wait}=fresh(),{id,code}=await a.startLogin('A@Example.com ');
  const wrong=code==='000000'?'111111':'000000';
  for(let i=0;i<5;i++)await assert.rejects(()=>a.finishLogin(id,wrong));
  await assert.rejects(()=>a.finishLogin(id,code),/expired/);
  const next=await a.startLogin('a@example.com'),{account,session}=await a.finishLogin(next.id,next.code);
  assert.equal(account.email,'a@example.com');assert.equal((await a.session(session))?.id,account.id);
  await assert.rejects(()=>a.finishLogin(next.id,next.code));
  const late=await a.startLogin('a@example.com');wait(11*60000);await assert.rejects(()=>a.finishLogin(late.id,late.code),/expired/);
  wait(3600000);for(let i=0;i<5;i++)await a.startLogin('b@example.com');
  await assert.rejects(()=>a.startLogin('b@example.com'),/Too many/);
  for(const bad of ['x','a@b','a b@c.com','<a>@b.com'])await assert.rejects(()=>a.startLogin(bad));
});
test('code exchange needs the right verifier, client, address and server; a replay ends the grant',async ()=>{
  const {a,wait}=fresh(),{account}=await signIn(a),bad={verifier:'w'.repeat(50),client:'bsc_x',redirect:'https://claude.ai/other',resource:'https://other.example/mcp'};
  for(const [k,v] of Object.entries(bad)){const c=await connect(a,account.id);await assert.rejects(()=>a.exchange({code:c.code,client:c.client,redirect:BACK,verifier,resource:RESOURCE,[k]:v}),/invalid or expired/,k);}
  const c=await connect(a,account.id),t=await c.tokens();
  assert.equal((await a.verify(t.access_token,RESOURCE))?.account.id,account.id);
  assert.equal(await a.verify(t.access_token,'https://other.example/mcp'),undefined);
  assert.equal(await a.verify(t.refresh_token,RESOURCE),undefined);
  await assert.rejects(()=>c.tokens());
  assert.equal(await a.verify(t.access_token,RESOURCE),undefined);
  const slow=await connect(a,account.id);wait(61000);await assert.rejects(()=>slow.tokens());
});
test('refresh rotates, and reusing an old refresh token signs the app out',async ()=>{
  const {a,wait}=fresh(),{account}=await signIn(a),c=await connect(a,account.id),one=await c.tokens();
  wait(3600001);assert.equal(await a.verify(one.access_token,RESOURCE),undefined);
  await assert.rejects(()=>a.refresh(one.refresh_token,'bsc_other'));
  const two=await a.refresh(one.refresh_token,c.client);
  assert.ok(await a.verify(two.access_token,RESOURCE));assert.equal((await a.connections(account.id)).length,1);
  await assert.rejects(()=>a.refresh(one.refresh_token,c.client),(e:any)=>e.code==='invalid_grant');
  assert.equal(await a.verify(two.access_token,RESOURCE),undefined);
});
test('nothing secret is stored in the clear, and a deleted account cannot claim the trial twice',async ()=>{
  const db=memoryDb(),a=new Accounts(db),{account,session}=await signIn(a),t=await (await connect(a,account.id)).tokens(),k=await a.addKey(account.id,'CI');
  const dump=JSON.stringify(await Promise.all(['sessions','oauth_codes','oauth_tokens','api_keys','login_codes'].map(x=>db.all('SELECT * FROM '+x))));
  for(const s of [session,t.access_token,t.refresh_token,k.token])assert.ok(!dump.includes(s));
  assert.equal((await a.verify(k.token,RESOURCE))?.account.id,account.id);
  await a.forget(account,120000);
  for(const s of [t.access_token,k.token])assert.equal(await a.verify(s,RESOURCE),undefined);
  assert.equal(await a.session(session),undefined);
  assert.equal((await signIn(a)).account.creditMicros,120000);
});

const rpc=(token:string|undefined,method:string,params:object={},headers:Record<string,string>={})=>POST(new Request('http://internal/api/v1/mcp',{method:'POST',headers:{host:HOST,...(token?{authorization:'Bearer '+token}:{}),...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));
async function call(token:string,name:string,args:object={}){const {result}=await (await rpc(token,'tools/call',{name,arguments:args})).json();return {...result,text:result.content[0].text,data:result.isError?undefined:JSON.parse(result.content[0].text)};}
const member=async (email:string,scopes?:string[])=>{const a=site.accounts(),{account}=await signIn(a,email);return {account,token:(await (await connect(a,account.id,scopes)).tokens()).access_token};};

test('the endpoint answers 401 with a pointer to its sign-in metadata',async()=>{
  const r=await rpc(undefined,'initialize');
  assert.equal(r.status,401);
  assert.match(r.headers.get('www-authenticate')!,/^Bearer resource_metadata="http:\/\/localhost:3107\/\.well-known\/oauth-protected-resource\/api\/v1\/mcp"/);
  assert.match((await rpc('bsa_wrongwrongwrong','initialize')).headers.get('www-authenticate')!,/invalid_token/);
  const {token}=await member('origin@example.com');
  assert.equal((await rpc(token,'initialize',{},{origin:'https://example.com'})).status,403);
  assert.equal((await rpc(token,'initialize',{},{host:'evil.example'})).status,403);
  assert.equal((await rpc(token,'tools/list')).status,200);
});
test('posts come back as signed links that other accounts and edited links cannot use',async()=>{
  const {token}=await member('posts@example.com'),made=await call(token,'create_post',{brand:{name:'Oddly',color:'#ff5a36'},kind:'launch',headline:'Ship it',sizes:['square']});
  const {svg,png}=made.data.files[0];
  assert.ok(!made.text.includes('<svg'));
  const get=(url:string)=>media.GET(new Request(url),{params:Promise.resolve({file:new URL(url).pathname.split('/').pop()!})});
  const one=await get(svg);assert.equal(one.headers.get('content-type'),'image/svg+xml');assert.match(await one.text(),/id="square-headline"/);
  assert.equal((await sharp(Buffer.from(await (await get(png)).arrayBuffer())).metadata()).width,1080);
  const late=new URL(svg);late.searchParams.set('exp',String(Number(late.searchParams.get('exp'))+60));
  for(const bad of [late.href,svg.split('?')[0],svg.replace(/[a-f0-9]{32}/,'0'.repeat(32))])assert.equal((await get(bad)).status,404);
  assert.equal((await call(token,'list_creations')).data.files.length,1);
  assert.equal((await call((await member('other@example.com')).token,'list_creations')).data.files.length,0);
});

test('photo, quote, approval, credits and isolation, with Venice mocked',async t=>{
  const pixel=await sharp({create:{width:640,height:360,channels:3,background:'#246'}}).png().toBuffer(),env={...process.env};
  // The lists of extra models are emptied so the operator's own settings cannot leak into the test.
  Object.assign(process.env,{VENICE_API_KEY:'mock',VENICE_IMAGE_MODEL:'img',VENICE_EDIT_MODEL:'ed',VENICE_VIDEO_MODEL:'vid',VENICE_IMAGE_MODELS:'',VENICE_EDIT_MODELS:'',VENICE_VIDEO_MODELS:'',VENICE_UPSCALE_MODEL:'',VENICE_UPSCALE_MODELS:'',BLUE_STUDIO_BUDGET_USD:'5'});
  const spent:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:string)=>{
    const u=new URL(input),type=u.searchParams.get('type');assert.equal(u.hostname,'api.venice.ai');
    if(type)return Response.json({data:type==='image'?[{id:'img',type,model_spec:{privacy:'private',pricing:{generation:{usd:.04}}}}]:type==='inpaint'?[{id:'ed',type,model_spec:{pricing:{inpaint:{usd:.04}}}}]:type==='video'?[{id:'vid',type,model_spec:{constraints:{model_type:'image-to-video',durations:['5s']}}}]:[]});
    if(u.pathname.endsWith('/video/quote'))return Response.json({quote:.6});
    spent.push(u.pathname);return new Response(null,{status:500});
  });
  try{
    const {token,account}=await member('make@example.com'),stranger=(await member('stranger@example.com')).token,viewer=(await member('viewer@example.com',['design'])).token;
    const {upload_api:link}=(await call(token,'add_photo')).data;
    const send=(url:string)=>{const body=new FormData();body.set('file',new File([new Uint8Array(pixel)],'bottle.png'));const r=new Request(url,{method:'POST',body});return new Request(url,{method:'POST',body:r.body,duplex:'half',headers:{...Object.fromEntries(r.headers),host:HOST,'content-length':'5000'}} as RequestInit);};
    const put=(url:string)=>upload.POST(send(url),{params:Promise.resolve({token:url.split('/').pop()!})});
    const sent=await (await put(link)).json(),{image_id}=sent;assert.ok(image_id,JSON.stringify(sent));
    assert.match(image_id,/^[a-f0-9]{32}$/);
    assert.equal((await put(link.slice(0,-3)+'abc')).status,404);
    assert.ok((await call(stranger,'edit_image',{image_id,change:'Make it blue'})).isError);
    assert.ok((await call(viewer,'create_image',{prompt:'A red chair'})).isError);
    // A model the operator has not switched on is refused before any price is asked for.
    const refused=await call(token,'create_image',{prompt:'A red chair in a white room',model:'not-switched-on'});
    assert.ok(refused.isError);assert.match(refused.text,/not switched on.*these run here: img/);assert.equal(spent.length,0);
    assert.deepEqual((await call(token,'get_account')).data.models_running_here,{image:['img'],edit:['ed'],upscale:[],video:['vid']});
    assert.equal((await call(token,'create_image',{prompt:'A red chair in a white room',model:'img'})).data.credits,4.2);

    const q=(await call(token,'create_image',{prompt:'A red chair in a white room',count:2})).data;
    assert.equal(q.credits,8.4);assert.equal(q.credits_left,100);assert.equal((await store().jobs(account.id)).length,0);
    assert.ok((await call(stranger,'approve_quote',{quote_id:q.quote_id})).isError);
    const [one,two]=await Promise.all([call(token,'approve_quote',{quote_id:q.quote_id}),call(token,'approve_quote',{quote_id:q.quote_id})]);
    assert.equal(one.data.creation_id,two.data.creation_id);assert.equal(one.data.credits_left,91.6);
    assert.ok((await call(stranger,'check_creation',{creation_id:one.data.creation_id,wait_seconds:0})).isError);
    assert.equal((await call(token,'check_creation',{creation_id:one.data.creation_id,wait_seconds:0})).data.state,'running');

    // The account limit holds even when two quotes were both affordable on their own.
    const clips=[];for(let i=0;i<2;i++)clips.push((await call(token,'create_video',{image_id,motion:'Slow push in'})).data);
    assert.equal(clips[0].credits,63);
    assert.ok(!(await call(token,'approve_quote',{quote_id:clips[0].quote_id})).isError);
    assert.match((await call(token,'approve_quote',{quote_id:clips[1].quote_id})).text,/Not enough credits/);
    assert.match((await call(token,'create_video',{image_id,motion:'Slow push in'})).text,/needs 63 credits/);
    assert.equal(await store().spentMicros(account.id),84000+630000);

    const job=(await store().claim())!;
    const worker=await import('../packages/storage/db'),file=path.join(worker.assetDir(),'f'.repeat(32)+'.png');fs.writeFileSync(file,pixel);
    await store().addAsset({id:'f'.repeat(32),projectId:job.projectId,owner:job.owner,parentId:null,kind:'image',filename:'f'.repeat(32)+'.png',mime:'image/png',label:'Chair',createdAt:new Date().toISOString(),sample:false,prompt:'',model:'img',jobId:job.id});
    await store().updateJob(job.id,'ready',{result:'f'.repeat(32)});
    const done=await call(token,'check_creation',{creation_id:job.id});
    assert.equal(done.data.state,'ready');assert.equal(done.content[1].mimeType,'image/jpeg');
    const made=await call(token,'create_post',{brand:{name:'Oddly'},kind:'launch',headline:'The red one',image_id:done.data.files[0].id,sizes:['wide']});
    assert.equal(made.data.image_id,'f'.repeat(32));
    assert.ok((await call(stranger,'create_post',{brand:{name:'Oddly'},kind:'launch',headline:'Mine',image_id})).isError);
    assert.deepEqual(spent,[]);
  }finally{for(const k of Object.keys(process.env))if(!(k in env))delete process.env[k];Object.assign(process.env,env);}
});
test('a published server ignores the Host header and refuses plain http settings',()=>{
  process.env.BLUE_STUDIO_SITE_URL='https://studio.example/x';
  assert.equal(site.siteOrigin('localhost:3107'),'https://studio.example');assert.equal(site.siteOrigin('evil.example'),'https://studio.example');
  process.env.BLUE_STUDIO_SITE_URL='http://studio.example';assert.equal(site.siteOrigin('studio.example'),undefined);
  delete process.env.BLUE_STUDIO_SITE_URL;
});
