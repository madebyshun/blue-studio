import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Accounts,isMetadataClient} from '../packages/platform/accounts';
import {resolveClient} from '../packages/platform/client-metadata';
import {fetchPublicJson,signAssetAccess,verifyAssetAccess} from '../packages/platform/storage';
import {imageBody} from '../packages/venice/client';
import {PROMPTS,promptFor} from '../packages/agents/prompts';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blew-next-test-'));
process.env.BLUE_STUDIO_DATA_DIR=dir;
// Imported after the data folder is set, so nothing here can reach the real one.
const {memoryDb}=await import('../packages/storage/sql');
process.env.BLUE_STUDIO_AUTH_SECRET='t'.repeat(40);
test.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
// Loaded after the data folder is set, so tests never open a real workspace.
const {Store}=await import('../packages/storage/db');
const creative=await import('../packages/agents/creative');
const {callTool,toolsFor}=await import('../packages/agents/tools');
const {dispatch}=await import('../packages/agents/mcp');

const account={id:'acct1',email:'a@example.com',created:0,creditMicros:1_000_000};
async function ready(){
  const db=new Store(':memory:'),c={account,scopes:['design','generate'],origin:'http://localhost:3107',db};
  const p=await creative.workspace(c),start=async ()=>db.approve((await db.quote(account.id,p.id,'image','m',{prompt:'x'},20_000)).id,account.id);
  return {db,c,start};
}
const said=async(r:unknown)=>{const v=await r as {content:{text:string}[];isError?:true};return {error:!!v.isError,text:v.content[0].text,data:v.isError?undefined:JSON.parse(v.content[0].text)};};

test('a creation that has not started can be cancelled, and its credits come back',async()=>{
  const {db,c,start}=await ready(),job=await start();
  assert.equal(await creative.creditsLeft(c),98);
  const r=await said(await callTool('cancel_creation',{creation_id:job.id},c));
  assert.equal(r.data.state,'cancelled');assert.equal(r.data.credits_returned,2);assert.equal(r.data.credits_left,100);
  assert.equal((await db.job(job.id)).state,'failed');assert.equal(await db.spentMicros(account.id),0);
  assert.equal(await db.claim(),null,'a cancelled job is never picked up');
  // Asking again is harmless and gives nothing back twice.
  const again=await said(await callTool('cancel_creation',{creation_id:job.id},c));
  assert.equal(again.data.state,'stopped');assert.equal(again.data.credits_returned,0);
  const seen=await said(await callTool('check_creation',{creation_id:job.id,wait_seconds:0},c));
  assert.equal(seen.data.state,'failed');assert.match(seen.data.reason,/Cancelled/);
});

test('work Venice already has cannot be cancelled, and the reserve stays',async()=>{
  const {db,c,start}=await ready(),job=await start();
  assert.equal((await db.claim())!.id,job.id);
  const late=await said(await callTool('cancel_creation',{creation_id:job.id},c));
  assert.equal(late.error,true);assert.match(late.text,/Too late to cancel/);
  assert.equal((await db.job(job.id)).state,'submitting');assert.equal(await db.spentMicros(account.id),20_000);
  await db.updateJob(job.id,'ready',{result:'x'});
  assert.match((await said(await callTool('cancel_creation',{creation_id:job.id},c))).text,/already finished/);
  assert.equal(await db.spentMicros(account.id),20_000);
});

test('nobody cancels a creation of another account',async()=>{
  const {db,c,start}=await ready(),job=await start(),other={...c,account:{...account,id:'acct2'}};
  assert.match((await said(await callTool('cancel_creation',{creation_id:job.id},other))).text,/No creation with that id/);
  await assert.rejects(()=>db.cancel(job.id,'acct2'));
  assert.equal((await db.job(job.id)).state,'queued');
});

test('file links last fifteen minutes unless asked, and never more than a day',async ()=>{
  const {c}=await ready(),a={id:'a'.repeat(32),filename:'a'.repeat(32)+'.png'},now=Math.floor(Date.now()/1000);
  const exp=(link:string)=>Number(new URL(link).searchParams.get('exp'))-now;
  assert.ok(Math.abs(exp(creative.mediaLink(c,a))-900)<=2);
  assert.ok(Math.abs(exp(creative.mediaLink({...c,linkSeconds:7200},a))-7200)<=2);
  assert.ok(Math.abs(exp(creative.mediaLink({...c,linkSeconds:9_999_999},a))-86_400)<=2);
  // A longer link is still tied to one file of one account and still ends.
  const secret='s'.repeat(32),at=Date.UTC(2026,11,14),s=signAssetAccess(a.id,account.id,secret,86_400,at);
  assert.equal(verifyAssetAccess(a.id,account.id,s.exp,s.sig,secret,at+86_399_000),true);
  assert.equal(verifyAssetAccess(a.id,account.id,s.exp,s.sig,secret,at+86_401_000),false);
  assert.equal(verifyAssetAccess(a.id,'acct2',s.exp,s.sig,secret,at),false);
  assert.equal(creative.list.safeParse({link_minutes:1441}).success,false);
  assert.equal(creative.check.safeParse({creation_id:a.id,link_minutes:5}).success,false);
});

test('list_creations says how long its links last',async()=>{
  const {c}=await ready(),a=await creative.saveFile(c,'<svg xmlns="http://www.w3.org/2000/svg"/>',{ext:'svg',label:'One',prompt:'{}',model:'layout'});
  const r=await said(await callTool('list_creations',{link_minutes:120},c));
  assert.equal(r.data.links_valid_for_minutes,120);assert.equal(r.data.files[0].id,a.id);
  const left=Number(new URL(r.data.files[0].link).searchParams.get('exp'))-Math.floor(Date.now()/1000);
  assert.ok(Math.abs(left-7200)<=2);
});

test('approve_quote can wait and return the outcome in the same reply',async()=>{
  const {db,c}=await ready(),p=await creative.workspace(c),q=await db.quote(account.id,p.id,'image','m',{prompt:'x'},20_000);
  // The worker fails it while the tool waits; the reply already holds the outcome.
  setTimeout(async ()=>{const j=(await db.claim())!;await db.updateJob(j.id,'failed',{error:'Venice rejected this request (400).'});await db.release(j.id);},150);
  const r=await said(await callTool('approve_quote',{quote_id:q.id,wait_seconds:5},c));
  assert.equal(r.data.state,'failed');assert.match(r.data.reason,/rejected/);assert.equal(r.data.credits_left,100);
  const plain=await db.quote(account.id,p.id,'image','m',{prompt:'x'},20_000),s=await said(await callTool('approve_quote',{quote_id:plain.id},c));
  assert.equal(s.data.state,'running');assert.ok(s.data.creation_id);
});

test('seed and avoid reach Venice only when given',()=>{
  const model={id:'m',type:'image',model_spec:{pricing:{generation:{usd:.01}},constraints:{}}};
  const plain=imageBody(model,'a hill','1:1') as Record<string,unknown>;
  assert.equal('seed' in plain,false);assert.equal('negative_prompt' in plain,false);
  const set=imageBody(model,'a hill','1:1',1,{seed:42,avoid:' people, cars '}) as Record<string,unknown>;
  assert.equal(set.seed,42);assert.equal(set.negative_prompt,'people, cars');
  for(const bad of [0,-3,1.5,'7',null])assert.equal('seed' in imageBody(model,'a hill','1:1',1,{seed:bad}),false,String(bad));
  assert.equal(creative.image.safeParse({prompt:'a hill',seed:42,avoid:'people'}).success,true);
  assert.equal(creative.image.safeParse({prompt:'a hill',seed:0}).success,false);
  assert.equal(creative.image.safeParse({prompt:'a hill',avoid:'x'.repeat(301)}).success,false);
});

const APP='https://app.example.com/oauth/client.json',BACK='https://app.example.com/callback',RESOURCE='http://localhost:3107/api/v1/mcp';
const DOC={client_id:APP,client_name:'Example App',redirect_uris:[BACK,'http://127.0.0.1/callback'],token_endpoint_auth_method:'none'};
const accountsAt=()=>{let now=Date.UTC(2026,11,14);const a=new Accounts(memoryDb(),()=>now);return {a,wait:(ms:number)=>{now+=ms;}};};

test('a client id is a metadata address only when it is a plain https address with a path',()=>{
  for(const ok of [APP,'https://claude.ai/oauth/client-metadata','https://x.dev/a?v=1'])assert.equal(isMetadataClient(ok),true,ok);
  for(const no of ['bsc_'+'a'.repeat(32),'http://app.example.com/c.json','https://app.example.com','https://app.example.com/','https://u:p@app.example.com/c.json','https://app.example.com/c.json#x','https://app.example.com/a/../c.json','https://app.example.com/./c.json','https://APP.example.com/c.json','https://app.example.com/'+'a'.repeat(300),'']) assert.equal(isMetadataClient(no),false,no);
});

test('an app signs in with its own metadata document, with no registration',async()=>{
  const {a,wait}=accountsAt();let reads=0;
  const read=async(url:string)=>{reads++;assert.equal(url,APP);return DOC;};
  const client=await resolveClient(a,APP,read);
  assert.deepEqual(client,{id:APP,name:'Example App',redirects:DOC.redirect_uris});
  await resolveClient(a,APP,read);assert.equal(reads,1,'kept for an hour');
  wait(61*60_000);await resolveClient(a,APP,read);assert.equal(reads,2,'read again after an hour');
  // The whole sign-in works with the address as client id.
  const {id,code:login}=await a.startLogin('a@example.com'),{account}=await a.finishLogin(id,login);
  const verifier='v'.repeat(50),challenge=createHash('sha256').update(verifier).digest('base64url');
  const code=await a.authorize(account.id,{client:APP,redirect:'http://127.0.0.1:51234/callback',challenge,resource:RESOURCE,scopes:['design']});
  const t=await a.exchange({code,client:APP,redirect:'http://127.0.0.1:51234/callback',verifier,resource:RESOURCE});
  assert.equal((await a.verify(t.access_token,RESOURCE))!.account.id,account.id);
  assert.equal((await a.connections(account.id))[0].name,'Example App');
  await assert.rejects(()=>a.authorize(account.id,{client:APP,redirect:'https://evil.example.com/callback',challenge,resource:RESOURCE,scopes:['design']}),/can’t be approved/);
  // If the address stops answering, the last good copy still works; a changed document replaces it.
  wait(61*60_000);
  assert.equal((await resolveClient(a,APP,async()=>{throw new Error('down');}))!.name,'Example App');
  assert.deepEqual((await resolveClient(a,APP,async()=>({...DOC,redirect_uris:[BACK]})))!.redirects,[BACK]);
});

test('a metadata document that does not check out is refused',async()=>{
  const {a}=accountsAt(),refused=async(doc:unknown,id=APP)=>assert.equal(await resolveClient(a,id,async()=>doc),undefined,JSON.stringify(doc));
  await refused({...DOC,client_id:'https://other.example.com/client.json'});
  await refused({...DOC,redirect_uris:[]});
  await refused({...DOC,redirect_uris:['http://evil.example.com/cb']});
  await refused({...DOC,redirect_uris:['javascript:alert(1)']});
  await refused({...DOC,token_endpoint_auth_method:'client_secret_post'});
  await refused({...DOC,client_secret:'x'});
  await refused('not an object');await refused(null);await refused([DOC]);
  assert.equal(await a.client(APP),undefined,'nothing was kept');
  // A registered id is looked up and never fetched.
  const reg=await a.register({client_name:'Old way',redirect_uris:[BACK]});
  assert.equal((await resolveClient(a,reg.id,async()=>{throw new Error('must not fetch');}))!.name,'Old way');
  assert.equal(await resolveClient(a,'bsc_unknown',async()=>{throw new Error('must not fetch');}),undefined);
  // The name falls back to the host, and control characters are dropped.
  assert.equal((await resolveClient(a,APP,async()=>({...DOC,client_name:undefined})))!.name,'app.example.com');
});

test('the metadata document is read only from a public https address, small, JSON, with no redirects',async()=>{
  const PUBLIC=async()=>[{address:'93.184.216.34'}],json=(body:string,init:ResponseInit={})=>new Response(body,{headers:{'content-type':'application/json'},...init});
  let seen:RequestInit|undefined;
  const ok=(async(_:URL,init:RequestInit)=>{seen=init;return json(JSON.stringify(DOC));}) as unknown as typeof fetch;
  assert.deepEqual(await fetchPublicJson(APP,{fetcher:ok,lookup:PUBLIC}),DOC);
  assert.equal(seen!.redirect,'manual');assert.deepEqual(Object.keys(seen!.headers as object).sort(),['Accept','User-Agent']);
  const never=(async()=>{throw new Error('must not be called');}) as unknown as typeof fetch;
  for(const bad of ['http://app.example.com/c.json','https://localhost/c.json','https://10.0.0.5/c.json','https://169.254.169.254/c.json','https://[::1]/c.json'])await assert.rejects(()=>fetchPublicJson(bad,{fetcher:never,lookup:PUBLIC}),Error,bad);
  await assert.rejects(()=>fetchPublicJson(APP,{fetcher:never,lookup:async()=>[{address:'192.168.1.9'}]}),/blocked/);
  await assert.rejects(()=>fetchPublicJson(APP,{fetcher:(async()=>new Response(null,{status:302,headers:{location:'https://example.org/c.json'}})) as unknown as typeof fetch,lookup:PUBLIC}),/answered 302/);
  await assert.rejects(()=>fetchPublicJson(APP,{fetcher:(async()=>new Response('<html>',{headers:{'content-type':'text/html'}})) as unknown as typeof fetch,lookup:PUBLIC}),/not a JSON/);
  await assert.rejects(()=>fetchPublicJson(APP,{fetcher:(async()=>json('"'+'a'.repeat(20_000)+'"')) as unknown as typeof fetch,lookup:PUBLIC}),/too large/);
  await assert.rejects(()=>fetchPublicJson(APP,{fetcher:(async()=>json('{nope')) as unknown as typeof fetch,lookup:PUBLIC}));
});

const rpc=async(method:string,params?:unknown)=>(await dispatch(new Request('http://localhost/api/v1/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}))).json();

test('the server offers ready-made prompts and fills them in',async()=>{
  const hello=await rpc('initialize',{protocolVersion:'2025-06-18'});
  assert.deepEqual(hello.result.capabilities,{tools:{},prompts:{}});assert.equal(hello.result.serverInfo.version,'0.23.0');
  const {prompts}=(await rpc('prompts/list')).result;
  assert.deepEqual(prompts.map((p:{name:string})=>p.name),['picture','change_a_photo','launch_post','brand_kit','clip']);
  for(const p of prompts){assert.ok(p.title&&p.description);assert.equal('text' in p,false);for(const a of p.arguments)assert.ok(a.name&&a.description);}
  const got=(await rpc('prompts/get',{name:'picture',arguments:{idea:'a lighthouse at dawn',shape:'wide'}})).result;
  assert.equal(got.messages.length,1);assert.equal(got.messages[0].role,'user');
  assert.match(got.messages[0].content.text,/a lighthouse at dawn/);assert.match(got.messages[0].content.text,/format wide/);assert.match(got.messages[0].content.text,/wait for my yes/);
  assert.equal((await rpc('prompts/get',{name:'picture',arguments:{}})).error.code,-32602);
  assert.equal((await rpc('prompts/get',{name:'nope'})).error.code,-32602);
  // Every prompt names only tools that exist, and every paid one asks for a yes first.
  const names=new Set(toolsFor({} as never).map(t=>t.name));
  for(const p of PROMPTS){
    const made=promptFor(p.name,Object.fromEntries(p.arguments.map(a=>[a.name,'x'])));
    assert.equal(typeof made,'object');
    const text=(made as {messages:{content:{text:string}}[]}).messages[0].content.text;
    for(const word of text.match(/\b[a-z]+_[a-z_]+\b/g)??[])if(!['wait_seconds','image_id'].includes(word))assert.ok(names.has(word),`${p.name} names ${word}`);
    if(/create_image|edit_image|create_video/.test(text))assert.match(text,/wait for my yes/,p.name);
  }
  // Control characters in an argument never reach the prompt text.
  assert.doesNotMatch((promptFor('picture',{idea:'a hill\u0000\u001b[31m'}) as {messages:{content:{text:string}}[]}).messages[0].content.text,/[\u0000\u001b]/);
});

test('cancel_creation is listed with the account tools, after check_creation',()=>{
  const names=toolsFor({} as never).map(t=>t.name);
  assert.equal(names.length,20);
  assert.equal(names[names.indexOf('check_creation')+1],'cancel_creation');
  assert.equal(toolsFor().some(t=>t.name==='cancel_creation'),false,'not offered without an account');
});

test('eight shapes: each sizing family gets a canvas of the right proportion, and a shape a model lacks is refused',async()=>{
  const {SHAPES,imagePlan,makesShape}=await import('../packages/venice/client');
  assert.deepEqual(Object.values(creative.FORMATS),[...SHAPES]);
  const exact={id:'z',type:'image',model_spec:{pricing:{generation:{usd:.01}},constraints:{widthHeightDivisor:8}}};
  const listed={id:'q',type:'image',model_spec:{pricing:{generation:{usd:.03}},constraints:{aspectRatios:['1:1','3:2','16:9','21:9','9:16','2:3','3:4','4:5']}}};
  const tiers={id:'t',type:'image',model_spec:{pricing:{resolutions:{'1K':{usd:.04}}},constraints:{aspectRatios:['1:1','4:5'],resolutions:['1K']}}};
  for(const s of SHAPES){
    const [a,b]=s.split(':').map(Number);
    for(const m of [exact,listed]){
      const {width,height}=imagePlan(m,s).fields as {width:number;height:number};
      assert.ok(Math.abs(Math.log(width/height)-Math.log(a/b))<.03,`${m.id} ${s} ${width}x${height}`);
      assert.ok(width%8===0&&height%8===0,`${m.id} ${s} divisible by 8`);
    }
    const {width,height}=imagePlan(exact,s).fields as {width:number;height:number};
    assert.ok(Math.max(width,height)<=1280,`exact ${s} stays within 1280`);
  }
  assert.deepEqual(imagePlan(tiers,'4:5').fields,{aspect_ratio:'4:5',resolution:'1K'});
  assert.equal(makesShape(tiers,'21:9'),false);
  assert.equal(makesShape({...listed,model_spec:{...listed.model_spec,constraints:{aspectRatios:['1:1','16:9','9:16']}}},'4:5'),false,'a model that lists shapes without 4:5');
  assert.equal(makesShape(exact,'5:7'),false);assert.throws(()=>imageBody(exact,'a hill','5:7'),/does not make that shape/);
  for(const name of ['wide','square','story','portrait','photo','poster','print','cinema'])assert.equal(creative.image.safeParse({prompt:'a hill',format:name}).success,true,name);
  assert.equal(creative.image.safeParse({prompt:'a hill',format:'4:5'}).success,false);
});
