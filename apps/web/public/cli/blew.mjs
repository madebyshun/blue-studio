#!/usr/bin/env node
// Blew command line. One file, no dependencies, Node 20 or newer.
import {createServer} from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {homedir} from 'node:os';
import path from 'node:path';

const HELP=`Blew

  login [--server <url>]        Sign in through your browser
  logout                        Forget this computer
  credits                       Credits left
  refs [words] [--topic t]      Search real posts
  post <file.json>              Draw a post in three sizes (same fields as create_post)
  image "<prompt>"              --format wide|square|story|portrait|photo|poster|print|cinema
                                --count 1-4  --look <preset>  --color #rrggbb
                                --seed <number> repeats a picture  --avoid "people, text"
  edit <image id> "<change>"    Change one thing, keep the rest
  enlarge <image id>            Make it two times larger, or four with --scale 4
  cutout <image id>             Remove the background, keep the subject as a PNG
  video <image id> "<motion>"   Five second clip from a still
  models [words] [--task t]     Models that run here, with prices (--all for Venice's whole catalog)
  upload <file or https link>   Add a photo to your account
  guide [topic]                 How to ask: image, edit, video, upscale, cutout or post
  files                         Recent files
  status <creation id>          Check on a creation and save its files
  cancel <creation id>          Stop a creation that has not started and get the credits back

  --out <folder>  Where files are saved (default: blew)
  --yes           Skip the price question. Credits are spent without asking.
  --json          Print the raw result

BLEW_KEY and BLEW_SERVER work in place of login.`;

const FLAGS=new Set(['server','topic','format','count','look','color','out','scale','task','seed','avoid']),SWITCHES=new Set(['yes','json','help','all']);
const args=[],opt={};
for(let i=2;i<process.argv.length;i++){
  const a=process.argv[i];
  if(!a.startsWith('--')){args.push(a);continue;}
  const name=a.slice(2);
  if(SWITCHES.has(name))opt[name]=true;
  else if(FLAGS.has(name)&&process.argv[i+1]!==undefined)opt[name]=process.argv[++i];
  else stop(`Unknown or incomplete option ${a}. Run with --help.`);
}
function stop(message){console.error(message);process.exit(1);}
const [command,...rest]=args;
const store=path.join(process.env.XDG_CONFIG_HOME||path.join(homedir(),'.config'),'blew','auth.json');
const load=async()=>{try{return JSON.parse(await readFile(store,'utf8'));}catch{return null;}};
async function keep(auth){await mkdir(path.dirname(store),{recursive:true,mode:0o700});await writeFile(store,JSON.stringify(auth),{mode:0o600});}
function origin(raw){
  const u=URL.canParse(raw)?new URL(raw):stop('Give the server as a full address, such as https://example.com');
  if(u.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(u.hostname))stop('The server must use https.');
  return u.origin;
}
const form=body=>({method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body)});

async function login(){
  const base=origin(opt.server||process.env.BLEW_SERVER||(await load())?.server||stop('Add --server <address of Blew>.'));
  const meta=await fetch(base+'/.well-known/oauth-authorization-server').then(r=>r.ok?r.json():null).catch(()=>null);
  if(!meta)stop('No Blew server answered at '+base);
  for(const k of ['authorization_endpoint','token_endpoint','registration_endpoint'])if(new URL(meta[k]).origin!==base)stop('That server’s sign-in settings point somewhere else.');
  const state=randomBytes(16).toString('hex'),verifier=randomBytes(32).toString('base64url');
  let finish;const answer=new Promise(r=>{finish=r;});
  const server=createServer((req,res)=>{
    const u=new URL(req.url,'http://127.0.0.1');
    if(u.pathname!=='/callback'||u.searchParams.get('state')!==state){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8',Connection:'close'}).end(u.searchParams.has('code')?'Signed in. You can close this tab.':'Not connected. You can close this tab.');
    finish(u.searchParams.get('code'));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const redirect=`http://127.0.0.1:${server.address().port}/callback`;
  const client=await fetch(meta.registration_endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'Blew CLI',redirect_uris:['http://127.0.0.1/callback'],token_endpoint_auth_method:'none'})}).then(r=>r.json());
  if(!client.client_id)stop('The server refused to register this computer.');
  const resource=base+'/api/v1/mcp';
  const url=meta.authorization_endpoint+'?'+new URLSearchParams({response_type:'code',client_id:client.client_id,redirect_uri:redirect,state,resource,scope:'design generate',code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
  console.log('Opening your browser. If nothing happens, open this link:\n'+url);
  const [bin,pre]=process.platform==='darwin'?['open',[]]:process.platform==='win32'?['rundll32',['url.dll,FileProtocolHandler']]:['xdg-open',[]];
  if(!process.env.BLEW_NO_BROWSER)spawn(bin,[...pre,url],{stdio:'ignore',detached:true}).on('error',()=>{}).unref();
  const timer=setTimeout(()=>stop('Nobody finished signing in. Run login again.'),300_000);
  const code=await answer;clearTimeout(timer);server.close();
  if(!code)stop('Sign-in was cancelled.');
  const t=await fetch(meta.token_endpoint,form({grant_type:'authorization_code',code,client_id:client.client_id,redirect_uri:redirect,code_verifier:verifier,resource})).then(r=>r.json());
  if(!t.access_token)stop('Sign-in failed: '+(t.error_description||t.error));
  await keep({server:base,client:client.client_id,access:t.access_token,refresh:t.refresh_token});
  console.log('Signed in.');
}
async function session(){
  if(process.env.BLEW_KEY)return {server:origin(process.env.BLEW_SERVER||stop('Set BLEW_SERVER as well.')),access:process.env.BLEW_KEY};
  return await load()||stop('Sign in first: blew login --server <address>');
}
let auth;
async function call(name,input={}){
  auth??=await session();
  const send=()=>fetch(auth.server+'/api/v1/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+auth.access},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:input}})}).catch(()=>stop('Could not reach '+auth.server));
  let r=await send();
  if(r.status===401&&auth.refresh){
    const t=await fetch(auth.server+'/api/oauth/token',form({grant_type:'refresh_token',refresh_token:auth.refresh,client_id:auth.client})).then(x=>x.json()).catch(()=>({}));
    if(t.access_token){auth={...auth,access:t.access_token,refresh:t.refresh_token};await keep(auth);r=await send();}
  }
  if(r.status===401)stop('Your sign-in has ended. Run login again.');
  const body=await r.json().catch(()=>stop('The server answered with an error ('+r.status+').'));
  if(body.error)stop(body.error.message);
  const text=body.result.content[0].text;
  if(body.result.isError)stop(text);
  const data=JSON.parse(text);
  if(opt.json)console.log(JSON.stringify(data,null,2));
  return data;
}
const log=(...a)=>{if(!opt.json)console.log(...a);};
async function download(url,fallback){
  if(new URL(url).origin!==auth.server)stop('Refused to download from another address.');
  const r=await fetch(url);
  if(!r.ok)stop('A file could not be downloaded.');
  const given=r.headers.get('content-disposition')?.match(/filename="([\w.-]+)"/)?.[1]||fallback,dir=path.resolve(opt.out||'blew');
  await mkdir(dir,{recursive:true});
  const bytes=Buffer.from(await r.arrayBuffer()),{name,ext}=path.parse(path.basename(given));
  // Never replace a file that is already there.
  for(let i=1;;i++){
    const to=path.join(dir,i===1?name+ext:`${name}-${i}${ext}`);
    try{await writeFile(to,bytes,{flag:'wx'});log('Saved '+path.relative('.',to));return;}catch(e){if(e.code!=='EEXIST')throw e;}
  }
}
async function wait(id){
  for(let i=0;i<60;i++){
    const r=await call('check_creation',{creation_id:id,wait_seconds:20});
    if(r.state==='running'){log('Working');continue;}
    if(r.state!=='ready')stop(r.reason||r.next);
    for(const f of r.files)await download(f.link,f.id);
    log('Ids: '+r.files.map(f=>f.id).join(', '));
    return;
  }
  log('Still working. Run: blew status '+id);
}
async function paid(tool,input){
  const q=await call(tool,input);
  log(`${q.summary} Costs ${q.credits} credits of your ${q.credits_left}. Model: ${q.model} on ${q.provider}.`);
  if(!opt.yes){
    if(!process.stdin.isTTY)stop('Nothing was spent. Add --yes to approve the price without a question.');
    const ask=createInterface({input:process.stdin,output:process.stdout}),a=await ask.question('Go ahead? (y/n) ');ask.close();
    if(!/^y(es)?$/i.test(a.trim()))return log('Nothing was spent.');
  }
  await wait((await call('approve_quote',{quote_id:q.quote_id})).creation_id);
}
const need=(v,what)=>v||stop(`Missing ${what}. Run with --help.`);

if(opt.help||!command)console.log(HELP);
else if(command==='login')await login();
else if(command==='logout'){const a=await load();if(a?.refresh)await fetch(a.server+'/api/oauth/revoke',form({token:a.refresh})).catch(()=>{});await rm(store,{force:true});console.log('Signed out.');}
else if(command==='credits'){const a=await call('get_account');log(a.credits_left+' credits left');}
else if(command==='refs'){const r=await call('find_references',{query:rest.join(' '),...(opt.topic?{topic:opt.topic}:{}),limit:8});if(r.note)log(r.note+'\n');for(const p of r.posts)log(`${p.by}, ${p.topic}, ${p.date}\n${p.link}\n${p.borrow}\n`);}
else if(command==='post'){
  let input;try{input=JSON.parse(await readFile(need(rest[0],'a JSON file'),'utf8'));}catch(e){stop('That file could not be read as JSON: '+e.message);}
  const r=await call('create_post',input);for(const f of r.files){await download(f.svg,f.name);await download(f.png,f.name.replace('.svg','.png'));}
}
else if(command==='image')await paid('create_image',{prompt:need(rest.join(' '),'a prompt'),...(opt.format?{format:opt.format}:{}),...(opt.count?{count:Number(opt.count)}:{}),...(opt.look?{look:opt.look}:{}),...(opt.color?{color:opt.color}:{}),...(opt.seed?{seed:Number(opt.seed)}:{}),...(opt.avoid?{avoid:opt.avoid}:{})});
else if(command==='edit')await paid('edit_image',{image_id:need(rest[0],'an image id'),change:need(rest.slice(1).join(' '),'the change')});
else if(command==='enlarge')await paid('upscale_image',{image_id:need(rest[0],'an image id'),scale:opt.scale==='4'?4:2});
else if(command==='cutout')await paid('remove_background',{image_id:need(rest[0],'an image id')});
else if(command==='models'){const r=await call('find_models',{...(rest.length?{query:rest.join(' ')}:{}),...(opt.task?{task:opt.task}:{}),runs_here:!opt.all,limit:25});for(const m of r.models){const p=m.price||{};log(`${m.id}  ${m.task}  ${p.credits!==undefined?p.credits+' credits per '+p.per:p.credits_from!==undefined?'from '+p.credits_from+' credits per '+p.per:'priced when you ask'}  ${m.privacy||''}${m.runs_here?'':'  (not switched on here)'}`);}if(!r.models.length)log('No model matches.');}
else if(command==='video')await paid('create_video',{image_id:need(rest[0],'an image id'),motion:need(rest.slice(1).join(' '),'the motion')});
else if(command==='guide'){const g=await call('get_guide',rest[0]?{topic:rest[0]}:{});log(`${g.topic} (${g.tool}). ${g.costs}\n\nIn this order:\n- ${g.order.join('\n- ')}\n\nWrite it like this:\n- ${g.write_it_like.join('\n- ')}\n\nAvoid:\n- ${g.avoid.join('\n- ')}\n\nExample: ${JSON.stringify(g.example)}\n\n${g.then}`);}
else if(command==='upload'&&/^https:\/\//i.test(rest[0]||'')){const r=await call('add_photo',{url:rest[0]});console.log('Image id: '+r.image_id);}
else if(command==='upload'){
  const file=need(rest[0],'a file'),bytes=await readFile(file).catch(()=>stop('That file could not be read.')),{upload_api:link}=await call('add_photo');
  const body=new FormData();body.set('file',new Blob([bytes]),path.basename(file));
  const r=await fetch(link,{method:'POST',body}),d=await r.json();
  if(!r.ok)stop(d.error);
  console.log('Image id: '+d.image_id);
}
else if(command==='files')for(const f of (await call('list_creations',{limit:20})).files)log(`${f.id}  ${f.type.padEnd(5)}  ${f.label}`);
else if(command==='status')await wait(need(rest[0],'a creation id'));
else if(command==='cancel'){const r=await call('cancel_creation',{creation_id:need(rest[0],'a creation id')});log(r.state==='cancelled'?`Cancelled. ${r.credits_returned} credits are back; you have ${r.credits_left}.`:r.next);}
else stop(`Unknown command ${command}. Run with --help.`);
