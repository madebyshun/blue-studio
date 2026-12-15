import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {drawable,outlined,undrawable} from '../packages/agents/letters';
import {LAYOUTS,SAMPLES,SIZES,STYLES,measure,post,render,wordsOf} from '../packages/agents/posts';
import {REFERENCES} from '../packages/agents/references';
import {explore,compose} from '../packages/agents/director';
import {example,examples} from '../packages/agents/editorial';
import {identity} from '../packages/agents/identity';
import {pack,sample} from '../packages/agents/pack';
import {callTool} from '../packages/agents/tools';

const one=(attributes:string,words:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="120"><rect width="900" height="120" fill="#fff"/><text ${attributes}>${words}</text></svg>`;
const plain='x="20" y="80" font-family="\'Helvetica Neue\',Arial,sans-serif" font-size="50" font-weight="700" fill="#111216"';
/** Where the ink is, left and right. */
async function ink(svg:string){
  const {data,info}=await sharp(Buffer.from(svg)).grayscale().raw().toBuffer({resolveWithObject:true});let left=info.width,right=0;
  for(let i=0;i<data.length;i+=info.channels)if(data[i]<128){const x=i/info.channels%info.width;left=Math.min(left,x);right=Math.max(right,x);}
  return {left,right};
}

test('a picture is the same on a machine with no font installed',{timeout:120_000},()=>{
  // The way Linux looks for fonts, pointed at an empty folder: what a server without fonts has.
  const dir=mkdtempSync(path.join(tmpdir(),'blew-no-fonts-'));
  try{
    mkdirSync(path.join(dir,'fonts'));writeFileSync(path.join(dir,'fonts.conf'),`<?xml version="1.0"?><fontconfig><dir>${dir}/fonts</dir><cachedir>${dir}/cache</cachedir></fontconfig>`);
    const script=`import {createHash} from 'node:crypto';import sharp from 'sharp';import {renderProofs} from './packages/agents/proof.ts';import {SAMPLES,SIZES,post,render} from './packages/agents/posts.ts';
      const files=['quiet','code','window','rays'].flatMap(layout=>render(post.parse({...SAMPLES.launch,layout,points:['One thing','Đặt lịch → xong'],brand:{name:'Calm Inbox',style:'paper'}}),SIZES)).map(f=>f.svg);
      const hash=b=>createHash('sha256').update(b).digest('hex');
      console.log(JSON.stringify({proofs:(await renderProofs(files)).map(p=>p.mimeType+hash(p.data)),bare:hash(await sharp(Buffer.from(${JSON.stringify(one(plain,'Calm Inbox'))})).raw().toBuffer())}));`;
    const run=(env:Record<string,string>)=>JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',script],{env:{...process.env,...env},encoding:'utf8',stdio:['ignore','pipe','ignore']}));
    const here=run({}),bare=run({PANGOCAIRO_BACKEND:'fc',FONTCONFIG_FILE:path.join(dir,'fonts.conf'),FONTCONFIG_PATH:dir});
    assert.equal(here.proofs.length,4*SIZES.length);assert.ok(here.proofs.every((p:string)=>p.startsWith('image/jpeg')));
    assert.deepEqual(bare.proofs,here.proofs);
    if(process.platform==='darwin')assert.notEqual(bare.bare,here.bare,'the machine without fonts is not really without fonts');
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('no picture Blew makes keeps a word that needs an installed font',async()=>{
  const words={points:['Cold start 1.2s','Warm start 0.3s'],detail:'“Undo” & <more> for 30 days… ₿ → ✓',label:'What’s new'},svgs:string[]=[];
  for(const layout of [undefined,...LAYOUTS])for(const style of STYLES)svgs.push(...render(post.parse({...SAMPLES.metric,...words,figure:'$4.2M',layout,brand:{name:'Łódź & Co',style,url:'blew.xyz'}}),SIZES).map(f=>f.svg));
  svgs.push(...pack(sample).files.map(f=>f.svg),...Object.keys(examples).flatMap(id=>pack(example(id as keyof typeof examples)).files.map(f=>f.svg)));
  const shown=example('audio');for(const idea of explore(shown,'',1))svgs.push(...compose(shown,idea,'').map(f=>f.svg));
  for(const board of identity({business:'Bakery',difference:'Slow dough',use:'Paper bags',personality:'Warm'},'Bếp Mơ',false))svgs.push(board.board);
  for(const svg of svgs){const out=await outlined(svg);assert.ok(svg.includes('<text'));assert.ok(!out.svg.includes('<text'));assert.deepEqual(out.missing,[]);}
});
test('every post on the wall opens with words that can be drawn',async()=>{
  for(const r of REFERENCES)assert.deepEqual(await undrawable(JSON.stringify(r.start)),[]);
});
test('words keep the place and the width the layouts count on',async()=>{
  for(const [words,size] of [['Calm Inbox drafts replies',50],['10,000 teams',70]] as const){
    const start=await ink((await outlined(one(`x="20" y="80" font-family="Arial" font-size="${size}" font-weight="700"`,words))).svg),width=measure(words)*size;
    assert.ok(Math.abs(start.left-20)<size*.1);assert.ok(start.right-20<=width&&start.right-20>width*.9,`${words}: ${start.right-20} of ${width}`);
    const middle=await ink((await outlined(one(`x="450" y="80" text-anchor="middle" font-family="Arial" font-size="${size}" font-weight="700"`,words))).svg);
    assert.ok(Math.abs((middle.left+middle.right)/2-450)<size*.06);
  }
});
test('attributes, groups and signs around the words survive',async()=>{
  const {svg}=await outlined('<svg><g font-family="Georgia,serif" fill="red" font-size="20"><text x="1" y="2" opacity=".5" transform="rotate(9)">A &amp; B</text></g><g><text>C</text></g></svg>');
  assert.match(svg,/<g font-family="Georgia,serif" fill="red" font-size="20"><g opacity="\.5" transform="rotate\(9\)"><g transform="translate\(1 2\)">(<path [^>]+>){3}<\/g><\/g><\/g><g><g><g transform="translate\(0 0\)"><path /);
  // A photo is handed on untouched, and so is anything placed letter by letter.
  const photo=await sharp({create:{width:4,height:4,channels:3,background:'#fff'}}).png().toBuffer();
  assert.equal(await drawable(photo),photo);
  assert.match((await outlined(one(plain+' dx="3"','A'))).svg,/<text/);
});
test('pictographs are left out without a gap, and other writing is named',async()=>{
  const bare=async(words:string)=>(await outlined(one(plain,words))).svg;
  assert.equal(await bare('🚀 Ship 🎉 today 👩‍💻'),await bare('Ship today'));
  assert.deepEqual((await outlined(one(plain,'Ship 日本 🚀'))).missing,['🚀','日','本']);
  assert.deepEqual(await undrawable('Ship 日本 🚀 ©™ ậ'),['日','本']);
});
test('an assistant is told when the PNG cannot show the words, and the SVG still has them',async()=>{
  const make=async(headline:string)=>JSON.parse(((await callTool('create_post',{brand:{name:'Kite'},kind:'launch',headline,sizes:['wide']}))!.content[0] as {text:string}).text);
  const ok=await make('Ship notes that write themselves'),not=await make('新しい受信箱');
  assert.equal(ok.png_warning,undefined);assert.match(not.png_warning,/新 し い 受 信 箱/);assert.match(not.files[0].svg,/>新しい受信箱<|新し/);
  assert.match(ok.files[0].svg,/<text/,'the SVG stays editable');
});
test('a full post never prints one line over another in pair and spot',()=>{
  for(const layout of ['pair','spot'] as const){
    const full={kind:'launch',layout,headline:'Calm Inbox drafts replies in your own words',detail:'Now in beta for 200 teams, with “Undo” for 30 days.',points:['Search across every project','Keyboard shortcuts','Exports that keep your fonts'],brand:{name:'Calm Inbox',url:'calminbox.com'}};
    const at=(svg:string)=>[...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]+)</g)].filter(m=>m[4].length>1).map(m=>({y:+m[2],size:+m[3],words:m[4]})).sort((a,b)=>a.y-b.y);
    for(const file of render(post.parse(full),SIZES)){const lines=at(file.svg);lines.slice(1).forEach((l,i)=>assert.ok(l.y-lines[i].y>=l.size*.72,`${layout} ${file.size}: “${lines[i].words}” meets “${l.words}”`));}
    assert.notEqual(render(post.parse({...full,points:undefined,detail:undefined}),['wide'])[0].svg,render(post.parse({...full,layout:'quiet',points:undefined,detail:undefined}),['wide'])[0].svg);
  }
  assert.match(wordsOf(post.parse({...SAMPLES.launch,brand:{name:'Kite'}})),/^Kite\n/);
});
