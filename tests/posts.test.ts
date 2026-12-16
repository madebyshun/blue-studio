import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import sharp from 'sharp';
import {dispatch} from '../packages/agents/mcp';
import {FRAMES,FRAME_FACE,FRAME_NAMES,FRAME_SAY} from '../packages/agents/frames';
import {BRANDS,PICTURED,REFERENCES,alike,findReferences,mixed,sizeOf,starter,validReference,validShot} from '../packages/agents/references';
import {bar,carry} from '../packages/agents/layouts';
import {ARTS,KINDS,LAYOUTS,LISTED,SET,SIZES,STYLES,contrast,measure,post,render,type Post} from '../packages/agents/posts';
import {MARKS,lettersFor,loadFace} from '../packages/agents/marks';

const base:Post={brand:{name:'R&D <Lab>',color:'#0d47ff',style:'signal'},kind:'launch',headline:'Ship it'};
async function rpc(method:string,params:object={}){
  return (await (await dispatch(new Request('http://localhost/',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}))).json()).result;
}
const call=async(name:string,args:object)=>{const r=await rpc('tools/call',{name,arguments:args});return {...r,data:r.isError?undefined:JSON.parse(r.content[0].text)};};

test('without an account, only the eight free tools are offered',async()=>{
  const {tools}=await rpc('tools/list');
  assert.deepEqual(tools.map((t:any)=>t.name),['find_models','get_guide','find_references','draft_post','create_post','revise_post','draft_brand','create_brand_kit','save_brand']);
  // Three tools reach outside: the catalog search reads Venice’s public model list, and the two drafters ask a Venice text model.
  for(const t of tools){assert.equal(t.inputSchema.type,'object');assert.equal(t.annotations.openWorldHint,['find_models','draft_post','draft_brand'].includes(t.name));}
});
test('every kind, style and art rasterizes at its stated size',async()=>{
  for(const kind of KINDS)for(const style of STYLES)for(const art of ARTS){
    const files=render(post.parse({...base,kind,art,figure:'$4M',brand:{...base.brand,style}}));
    assert.deepEqual(files.map(f=>f.size),[...SET]);
    assert.ok(files.every(f=>f.svg.includes('R&amp;D &lt;Lab&gt;')&&!f.svg.includes('NaN')));
    if(art==='rise'){const m=await sharp(Buffer.from(files[0].svg)).metadata();assert.deepEqual([m.width,m.height],[1200,630]);}
  }
});
test('text stays inside the frame and cannot inject markup',()=>{
  const word=fc.string({minLength:1,maxLength:70,unit:fc.constantFrom(...'WMiaé ệđ<>&"0$.—'.split(''))});
  fc.assert(fc.property(word,word,fc.array(word,{maxLength:4}),fc.constantFrom(...KINDS),fc.constantFrom(...STYLES),fc.constantFrom(undefined,...LAYOUTS),fc.constantFrom(undefined,'#000000','#fefefe','#8b4dff','#f2f1ed','#777777'),fc.constantFrom(undefined,'left' as const,'center' as const),(headline,detail,points,kind,style,layout,ground,align)=>{
    const p=post.safeParse({brand:{name:'W'.repeat(28),color:'#777777',style,url:'example.com'},kind,layout,ground,align,headline,detail,figure:'WWWWWWWWWW',...(points.length?{points}:{})});
    if(!p.success)return;
    for(const {svg,width,height} of render(p.data,SIZES)){
      const clean=svg.replace(/<text [^>]*>([^<>]*)<\/text>/g,(all,body)=>{
        const at=(k:string)=>Number(all.match(new RegExp(` ${k}="([-\\d.]+)"`))![1]);
        const value=body.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
        const long=measure(value)*at('font-size'),start=at('x')-(all.includes('text-anchor="middle"')?long/2:all.includes('text-anchor="end"')?long:0);
        assert.ok(start>=-1&&start+long<=width+1,`overflow in ${layout}: ${value}`);
        assert.ok(at('y')>0&&at('y')<height);
        return '';
      });
      assert.doesNotMatch(clean,/<(?!\/?(svg|rect|circle|ellipse|path|g|defs|clipPath|filter|feGaussianBlur|linearGradient|radialGradient|stop|pattern)[ >])/);
    }
  }),{numRuns:1500,seed:84532});
});
test('create, revise and remove keep untouched fields',async()=>{
  const made=await call('create_post',{...base,detail:'One line.'});
  assert.equal(made.content.length,4);
  assert.ok(made.content.slice(1).every((c:any)=>c.mimeType==='image/jpeg'));
  const next=await call('revise_post',{post:made.data.post,changes:{headline:'Shipped',detail:null,brand:{style:'paper'}},sizes:['square']});
  assert.deepEqual(next.data.post,{...base,headline:'Shipped',brand:{...base.brand,style:'paper'}});
  assert.deepEqual(next.data.files.map((f:any)=>f.size),['square']);
});
test('a missing figure comes back as a readable error, never a guess',async()=>{
  for(const kind of ['funding','metric']){
    const r=await call('create_post',{...base,kind});
    assert.ok(r.isError);assert.match(r.content[0].text,/figure/);
  }
  assert.ok((await call('create_post',{...base,brand:{name:'A',color:'blue'}})).isError);
});
test('references are real post links, searchable in two languages, and each one starts a valid post',async()=>{
  assert.equal(new Set(REFERENCES.map(r=>r.id)).size,REFERENCES.length);
  for(const r of REFERENCES){
    assert.ok(validReference(r),r.id);
    // The post id encodes its date, so a typo in either one shows up here.
    const posted=Number((BigInt(r.id)>>22n)+1288834974657n);
    assert.ok(Math.abs(posted-Date.parse(r.date))<2*86400000,`${r.handle} ${r.date}`);
    assert.ok(post.safeParse(starter(r)).success,r.id);
  }
  assert.equal(findReferences({query:'tuyển dụng'})[0].topic,'hiring');
  assert.equal(findReferences({query:'linear'})[0].handle,'linear');
  assert.ok(findReferences({topic:'funding',query:'huge number'}).every(r=>r.topic==='funding'));
  const one=await call('find_references',{post:'https://tryblue.studio/post/'+REFERENCES[3].id});
  assert.deepEqual(one.data.posts.map((p:any)=>p.id),[REFERENCES[3].id]);
  assert.ok((await call('find_references',{post:'https://x.com/a/status/123456789012'})).isError);
  const none=await call('find_references',{query:'zzzz'});
  assert.equal(none.data.matches,0);assert.ok(none.data.note&&none.data.posts.length);
  assert.match(none.data.posts[0].link,/^https:\/\/x\.com\/\w+\/status\/\d+$/);
});
test('gallery pictures may only come from X’s own media hosts',()=>{
  const ok={src:'https://pbs.twimg.com/media/a.jpg',w:1200,h:675,avatar:'https://pbs.twimg.com/b.jpg'};
  assert.ok(validShot(ok));
  for(const bad of [{src:'https://pbs.twimg.com.evil.example/a.jpg'},{src:'/home/photo.webp'},{avatar:'https://example.com/a.jpg'},{w:0}])assert.ok(!validShot({...ok,...bad}),JSON.stringify(bad));
});
test('the brand list covers every pictured post once, most posts first',()=>{
  assert.equal(new Set(BRANDS.map(b=>b.name)).size,BRANDS.length);
  assert.equal(BRANDS.reduce((n,b)=>n+b.posts.length,0),PICTURED.length);
  for(const [i,b] of BRANDS.entries()){
    assert.ok(b.posts.length>0&&b.colors.length>0&&b.posts.every(r=>r.name===b.name&&b.colors.includes(r.start.color)),b.name);
    assert.ok(b.colors.every(c=>/^#[0-9a-f]{6}$/.test(c)),b.name);
    if(i)assert.ok(BRANDS[i-1].posts.length>=b.posts.length,b.name);
  }
});
test('layers are named and a picture replaces the art',()=>{
  const [f]=render(post.parse({...base,detail:'One line.'}),['square'],'data:image/png;base64,AAAA');
  for(const id of ['brand','headline','detail','label','art'])assert.ok(f.svg.includes(`<g id="square-${id}"`),id);
  assert.ok(f.svg.includes('<image href="data:image/png;base64,AAAA"'));
  assert.throws(()=>render(post.parse(base),['square'],'https://example.com/x.png'));
});
test('a brand with a logo draws it at the head of every layout, inside the frame',async()=>{
  const letters=await loadFace('wide');
  for(const layout of [undefined,...LAYOUTS])for(const mark of MARKS){
    const p=post.parse({...base,layout,brand:{name:'W'.repeat(28),color:'#16794c',style:'night',mark,face:'wide'}});
    for(const {svg,size,width} of render(p,SIZES,undefined,letters)){
      const head=svg.match(new RegExp(`<g id="${size}-brand">(.*?)</g><g id="${size}-`))?.[1]??'';
      assert.ok(head.includes('<path')&&!head.includes('<text'),`${layout} ${mark} ${size}`);
      assert.ok(!svg.includes('NaN'));
      // The name is the last path of the head. Its right edge stays inside the frame.
      const xs=[...head.slice(head.lastIndexOf('<path')).matchAll(/(-?[\d.]+) -?[\d.]+/g)].map(m=>Number(m[1]));
      assert.ok(Math.min(...xs)>=0&&Math.max(...xs)<=width,`${layout} ${mark} ${size} ${Math.max(...xs)}`);
    }
  }
  assert.throws(()=>render(post.parse({...base,brand:{...base.brand,mark:'petals'}})),/letters/);
  await assert.rejects(lettersFor({name:'Сова',mark:'crop'}),/cannot draw/);
  assert.equal(await lettersFor({name:'Сова'}),undefined);
});
test('assistants can put a logo on a post, change it and take it off',async()=>{
  const kit=await call('create_brand_kit',{name:'Kite',color:'#16794c',mark:'petals',face:'round'});
  assert.deepEqual(kit.data.post_brand,{name:'Kite',color:'#16794c',mark:'petals',face:'round'});
  const made=await call('create_post',{...base,brand:kit.data.post_brand,sizes:['wide']});
  assert.equal(made.data.post.brand.mark,'petals');
  assert.ok(made.data.files[0].svg.includes('<g id="wide-brand"><g transform'));
  const off=await call('revise_post',{post:made.data.post,changes:{brand:{mark:null,face:null}},sizes:['wide']});
  assert.equal(off.data.post.brand.mark,undefined);
  assert.ok(off.data.files[0].svg.includes('<g id="wide-brand"><text'));
  const bad=await call('create_post',{...base,brand:{name:'Сова',mark:'crop'}});
  assert.ok(bad.isError);assert.match(bad.content[0].text,/cannot draw/);
});
test('sample words from a reference never reach a finished post',async()=>{
  for(const bad of [{figure:'$0M',kind:'funding'},{detail:'Replace with your round and lead investor.'},{brand:{...base.brand,name:'Your brand'}},{headline:'Kite × Partner'}]){
    const r=await call('create_post',{...base,...bad});
    assert.ok(r.isError,JSON.stringify(bad));assert.match(r.content[0].text,/placeholder/);
  }
  assert.ok(!(await call('create_post',{...base,headline:'Kite × Figma',sizes:['wide']})).isError);
});
test('a saved brand round-trips into a post',async()=>{
  const {data}=await call('save_brand',{name:'Oddly',color:'#ff5a36',style:'paper'});
  assert.deepEqual((await call('create_post',{...base,brand:data.brand})).data.post.brand,data.brand);
});

test('a batch of requests is refused in plain words, and broken JSON is still called broken',async()=>{
  const send=async(body:string)=>(await (await dispatch(new Request('http://localhost/',{method:'POST',body}))).json()).error;
  assert.deepEqual(await send(JSON.stringify([{jsonrpc:'2.0',id:1,method:'ping'},{jsonrpc:'2.0',id:2,method:'tools/list'}])),{code:-32600,message:'Send one request at a time. Batches are not supported.'});
  assert.equal((await send('{not json')).code,-32700);
});

test('every topic and every brand has a page address of its own',async()=>{
  const {BRANDS,PICTURED,TOPICS,brandSlug,brandPath}=await import('../packages/agents/references');
  const {TOPIC_KIND,TOPIC_NAMES,topicPath}=await import('../packages/agents/topics');
  const slugs=BRANDS.map(b=>brandSlug(b.name));
  for(const s of slugs)assert.match(s,/^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(new Set(slugs).size,BRANDS.length,'two brands share a page address');
  assert.equal(brandPath('Mistral AI'),'/brand/mistral-ai');
  for(const t of TOPICS){
    assert.equal(topicPath(t),'/inspiration/'+t);assert.ok(TOPIC_NAMES[t]&&TOPIC_KIND[t]);
    assert.ok(PICTURED.some(r=>r.topic===t),`no post for the ${t} page`);
  }
  const fs=await import('node:fs');
  for(const f of ['apps/web/src/app/inspiration/[topic]/page.tsx','apps/web/src/app/brand/[slug]/page.tsx'])assert.match(fs.readFileSync(f,'utf8'),/not an endorsement of Blew/,f);
});

test('every pictured post has one look, and the wall can be browsed by it',()=>{
  for(const r of PICTURED)assert.ok(r.frame&&FRAMES.includes(r.frame),r.id+' has no look');
  for(const f of FRAMES){
    assert.ok(FRAME_NAMES[f]&&FRAME_SAY[f]);
    const list=findReferences({frame:f}).filter(r=>r.shot);
    assert.ok(list.length>=10,f+' has too few posts to browse');assert.ok(list.every(r=>r.frame===f));
    assert.equal(PICTURED.find(r=>r.id===FRAME_FACE[f])?.frame,f,f+' is shown by a post of another look');
  }
  assert.ok(findReferences({query:'infographic'}).some(r=>r.frame==='chart'));
});

test('the open wall mixes looks and brands and loses nothing',()=>{
  const all=mixed(PICTURED);
  assert.deepEqual([...all].map(r=>r.id).sort(),PICTURED.map(r=>r.id).sort());assert.equal(all[0].id,PICTURED[0].id,'the newest post still opens the wall');
  const first=all.slice(0,60);
  first.forEach((r,i)=>{if(i)assert.notEqual(r.frame,first[i-1].frame);assert.ok(!first.slice(Math.max(0,i-8),i).some(x=>x.name===r.name),r.name+' twice within eight');});
  assert.deepEqual(mixed([]),[]);assert.equal(mixed(PICTURED.slice(0,1)).length,1);assert.equal(mixed(PICTURED.filter(r=>r.name==='Figma')).length,PICTURED.filter(r=>r.name==='Figma').length,'one brand alone still shows in full');
  for(const r of PICTURED){const l=alike(r);assert.ok(l.length>=4&&l.every(x=>x.frame===r.frame&&x.name!==r.name),r.id);assert.equal(new Set(l.map(x=>x.name)).size,l.length);}
});

test('a bar is only drawn from a number the user wrote at the end of a point',()=>{
  assert.deepEqual(bar('Ours 42'),{name:'Ours',value:42,said:'42'});
  assert.deepEqual(bar('Cold start: 1.2s'),{name:'Cold start',value:1.2,said:'1.2s'});
  assert.deepEqual(bar('Revenue $1,500'),{name:'Revenue',value:1500,said:'$1,500'});
  assert.equal(bar('Users 3.5K')!.value,3500);assert.equal(bar('Share 40 %')!.value,40);
  for(const no of ['Founding engineer','42','Version v2'])assert.equal(bar(no),undefined,no);
  const wide=(points?:string[],layout:Post['layout']='bars')=>render(post.parse({...base,layout,points}),['wide'])[0].svg;
  // Twice the number is twice the length, from zero.
  const long=[...wide(['Ours 40','Theirs 20']).matchAll(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="[\d.]+" rx=/g)].map(m=>Number(m[1]));
  assert.equal(long.length,2);assert.ok(Math.abs(long[0]/long[1]-2)<.01);
  // With nothing to measure, the same words are drawn another way and no bar is made up.
  for(const points of [undefined,['Ours 40'],['Ours 40','Faster'],['Ours 0','Theirs 0']])assert.equal(wide(points),wide(points,'ledger'));
  for(const layout of LISTED)assert.ok(wide(undefined,layout).includes('Ship it'),layout);
});
test('what Make it yours opens on has the shape and the layout of the post beside it',()=>{
  assert.deepEqual([[1600,900],[1080,1080],[1200,1000],[1080,1350],[900,1600]].map(([w,h])=>sizeOf({w,h})),['landscape','square','square','portrait','story']);
  assert.equal(sizeOf(),'wide');
  for(const r of PICTURED){
    const p=starter(r),size=sizeOf(r.shot),[f]=render(p,[size]);
    assert.ok(!f.svg.includes('NaN')&&!f.svg.includes('undefined'),r.id);
    // The layout asked for is the one drawn: every layout names its clip after itself.
    assert.ok(f.svg.includes(`id="c${p.layout}${size}"`),`${r.id} asks for ${p.layout} and gets another layout`);
  }
});
test('a background of its own is the one drawn, and every word on it can be read',()=>{
  for(const r of PICTURED){
    const p=starter(r),[f]=render(p,[sizeOf(r.shot)]);
    assert.equal(p.ground,r.start.ground,r.id);assert.ok(f.svg.includes(`fill="${r.start.ground}"`),`${r.id} is not on ${r.start.ground}`);
    assert.equal(p.align,r.start.align,r.id);
  }
  // The brand and the detail stand right on the background in these layouts, whatever color it has.
  for(const ground of ['#000000','#ffffff','#8b4dff','#ff8c19','#cce101','#5f6b7d','#2a5253','#f4a3d8'])for(const layout of ['quiet','mark','tiles','flow','ledger','giant','prompt'] as const){
    const [f]=render(post.parse({...base,detail:'One line.',layout,points:['One','Two'],ground}),['landscape']);
    for(const id of ['brand','detail']){
      const ink=new RegExp(`<g id="landscape-${id}">.*?fill="(#[0-9a-f]{6})"`).exec(f.svg)?.[1];if(!ink)continue;
      assert.ok(contrast(ink,ground)>=3,`${layout} ${id}: ${ink} on ${ground}`);
    }
  }
});
test('another brand color keeps the depth of the background and takes its hue',()=>{
  // Gray, black and white backgrounds belong to no brand, so they stay.
  for(const gray of ['#000000','#0f0f0f','#f4f3f1','#ffffff'])assert.equal(carry(gray,'#3ecf8e','#ff5a1f'),gray);
  assert.equal(carry('#0d3b2a','#3ecf8e','#3ecf8e'),'#0d3b2a');
  // A full field of the brand color becomes the new color itself, never a louder version of it.
  for(const field of ['#0052ff','#0052fe','#0a46e0'])assert.equal(carry(field,'#0052ff','#16794c'),'#16794c');
  assert.ok(contrast(carry('#ee5f10','#ffb02e','#16794c'),'#16794c')>1.1);
  const red=carry('#0b1a44','#1a56ff','#ff2020'),[r,g,b]=[1,3,5].map(i=>parseInt(red.slice(i,i+2),16));assert.ok(r>g&&r>b&&r<90,red);
  assert.equal(starter({topic:'launch',start:{kind:'launch',style:'signal',layout:'quiet',color:'#0052ff',ground:'#0052ff'}},'Kite','#16794c').ground,'#16794c');
});
test('two names are joined by the sign their post uses',()=>{
  for(const [join,said] of [['×','Kite × Partner'],['+','Kite + Partner'],[undefined,'Kite | Partner']] as const){
    const p=starter({topic:'partnership',start:{kind:'launch',style:'signal',layout:'lockup',color:'#2a62f0',ground:'#eef2ff',...(join?{join}:{})}},'Kite');
    assert.equal(p.headline,said);const [f]=render(p,['landscape']);
    // Both names are words of their own, the sign is drawn, and a flat background has no light in it.
    assert.ok(f.svg.includes('>Kite</text>')&&f.svg.includes('>Partner</text>')&&!f.svg.includes('<ellipse'));
  }
  // Two tiles carry a cross unless their post has a plus.
  const tiles=(join?:'+')=>{const p=starter({topic:'partnership',start:{kind:'launch',style:'night',layout:'pair',color:'#2a62f0',ground:'#060408',...(join?{join}:{})}},'Kite');return [p.headline,render(p,['landscape'])[0].svg] as const;},[cross,a]=tiles(),[plus,b]=tiles('+');
  assert.deepEqual([cross,plus],['Kite × Partner','Kite + Partner']);assert.notEqual(a.replaceAll('×','+'),b);
});
test('two halves give each name its own color, side by side or one above the other',()=>{
  const start={kind:'launch',style:'signal',layout:'halves',color:'#2b6b42',ground:'#f4f2ea'} as const,p=starter({topic:'partnership',start},'Kite');
  assert.equal(p.headline,'Kite | Partner');
  for(const f of render(p,[...SIZES])){assert.ok(f.svg.includes('fill="#2b6b42"')&&f.svg.includes('fill="#f4f2ea"')&&f.svg.includes('>Kite</text>')&&f.svg.includes('>Partner</text>'));assert.equal(/M0 [1-9]\d*(\.\d+)?H1080V/.test(f.svg),['portrait','story'].includes(f.size));}
  // The visitor's color goes on their own half, the pale half stays, and two equal colors never hide the split.
  const own=render(starter({topic:'partnership',start},'Kite','#2a62f0'),['landscape'])[0].svg;assert.ok(own.includes('fill="#2a62f0"')&&own.includes('fill="#f4f2ea"'));
  const same=render({...p,ground:'#2b6b42'},['landscape'])[0].svg,[left,right]=[/<rect[^>]*fill="(#\w{6})"/.exec(same)![1],/<path d="M\d+ 0H[^>]*fill="(#\w{6})"/.exec(same)![1]];assert.notEqual(left,right);
});
test('the sample words of every layout are refused in a finished post',async()=>{
  for(const l of LAYOUTS){
    const r=PICTURED.find(x=>x.start.layout===l);if(!r)continue;
    const p=starter(r,'Kite');
    for(const words of [p.points,p.layout==='prompt'||p.layout==='code'?[p.headline]:undefined])if(words&&['prompt','window','code','tiles','flow','bars'].includes(l)){
      const made=await call('create_post',{...base,points:words.slice(0,4)});
      assert.ok(made.isError,`${l}: ${words}`);assert.match(made.content[0].text,/placeholder/);
    }
  }
});
