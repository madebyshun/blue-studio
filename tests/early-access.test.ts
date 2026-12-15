import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Accounts,CREDIT_MICROS,earlyAccess} from '../packages/platform/accounts';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blew-early-test-'));
process.env.BLUE_STUDIO_DATA_DIR=dir;
// Imported after the data folder is set, so nothing here can reach the real one.
const {memoryDb}=await import('../packages/storage/sql');
delete process.env.BLUE_STUDIO_SITE_URL;delete process.env.BLUE_STUDIO_EARLY_ACCESS;delete process.env.BLUE_STUDIO_TRIAL_CREDITS;
test.after(()=>{fs.rmSync(dir,{recursive:true,force:true});delete process.env.BLUE_STUDIO_EARLY_ACCESS;});
const {Store}=await import('../packages/storage/db');
const {STEPS,PAGE_STEPS,countStep,funnelByDay,funnelTotals}=await import('../packages/storage/funnel');
const {localOnly}=await import('../packages/storage/config');
const site=await import('../packages/platform/site');
const people=await import('../packages/platform/people');
const count=await import('../apps/web/src/app/api/v1/count/route');
const {dropLines}=await import('../scripts/remove-reference');
const read=(f:string)=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

let tick=1_000;
const fresh=()=>new Accounts(memoryDb(),()=>tick+=1_000);
const join=async (a:Accounts,email:string)=>{const {id,code}=await a.startLogin(email);return a.finishLogin(id,code);};
const early=async<T>(work:()=>T|Promise<T>)=>{process.env.BLUE_STUDIO_EARLY_ACCESS='on';try{return await work();}finally{delete process.env.BLUE_STUDIO_EARLY_ACCESS;}};

test('register-first is off unless the setting says so',()=>{
  assert.equal(earlyAccess({}),false);
  for(const v of ['on','1','true','YES'])assert.equal(earlyAccess({BLUE_STUDIO_EARLY_ACCESS:v}),true,v);
  for(const v of ['','off','0','no','maybe'])assert.equal(earlyAccess({BLUE_STUDIO_EARLY_ACCESS:v}),false,v);
});

test('a new account gets trial credits when Blew is open, and none while it is register-first',async ()=>{
  const a=fresh(),open=await join(a,'open@example.com');
  assert.equal(open.fresh,true);assert.equal(open.account.creditMicros,100*CREDIT_MICROS);assert.equal(!!open.account.waiting,false);
  const late=await early(()=>join(a,'late@example.com'));
  assert.equal(late.account.creditMicros,0);assert.equal(late.account.waiting,true);
  assert.equal((await a.account(late.account.id))!.waiting,true);
  assert.deepEqual(await a.line(),{waiting:1,granted:0});
  // Signing in again is not a new account and does not join twice.
  const again=await early(()=>join(a,'late@example.com'));
  assert.equal(again.fresh,false);assert.equal(again.account.id,late.account.id);assert.deepEqual(await a.line(),{waiting:1,granted:0});
  // Someone who already had an account keeps it as it was.
  assert.equal((await early(()=>join(a,'open@example.com'))).account.creditMicros,100*CREDIT_MICROS);
});

test('an email joins the list without a code, and nobody can tell whether it was known',async()=>{
  const a=fresh();
  await assert.rejects(a.joinList('one@example.com'),(e:any)=>e.code==='list_closed'&&e.status===409,'no list when Blew is open');
  assert.deepEqual(await a.line(),{waiting:0,granted:0});
  await early(async()=>{
    assert.deepEqual(await a.joinList(' One@Example.com '),{fresh:true});
    assert.deepEqual(await a.joinList('one@example.com'),{fresh:false});
    await a.joinList('two@example.com');
    for(const bad of ['','one','a@b','a b@example.com','x'.repeat(200)+'@example.com'])await assert.rejects(a.joinList(bad),(e:any)=>e.code==='invalid_email',bad);
    assert.deepEqual(await a.line(),{waiting:2,granted:0});
    // Joining is not signing in. The code comes later, and the person keeps their place.
    const back=await join(a,'one@example.com');
    assert.equal(back.fresh,false);assert.equal(back.account.waiting,true);assert.equal(back.account.creditMicros,0);
    assert.deepEqual(await a.line(),{waiting:2,granted:0});
  });
  assert.deepEqual((await a.grant(50,1)).map(p=>p.email),['one@example.com'],'first to join is first in line');
  // The route says the same thing for a new email and a known one, and never sets a session.
  const route=read('apps/web/src/app/api/account/[action]/route.ts'),part=route.slice(route.indexOf("action==='join'"),route.indexOf("action==='start'"));
  assert.match(part,/return reply\(\{ok:true\}\)/);assert.doesNotMatch(part,/jar\.set|reply\(\{[^}]*fresh/);assert.match(part,/allow\('join'/);
});

test('the list takes an email from any address of this site, and nothing else does',()=>{
  const base='https://blew.example',old='older.example';
  for(const action of ['join','me','start','verify','consent','delete-file'])assert.equal(site.fromOurPages(action,base,'blew.example',base),true,action);
  for(const action of ['join','me'])assert.equal(site.fromOurPages(action,'https://'+old,old,base),true,action);
  for(const action of ['start','verify','consent','sign-out','delete-file','delete-account'])assert.equal(site.fromOurPages(action,'https://'+old,old,base),false,action);
  for(const bad of ['https://evil.example','http://'+old,'null',null])assert.equal(site.fromOurPages('join',bad,old,base),false,String(bad));
  assert.equal(site.fromOurPages('join','https://'+old,old,undefined),false);
});

test('only the operator may let people in, and a Host header cannot pretend to be this computer',()=>{
  const pub={BLUE_STUDIO_SITE_URL:'https://blew.example',BLUE_STUDIO_OPERATOR_EMAIL:' Boss@Example.com '} as unknown as NodeJS.ProcessEnv,who=(email:string)=>({id:'acct_x',email,created:0,creditMicros:0});
  assert.equal(site.operates(who('boss@example.com'),'blew.example',pub),true);
  for(const email of ['someone@example.com','boss@example.com.evil.example',''])assert.equal(site.operates(who(email),'blew.example',pub),false,email);
  assert.equal(site.operates(undefined,'localhost:3107',pub),false);
  // A dashboard or a terminal can leave quotes, a name or a line break around the address.
  for(const raw of ['"boss@example.com"',"'Boss@example.com'\n",'The Boss <boss@example.com>'])assert.equal(site.operates(who('boss@example.com'),'blew.example',{...pub,BLUE_STUDIO_OPERATOR_EMAIL:raw}),true,raw);
  for(const raw of ['','y','boss','@example.com'])assert.equal(site.operates(who(raw),'blew.example',{...pub,BLUE_STUDIO_OPERATOR_EMAIL:raw}),false,raw);
  // No name set: nobody is the operator, not even an account with an empty email.
  assert.equal(site.operates(who(''),'blew.example',{BLUE_STUDIO_SITE_URL:'https://blew.example'} as unknown as NodeJS.ProcessEnv),false);
  assert.equal(site.operates(undefined,'localhost:3107',{} as NodeJS.ProcessEnv),true);
  assert.equal(site.operates(undefined,'localhost:3107',{BLUE_STUDIO_HOST:'0.0.0.0'} as unknown as NodeJS.ProcessEnv),false,'a server that answers other machines is never local');
  const route=read('apps/web/src/app/api/people/[action]/route.ts');
  assert.ok(route.indexOf("!operates(me,host)")>0&&route.indexOf("!operates(me,host)")<route.indexOf('lookInput.safeParse'),'checked before anything is read');
  assert.match(route,/req\.headers\.get\('origin'\)!==base/);assert.match(read('apps/web/src/app/people/page.tsx'),/if\(!operates\([^\n]+\{\n    if\(!me\)redirect\([^\n]+\n[^}]*    notFound\(\);\n  \}/);
});

test('letting people in: look first, then exactly that list, once',async()=>{
  const s=new Store(memoryDb()),a=new Accounts(s.db,()=>tick+=1_000);
  await early(async()=>{for(const n of ['one','two','three'])await a.joinList(n+'@example.com');});
  const seen=await people.look(a,s,people.lookInput.parse({next:2,credits:100}));
  assert.deepEqual(seen.people.map(p=>p.email),['one@example.com','two@example.com']);assert.equal(seen.most,2);assert.equal(seen.over,false);
  assert.deepEqual(await a.line(),{waiting:3,granted:0},'looking changes nothing');
  const body=people.letInInput.parse({ids:seen.people.map(p=>p.id),credits:100,notify:true}),told:string[]=[];
  const tell=async(email:string)=>{if(email.startsWith('two'))throw new Error('refused');told.push(email);};
  const first=await people.letIn(a,body,tell,0);
  assert.deepEqual(first,{people:['one@example.com','two@example.com'],credits:100,already:0,sent:1,failed:['two@example.com']});
  // A second press names the same two people, so nobody else gets in, nobody is paid twice and nobody is emailed again.
  assert.deepEqual(await people.letIn(a,body,tell,0),{people:[],credits:100,already:2,sent:0,failed:[]});
  assert.deepEqual(told,['one@example.com']);assert.deepEqual(await a.line(),{waiting:1,granted:2});
  assert.equal((await a.account(seen.people[0].id))!.creditMicros,100*CREDIT_MICROS);
  assert.deepEqual(await people.money(a,s),{cap:5,used:0,unused:2});
  // By email: known and waiting, already in, not on the list.
  assert.equal((await people.look(a,s,{email:' Three@Example.com ',credits:400})).over,true,'2 USD held and 4 more pass a cap of 5');
  await assert.rejects(people.look(a,s,{email:'one@example.com',credits:1}),(e:any)=>e.status===409);
  await assert.rejects(people.look(a,s,{email:'nobody@example.com',credits:1}),(e:any)=>e.status===404);
  for(const bad of [{next:0,credits:1},{next:51,credits:1},{next:1,credits:0},{next:1,credits:501},{next:1.5,credits:1},{email:'a@example.com',next:1,credits:1},{}])assert.equal(people.lookInput.safeParse(bad).success,false,JSON.stringify(bad));
  for(const bad of [{ids:[],credits:1,notify:false},{ids:['x'],credits:1,notify:false},{ids:body.ids,credits:501,notify:false},{ids:body.ids,credits:1}])assert.equal(people.letInInput.safeParse(bad).success,false);
});

test('when mail is too slow, the people not told are named and keep their credits',async()=>{
  const a=fresh();
  await early(async()=>{for(const n of ['one','two'])await a.joinList(n+'@example.com');});
  const ids=(await a.next(2)).map(p=>p.id),done=await people.letIn(a,{ids,credits:5,notify:true},async()=>{},0,-1);
  assert.deepEqual([done.people.length,done.sent,done.failed],[2,0,['one@example.com','two@example.com']]);
  for(const id of ids)assert.equal((await a.account(id))!.creditMicros,5*CREDIT_MICROS);
});

test('a visit from X or Instagram is told by the link or the site it came from, and nothing else is read',async()=>{
  const {source}=await import('../apps/web/src/components/Count');
  assert.equal(source('?s=x',''),'x');assert.equal(source('?s=ig','https://t.co/abc'),'ig','the mark in the link wins');
  assert.equal(source('','https://t.co/abc'),'x');assert.equal(source('','https://x.com/home'),'x');assert.equal(source('','https://l.instagram.com/?u=1'),'ig');
  for(const from of ['','not a url','https://example.com/?s=x','https://notx.com/','https://t.co.evil.example/','https://instagram.com.evil.example/'])assert.equal(source('?s=other',from),undefined,from);
});

test('Vercel Web Analytics hears the path of public pages only',async()=>{
  const {shareable}=await import('../apps/web/src/components/Visits');
  assert.equal(shareable('https://useblew.xyz/create?shape=wide&prompt=our%20secret%20launch#x'),'https://useblew.xyz/create','a prompt never leaves');
  assert.equal(shareable('https://useblew.xyz/inspiration?q=layoffs'),'https://useblew.xyz/inspiration');assert.equal(shareable('https://useblew.xyz/'),'https://useblew.xyz/');
  for(const p of ['/upload/abc123','/oauth/authorize?code=1','/sign-in?next=/people','/account','/people','/Upload/abc','not a url'])assert.equal(shareable(p.startsWith('/')?'https://useblew.xyz'+p:p),null,p);
  // Every page the server marks as private is also kept from it.
  const config=fs.readFileSync(new URL('../apps/web/next.config.ts',import.meta.url),'utf8'),list=config.match(/return \[('\/oauth[^\]]+)\]/)![1].match(/'([^']+)'/g)!.map(s=>s.slice(1,-1));
  assert.ok(list.length>=5);for(const p of list)assert.equal(shareable('https://useblew.xyz'+p.replace('/:path*','/x')),null,p);
});

test('joining stops at a flood',async()=>early(async()=>{
  const a=new Accounts(memoryDb(),()=>5_000_000);
  for(let i=0;i<300;i++)await a.joinList(`p${i}@example.com`);
  await assert.rejects(a.joinList('late@example.com'),(e:any)=>e.status===429);
}));

test('Create is shut to visitors while there is a list, and shows only real runs',()=>{
  const page=read('apps/web/src/app/create/page.tsx'),shut=page.indexOf('<Closed '),tool=page.indexOf('<Create ');
  assert.match(page,/if\(earlyAccess\(\)&&\(!account\|\|!!account\.waiting&&left<=0\)\)return/);
  assert.ok(shut>0&&tool>shut,'the closed page is returned before the tool');
  const reel=read('apps/web/src/app/create/Reel.tsx'),closed=read('apps/web/src/app/create/Closed.tsx');
  const files=[...closed.matchAll(/([a-z0-9-]+\.(?:webp|mp4))/g)].map(m=>m[1]).concat([...reel.matchAll(/\['([a-z-]+)','[A-Z]/g)].map(m=>`strip/${m[1]}.webp`));assert.ok(files.length>=25);
  for(const f of new Set(files))assert.ok(fs.existsSync(new URL('../apps/web/public/brand/samples/'+f,import.meta.url)),f);
  assert.doesNotMatch(reel+closed,/testimonial|Trusted by|active users|unlimited/i);
  assert.match(reel,/aria-label="Pause the moving pictures"/);assert.match(read('apps/web/src/components/agent.css'),/prefers-reduced-motion:reduce\)\{\.cl-reel/,'the strip stands still when asked to');
  assert.match(read('apps/web/src/app/privacy/page.tsx'),/a post or Create/,'the new count is named on the privacy page');
});

test('credits go to the people who waited longest, once each',async ()=>{
  const a=fresh(),ids:string[]=[];
  // One after another, so the order they joined in is known.
  await early(async()=>{for(const n of ['one','two','three'])ids.push((await join(a,n+'@example.com')).account.id);});
  const first=await a.grant(50,2);
  assert.deepEqual(first.map(p=>p.email),['one@example.com','two@example.com']);
  assert.equal((await a.account(ids[0]))!.creditMicros,50*CREDIT_MICROS);assert.equal((await a.account(ids[0]))!.waiting,false);
  assert.equal((await a.account(ids[0]))!.listed,true,'still known to have come through the list, so no page claims a trial it never had');
  assert.equal((await a.account(ids[2]))!.creditMicros,0);assert.equal((await a.account(ids[2]))!.waiting,true);
  assert.deepEqual(await a.line(),{waiting:1,granted:2});
  assert.deepEqual((await a.grant(50,10)).map(p=>p.email),['three@example.com']);
  assert.deepEqual(await a.grant(50,10),[]);
  assert.equal((await a.account(ids[0]))!.creditMicros,50*CREDIT_MICROS,'no second grant');
  for(const bad of [[0,1],[501,1],[1.5,1],[10,0],[10,10_001],[NaN,1]])await assert.rejects(()=>a.grant(bad[0],bad[1]),String(bad));
});

test('leaving while waiting keeps nothing; leaving after a grant cannot claim it twice',async ()=>{
  const a=fresh();
  const w=(await early(()=>join(a,'gone@example.com'))).account;
  await a.forget(w,0);
  assert.deepEqual(await a.line(),{waiting:0,granted:0});
  // Back again while still register-first: on the list again, as a new person.
  assert.equal((await early(()=>join(a,'gone@example.com'))).account.waiting,true);
  const g=(await early(()=>join(a,'had@example.com'))).account;
  await a.grant(40,5);
  await a.forget((await a.account(g.id))!,10*CREDIT_MICROS);
  const back=(await join(a,'had@example.com')).account;
  assert.equal(back.creditMicros,10*CREDIT_MICROS,'only what was left, not a fresh trial');assert.equal(!!back.waiting,false);
});

test('the “credits are ready” email says the amount and where to go, and says it is the only one',async()=>{
  process.env.BLUE_STUDIO_RESEND_KEY='re_test';process.env.BLUE_STUDIO_MAIL_FROM='Blew <hi@example.com>';
  const sent:{url:string;body:{to:string[];subject:string;text:string;from:string}}[]=[];
  await site.sendReady('p@example.com',75,'https://blew.example',async(url,init)=>{sent.push({url,body:JSON.parse(String(init.body))});return {ok:true};});
  assert.equal(sent.length,1);assert.equal(sent[0].url,'https://api.resend.com/emails');
  assert.deepEqual(sent[0].body.to,['p@example.com']);
  assert.match(sent[0].body.text,/75 credits/);assert.match(sent[0].body.text,/https:\/\/blew\.example\/create/);assert.match(sent[0].body.text,/only email/);
  await assert.rejects(site.sendReady('p@example.com',75,'https://blew.example',async()=>({ok:false})),/could not be sent/);
  delete process.env.BLUE_STUDIO_RESEND_KEY;delete process.env.BLUE_STUDIO_MAIL_FROM;
});

test('the counter keeps one number per day and step, and nothing else',async ()=>{
  const s=new Store(':memory:'),day=new Date('2026-12-14T10:00:00Z');
  await countStep(s,'visit',day);await countStep(s,'visit',day);await countStep(s,'post',day);await countStep(s,'join',new Date('2026-12-13T23:59:00Z'));
  await countStep(s,'nonsense' as never,day);
  const days=await funnelByDay(s,3,day);
  assert.deepEqual(days.map(d=>d.day),['2026-12-12','2026-12-13','2026-12-14']);
  assert.equal(days[2].visit,2);assert.equal(days[2].post,1);assert.equal(days[1].join,1);assert.equal(days[0].visit,0);
  const total=funnelTotals(days);
  assert.equal(total.visit,2);assert.equal(total.join,1);assert.equal(total.save,0);
  const columns=(await s.db.all("SELECT column_name AS name FROM information_schema.columns WHERE table_name='funnel' AND table_schema=current_schema() ORDER BY ordinal_position") as {name:string}[]).map(c=>c.name);
  assert.deepEqual(columns,['day','step','n'],'no column could hold a person, an address or a page');
  assert.equal(Number((await s.db.get('SELECT COUNT(*) n FROM funnel') as {n:number}).n),3);
  for(const p of PAGE_STEPS)assert.ok(STEPS.includes(p));
  assert.ok(!PAGE_STEPS.includes('join')&&!PAGE_STEPS.includes('ask')&&!PAGE_STEPS.includes('create'),'a page cannot report a sign-up or a purchase');
});

test('the count address takes a step name from Blew’s own pages only',async()=>{
  const call=(step:unknown,headers:Record<string,string>={})=>count.POST(new Request('http://localhost:3107/api/v1/count',{method:'POST',headers:{host:'localhost:3107',origin:'http://localhost:3107','content-type':'application/json',...headers},body:JSON.stringify({step})}));
  assert.equal((await call('post')).status,204);
  assert.equal((await call('join')).status,400,'a sign-up is counted by the server, not by a page');
  assert.equal((await call('x'.repeat(40))).status,400);
  assert.equal((await call({a:1})).status,400);
  assert.equal((await call('post',{origin:'https://evil.example'})).status,403);
  assert.equal((await call('post',{'sec-fetch-site':'cross-site'})).status,403);
  const {store}=await import('../packages/storage/db');
  assert.equal(funnelTotals(await funnelByDay(store(),1)).post,1);
  const src=read('apps/web/src/app/api/v1/count/route.ts');
  assert.doesNotMatch(src,/cookies\(|x-forwarded-for|user-agent|referer/i,'it reads nothing about the visitor');
});

test('the local workspace is shut on a public server, whatever the Host header says',()=>{
  assert.equal(localOnly('localhost:3107',{}),true);
  assert.equal(localOnly('127.0.0.1:3107',{}),true);
  assert.equal(localOnly('blew.example',{}),false);
  assert.equal(localOnly(null,{}),false);
  assert.equal(localOnly('localhost:3107',{BLUE_STUDIO_SITE_URL:'https://blew.example'}),false,'a forged Host must not open it');
  assert.equal(localOnly('localhost:3107',{BLUE_STUDIO_SITE_URL:'not a url'}),true);
  for(const f of ['apps/web/src/app/api/[...path]/route.ts','apps/web/src/app/api/v1/research/route.ts','packages/agents/venice-director.ts']){
    const src=read(f);assert.match(src,/localOnly\(/,f);assert.doesNotMatch(src,/\^\(localhost\|127/,f+' still trusts the Host header alone');
  }
});

test('a server that answers other machines is never local, even before its address is set',()=>{
  assert.equal(localOnly('localhost:3107',{BLUE_STUDIO_HOST:'0.0.0.0'}),false);
  assert.equal(localOnly('127.0.0.1:3107',{BLUE_STUDIO_HOST:'::'}),false);
  assert.equal(localOnly('localhost:3107',{BLUE_STUDIO_HOST:'127.0.0.1'}),true);
  assert.equal(localOnly('localhost:3107',{}),true);
  process.env.BLUE_STUDIO_HOST='0.0.0.0';
  try{assert.equal(site.siteOrigin('localhost:3107'),undefined,'so no sign-in code is ever shown on the page there');}finally{delete process.env.BLUE_STUDIO_HOST;}
  assert.equal(site.siteOrigin('localhost:3107'),'http://localhost:3107');
});

test('a post can be taken off both files without breaking them',()=>{
  const posts='[\n {"id": "1", "name": "A"},\n {"id": "2", "name": "B"},\n {"id": "3", "name": "C"}\n]\n';
  const mid=dropLines(posts,l=>l.includes('"id": "2"'));
  assert.equal(mid.removed,1);assert.deepEqual(JSON.parse(mid.text).map((p:{id:string})=>p.id),['1','3']);
  const last=dropLines(posts,l=>l.includes('"id": "3"'));
  assert.deepEqual(JSON.parse(last.text).map((p:{id:string})=>p.id),['1','2']);assert.ok(last.text.endsWith(']\n'));
  const media='{\n "1": {"src": "a"},\n "2": {"src": "b"}\n}\n';
  assert.deepEqual(Object.keys(JSON.parse(dropLines(media,l=>l.trimStart().startsWith('"2":')).text)),['1']);
  assert.equal(dropLines(posts,()=>false).removed,0);assert.deepEqual(JSON.parse(dropLines(posts,()=>false).text).length,3);
  // The real files keep one post per line, which is what the command relies on.
  const real=read('packages/agents/references.json'),n=JSON.parse(real).length;
  assert.equal(real.split('\n').filter(l=>l.includes('"id": "')).length,n);
  assert.deepEqual(JSON.parse(read('packages/agents/removed.json')),[]);
});

test('the pages say what the list is, and the server files keep secrets out',()=>{
  const signIn=read('apps/web/src/app/sign-in/SignIn.tsx'),join=read('apps/web/src/components/JoinList.tsx');
  assert.match(signIn,/Join the list for Create/);
  // Browser code cannot read server settings, so a page that shows them gets them from the server.
  assert.doesNotMatch(read('apps/web/src/app/kit/Kit.tsx'),/platform\/accounts|process\.env/);assert.match(read('apps/web/src/app/kit/page.tsx'),/force-dynamic/);assert.match(signIn,/We email you once/);
  assert.match(join,/tell you once/);assert.match(join,/<Join\/>/,'while there is a list, a saved graphic asks for an email only');assert.match(join,/post<Who>\('me'\)/);
  for(const f of ['apps/web/src/components/Editor.tsx','apps/web/src/components/KitEditor.tsx']){const s=read(f);assert.match(s,/saved&&<JoinList\/>/,f+' asks only after a save');assert.match(s,/count\('save'\)/,f);}
  const about=read('apps/web/src/app/about-posts/page.tsx');
  assert.match(about,/belong to the people who posted them/);assert.match(about,/Not an endorsement/);assert.match(about,/We will remove it/);
  assert.match(read('apps/web/src/components/AgentNav.tsx'),/href="\/about-posts"/);
  const privacy=read('apps/web/src/app/privacy/page.tsx');
  assert.match(privacy,/Counting visits/);assert.match(privacy,/one email/);
  const ignore=read('.dockerignore').split('\n'),docker=read('Dockerfile');
  for(const line of ['.env','.env.*','.bluebloom','.git','AGENT-LAUNCH.md'])assert.ok(ignore.includes(line),line+' must stay out of the image');
  assert.doesNotMatch(docker,/VENICE_API_KEY|RESEND_KEY|STRIPE/,'no key is named in the image');
  assert.match(docker,/ffmpeg/);assert.match(docker,/BLUE_STUDIO_DATA_DIR=\/data/);assert.match(read('scripts/server-start.sh'),/setpriv --reuid=node/);
  const start=read('scripts/studio.mjs');
  assert.match(start,/BLUE_STUDIO_HOST\|\|'127\.0\.0\.1'/,'this computer only, unless a server says otherwise');
  const example=read('.env.example');
  for(const k of ['BLUE_STUDIO_EARLY_ACCESS','BLUE_STUDIO_OPERATOR_EMAIL','BLUE_STUDIO_CONTACT_EMAIL','BLUE_STUDIO_HOST'])assert.match(example,new RegExp('^'+k+'=$','m'),k);
});

test('the Railway file asks for one copy, one disk at /data, no sleep, and holds no settings',async()=>{
  const {createRailwayContext,project}=await import('railway/iac');
  const program=(await import('../.railway/railway')).default;
  const plan=await program(createRailwayContext({environment:'production'}),project) as any;
  assert.deepEqual(plan.variables,{managed:false},'keys typed into Railway are never read, written or deleted by the file');
  const services=plan.resources.filter((r:any)=>r.type==='service'),disks=plan.resources.filter((r:any)=>r.type==='volume');
  assert.equal(services.length,1);assert.equal(disks.length,1);
  const [blew]=services;
  assert.equal(blew.build.builder,'DOCKERFILE');assert.equal(blew.build.dockerfilePath,'Dockerfile');
  assert.equal(blew.deploy.numReplicas,1,'the database is a file, so one copy');
  assert.equal(blew.deploy.sleepApplication,false,'the worker must keep running');
  assert.equal(blew.deploy.healthcheckPath,'/api/v1/status');
  assert.ok(fs.existsSync(new URL('../apps/web/src/app/api/v1/status/route.ts',import.meta.url)),'the page Railway checks exists');
  assert.equal(blew.source,undefined,'no repository is named for the owner');assert.equal(blew.variables,undefined);assert.doesNotMatch(JSON.stringify(blew),/"(variables|env)"/,'no setting is declared on the service');
  const mounts=Object.values(blew.volumeAttachments) as any[];
  assert.equal(mounts.length,1);assert.equal(mounts[0].mountPath,'/data');assert.equal(mounts[0].volume,disks[0].address);
  // The same folder the image keeps its data in.
  const docker=read('Dockerfile');
  assert.match(docker,/BLUE_STUDIO_DATA_DIR=\/data/);
  assert.doesNotMatch(docker,/^\s*VOLUME\b/m,'Railway refuses a Dockerfile with a VOLUME line');
  assert.match(docker,/^ARG BLUE_STUDIO_SITE_URL=/m,'Railway hands the address to the build through this line');
  const file=read('.railway/railway.ts');
  assert.doesNotMatch(file,/VENICE|RESEND|STRIPE|PAY_TO|@[a-z0-9-]+\.[a-z]{2,}|https?:\/\//i,'no key, email or address in the file');
  const up=read('.railwayignore').split('\n');
  for(const line of ['.env','.env.*','.bluebloom','AGENT-LAUNCH.md'])assert.ok(up.includes(line),line+' must not be sent to Railway');
  assert.ok(read('.gitignore').split('\n').includes('.env.*'));
  assert.match(read('scripts/server-run.sh'),/setpriv --reuid=node --regid=node/);
  assert.equal(fs.existsSync(new URL('../railway.json',import.meta.url))||fs.existsSync(new URL('../railway.toml',import.meta.url)),false,'the older kind of file is no longer read for new services');
});

test('no page or package folder is kept from the server by an ignore file',async()=>{
  const {execFileSync}=await import('node:child_process');
  const root=new URL('../',import.meta.url).pathname,dirs:string[]=[];
  const walk=(d:string,depth:number)=>{for(const e of fs.readdirSync(path.join(root,d),{withFileTypes:true})){if(!e.isDirectory()||e.name.startsWith('.')||e.name==='node_modules')continue;const p=d+'/'+e.name;dirs.push(p);if(depth<6)walk(p,depth+1);}};
  for(const top of ['apps/web/src','apps/worker','packages','scripts','public','apps/web/public'])if(fs.existsSync(path.join(root,top))){dirs.push(top);walk(top,0);}
  // `railway up` leaves out whatever git ignores, so an ignored folder is a page missing from the live site.
  let ignored='';try{ignored=execFileSync('git',['check-ignore',...dirs],{cwd:root,encoding:'utf8'});}catch(e:any){ignored=e.stdout||'';}
  assert.equal(ignored.trim(),'','ignored: '+ignored);
  const up=read('.railwayignore').split('\n').filter(l=>l&&!l.startsWith('#')&&!l.startsWith('!')&&!l.startsWith('.'));
  for(const line of up)if(!/\./.test(line))assert.ok(line.startsWith('/'),line+' must name the top-level folder only');
  const home=read('apps/web/src/components/Home.tsx');
  assert.match(home,/!early&&/,'the home page does not promise starting credits while there is a list');
  assert.doesNotMatch(home,/JoinList|<Join/,'the list lives on Create, not on the front page');
  // The front page is the marketing page: it says what Blew is and points to the wall, without repeating the wall or its headline.
  assert.doesNotMatch(home,/Landing|PostTile|wall-tile/);
  assert.match(home,/href="\/inspiration">See the posts</);
  const wallPage=read('apps/web/src/components/Landing.tsx');
  assert.match(wallPage,/actually&nbsp;post/);assert.doesNotMatch(home,/actually/);
  assert.doesNotMatch(wallPage,/fr-demo|mk-hero/,'the wall page stays the wall');
  // Numbers on it are counted or read live, and the model section is left out when Venice does not answer.
  assert.match(home,/\{lists&&<section className="mk-sec" id="models">/);assert.match(home,/PICTURED\.length/);assert.match(home,/BRANDS\.length/);
  // The quote in the price panel is labelled as an example, and the hero says how its picture was made.
  assert.match(home,/Example quote/);assert.match(home,/Made in Blew with Flux 2 Pro on Venice, 3\.2 credits/);
  // Its example conversation says that it is an example, uses real tool names, and every picture on the page exists.
  const landing=read('apps/web/src/components/Front.tsx');
  assert.match(landing,/An example conversation\. The posts and pictures in it are real\./);
  const tools=read('packages/agents/tools.ts');
  for(const t of ['find_references','create_post','create_image','edit_image'])assert.ok(landing.includes('Used Blew · '+t)&&tools.includes(t),t);
  for(const f of new Set([...(landing+home).matchAll(/"\/brand\/samples\/([a-z-]+\.webp)"/g)].map(m=>m[1])))assert.ok(fs.existsSync(new URL('../apps/web/public/brand/samples/'+f,import.meta.url)),f);
  assert.doesNotMatch(landing+home,/testimonial|Trusted by|active users/i,'no invented praise or user counts');
});
