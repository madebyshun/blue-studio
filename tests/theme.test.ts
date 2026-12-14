import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css=fs.readFileSync('apps/web/src/components/agent.css','utf8');
const names=(block:string)=>[...block.matchAll(/(--w-[\w-]+):/g)].map(m=>m[1]).sort();
const dark=css.match(/^:root\{(--w-[^}]+)\}/m)![1],light=css.match(/^html\[data-theme=light\]\{(--w-[^}]+)\}/m)![1],system=css.match(/html:not\(\[data-theme\]\)\{(--w-[^}]+)\}/)![1];

test('light and dark define the same theme variables, and every one used is defined',()=>{
  assert.deepEqual(names(light),names(dark));
  assert.equal(system,light,'the no-script fallback is the same light palette');
  const used=new Set([...css.matchAll(/var\((--w-[\w-]+)\)/g)].map(m=>m[1]));
  for(const v of used)assert.ok(names(dark).includes(v),`${v} is used but not defined`);
  assert.ok(used.size>=20);
});

test('light mode text stays readable on its page and card colors',()=>{
  const value=(block:string,name:string)=>{const v=block.match(new RegExp(name+':(#[0-9a-f]{3,6})(;|$)'))![1];return v.length===4?'#'+[...v.slice(1)].map(c=>c+c).join(''):v;};
  const lum=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
  const ratio=(a:string,b:string)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
  for(const palette of [light,dark])for(const text of ['--w-ink','--w-ink-2','--w-soft','--w-muted','--w-dim','--w-faint','--w-accent'])for(const bg of ['--w-bg','--w-card','--w-chip','--w-field'])
    assert.ok(ratio(value(palette,text),value(palette,bg))>=4.5,`${text} on ${bg}: ${ratio(value(palette,text),value(palette,bg)).toFixed(2)}`);
  for(const palette of [light,dark])assert.ok(ratio(value(palette,'--w-on-strong'),value(palette,'--w-strong'))>=7);
});

test('the theme is set before the first paint, from the saved choice or the system',()=>{
  const layout=fs.readFileSync('apps/web/src/app/layout.tsx','utf8');
  assert.match(layout,/localStorage\.getItem\('blew-theme'\)/);assert.match(layout,/prefers-color-scheme: light/);assert.match(layout,/suppressHydrationWarning/);
  const toggle=fs.readFileSync('apps/web/src/components/ThemeToggle.tsx','utf8');
  assert.match(toggle,/localStorage\.setItem\('blew-theme'/);assert.match(toggle,/aria-label/);
});

test('the paper pages have a dark palette that covers every variable they use',()=>{
  const paperLight=css.match(/^:root\{(--sky-link:[^}]+)\}/m)![1],paperDark=css.match(/^html\[data-theme=dark\] \.ag:not\(\.wall-page\)\{([^}]+)\}/m)![1];
  const p=(block:string)=>[...block.matchAll(/(--p-[\w-]+|--sky-link):/g)].map(m=>m[1]).sort();
  assert.deepEqual(p(paperDark),p(paperLight));
  for(const v of new Set([...css.matchAll(/var\((--p-[\w-]+)\)/g)].map(m=>m[1])))assert.ok(p(paperLight).includes(v),`${v} is used but not defined`);
  for(const v of ['--sky-paper','--sky-ink','--sky-ink-2','--sky-line','--sky-muted'])assert.match(paperDark,new RegExp(v+':#'),v);
  // Panels with a fixed cobalt background go back to the light values inside a dark page.
  assert.match(css,/html\[data-theme=dark\] \.ag:not\(\.wall-page\) :is\([^)]*\.mc-connect[^)]*\.gal-hero[^)]*\)\{[^}]*--sky-ink:#0e1a3a/);
});

test('tap targets in the shared styles are at least 44 px',()=>{
  const smaller=[...css.matchAll(/([^{}]+)\{[^{}]*min-height:(\d+)px/g)].filter(m=>Number(m[2])<44&&/button|\ba\b|summary|select|input/.test(m[1])&&!/\.wall-tile|maker>input|gal-fields/.test(m[1])).map(m=>m[1].trim()+' '+m[2]);
  assert.deepEqual(smaller,[]);
  assert.match(css,/\.ag-foot a\{[^}]*min-height:44px/);assert.match(css,/\.theme-toggle\{[^}]*width:44px;height:44px/);
  assert.doesNotMatch(css,/font-size:13px/);
});

test('Create drops a late price, asks again before deleting, and keeps filters in the address',()=>{
  const create=fs.readFileSync('apps/web/src/app/create/Create.tsx','utf8'),account=fs.readFileSync('apps/web/src/app/account/Account.tsx','utf8'),wall=fs.readFileSync('apps/web/src/components/Landing.tsx','utf8'),nav=fs.readFileSync('apps/web/src/components/AgentNav.tsx','utf8');
  assert.match(create,/const mine=\+\+asked\.current;/);assert.match(create,/if\(mine===asked\.current\)setQuote\(q\)/);assert.match(create,/const reset=\(\)=>\{asked\.current\+\+;/);
  assert.match(create,/sessionStorage\.setItem\(RUNNING/);assert.match(create,/cancel_creation/);assert.match(create,/metaKey\|\|e\.ctrlKey/);
  assert.match(create,/sign-in\?next='\+encodeURIComponent\('\/create\?mode='/);
  assert.match(account,/setDoomed\(f\.id\)/);assert.match(account,/Delete for good/);assert.doesNotMatch(account,/onClick=\{\(\)=>act\('delete-file',\{id:f\.id\}\)\}/);
  assert.match(wall,/window\.history\.replaceState/);assert.match(wall,/at\.get\('topic'\)/);
  assert.match(nav,/Skip to content/);
  for(const f of ['apps/web/src/app/error.tsx','apps/web/src/app/models/loading.tsx','apps/web/src/app/create/loading.tsx'])assert.ok(fs.existsSync(f),f);
});

test('the older pages redirect to their successors, and nothing public names them or an unchosen address',()=>{
  const config=fs.readFileSync('apps/web/next.config.ts','utf8');
  for(const [from,to] of [['/agents','/mcp'],['/tools','/kit'],['/guide','/docs']])assert.ok(config.includes(`['${from}','${to}']`),from);
  assert.match(config,/permanent:false/);
  for(const f of ['apps/web/src/app/api/v1/status/route.ts','apps/web/src/app/api/v1/taste/route.ts','packages/agents/mcp.ts','packages/domain/brand.ts','apps/web/public/llms.txt','apps/web/src/components/Studio.tsx']){
    const text=fs.readFileSync(f,'utf8');
    assert.doesNotMatch(text,/tryblue\.studio/,f);assert.doesNotMatch(text,/['"]\/(tools|guide)['"]/,f);
  }
  // The pages themselves are kept, so removing a redirect brings one back.
  for(const p of ['agents','tools','guide','studio'])assert.ok(fs.existsSync(`apps/web/src/app/${p}/page.tsx`),p);
});
