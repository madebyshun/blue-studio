import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import sharp from 'sharp';
import {dispatch} from '../packages/agents/mcp';
import {BACKS,COVERS,FACES,LOCKUPS,MARKS,avatar,board,brandBoard,brandFiles,colorCheck,cover,defaultsCheck,identity,kit,loadFace,logo,missing} from '../packages/agents/profile';

const call=async(args:object)=>{
  const r=(await (await dispatch(new Request('http://localhost/',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'create_brand_kit',arguments:args}})}))).json()).result;
  return {...r,data:r.isError?undefined:JSON.parse(r.content[0].text)};
};
const sound=(svg:string)=>{
  assert.ok(!/NaN|undefined|Infinity/.test(svg));
  // Letters are outlines. Nothing the user typed is ever written into the file.
  assert.doesNotMatch(svg,/<(?!\/?(svg|rect|circle|ellipse|path|g|defs|clipPath|mask|use|filter|feGaussianBlur|linearGradient|radialGradient|stop)[ >])/);
};
test('every symbol, letter style and cover draws at its stated size',async()=>{
  for(const face of FACES){
    const f=await loadFace(face);
    for(const mark of MARKS){
      const i=identity.parse({name:'Baker & Son',color:'#f5b800',mark,face,lockup:LOCKUPS[MARKS.indexOf(mark)%4],back:BACKS[MARKS.indexOf(mark)%5]});
      for(const file of [logo(i,f),board(i,f,'night'),avatar(i,f)])sound(file.svg);
    }
    for(const c of COVERS)sound(cover(identity.parse({name:'Relay',cover:c,face,line:'The calm way to run payroll'}),f).svg);
  }
  const i=identity.parse({name:'Relay',mark:'echo',cover:'weave'}),f=await loadFace(i.face);
  for(const [file,size] of [[avatar(i,f),[800,800]],[cover(i,f),[1500,500]],[board(i,f),[1200,900]],[brandBoard(i,f),[1600,1000]]] as const){
    const m=await sharp(Buffer.from(file.svg)).metadata();assert.deepEqual([m.width,m.height],size);
  }
  assert.deepEqual(kit(i,f).map(x=>x.name),['relay-brand-board.svg','relay-logo-color.svg','relay-logo-reversed.svg','relay-logo-black.svg','relay-logo-white.svg','relay-profile-picture.svg','relay-x-cover.svg']);
});
test('any name and line produce clean files, and the same name always gives the same symbol',async()=>{
  const faces=await Promise.all(FACES.map(loadFace));
  const word=fc.string({minLength:1,maxLength:24,unit:fc.constantFrom(...'WMiaé g<>&"0$.—Ø'.split(''))});
  fc.assert(fc.property(word,fc.option(word,{nil:undefined}),fc.constantFrom(...MARKS),fc.nat(5),fc.constantFrom(...COVERS),fc.constantFrom(...LOCKUPS),fc.constantFrom(...BACKS),(name,line,mark,face,cv,lockup,back)=>{
    const p=identity.safeParse({name,line,mark,face:FACES[face],cover:cv,lockup,back,color:'#777777'});
    if(!p.success)return;
    const files=kit(p.data,faces[face]);
    files.forEach(f=>sound(f.svg));
    assert.deepEqual(kit(p.data,faces[face]),files);
  }),{numRuns:300,seed:8453});
});
test('the tool returns seven files and the board, and says which letters it cannot draw',async()=>{
  const made=await call({name:'Oddly',color:'#ff5a36',mark:'petals',face:'round',cover:'arcs',line:'Builds in half the steps'});
  assert.equal(made.data.files.length,7);
  assert.equal(made.content.length,2);
  assert.deepEqual(made.data.checks.defaults,[]);
  assert.equal(made.data.identity.lockup,'row');
  const bad=await call({name:'Сова'});
  assert.ok(bad.isError);assert.match(bad.content[0].text,/cannot draw/);
  assert.deepEqual(missing(await loadFace('serif'),'Zoë Ørsted'),[]);
  assert.ok((await call({name:'A',color:'blue'})).isError);
});
test('checks name the default brands and colors that sit too close to a competitor',async()=>{
  const plain=defaultsCheck(identity.parse({name:'Tidewater'}));
  assert.equal(plain.length,2);assert.match(plain[0],/single letter/);assert.match(plain[1],/line/);
  assert.match(defaultsCheck(identity.parse({name:'Orbit',mark:'rings',face:'round',color:'#7a3bff',line:'Rotas in five minutes'}))[0],/startup/);
  assert.deepEqual(defaultsCheck(identity.parse({name:'Tidewater',mark:'sunset',color:'#1f7a6d',line:'Bread comes in twice a day'})),[]);
  const close=colorCheck('#1f6bff',['#0d47ff','#e0245e']);
  assert.equal(close.clear,false);assert.equal(close.nearest,'#0d47ff');assert.match(close.suggestion!,/^#[0-9a-f]{6}$/);
  // The suggestion itself must pass the same check.
  assert.equal(colorCheck(close.suggestion!,['#0d47ff','#e0245e']).clear,true);
  assert.equal(colorCheck('#16794c',['#0d47ff','#e0245e']).clear,true);
  assert.equal(colorCheck('#16794c',['#111111','#ffffff']).clear,true);
  const r=await call({name:'Kite',color:'#1f6bff',mark:'petals',line:'Kites that fold into a pocket',competitor_colors:['#0d47ff']});
  assert.equal(r.data.checks.color.clear,false);assert.equal(r.data.identity.competitor_colors,undefined);
});
test('a brand comes with rules a coding agent can build with',async()=>{
  for(const color of ['#f5b800','#0d47ff','#111216','#ffffff','#7fae9b']){
    const i=identity.parse({name:'Tidewater Bakery',color,face:'serif',mark:'sunset',line:'Bread comes in twice a day'}),[md,json,css]=brandFiles(i);
    assert.deepEqual([md.name,json.name,css.name],['tidewater-bakery-DESIGN.md','tidewater-bakery-tokens.json','tidewater-bakery-styles.css']);
    const t=JSON.parse(json.text);
    assert.equal(t.color.brand.value,color);assert.equal(t.type.display.family,'Fraunces');
    // Brand-colored text must be readable on the page background, whatever color was picked.
    const lum=(h:string)=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,k)=>a+v*[.2126,.7152,.0722][k],0);
    const ratio=(a:string,b:string)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};
    assert.ok(ratio(t.color['brand-text'].value,t.color.paper.value)>=4.5,color);
    assert.ok(ratio(t.color['on-brand'].value,color)>=3,color);
    assert.ok(md.text.includes('> Bread comes in twice a day')&&css.text.includes(`--brand:${color};`)&&css.text.includes("'Fraunces'"));
    assert.ok(!/undefined|NaN/.test(md.text+json.text+css.text));
  }
  const r=await call({name:'Kite',mark:'petals',line:'Kites that fold into a pocket'});
  assert.deepEqual(r.data.design_files.map((f:any)=>f.name),['kite-DESIGN.md','kite-tokens.json','kite-styles.css']);
});
