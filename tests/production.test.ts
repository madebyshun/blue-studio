import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {readPhoto} from '../packages/agents/media';
import {scenePrompt} from '../packages/agents/venice-director';
import {research,extract} from '../packages/agents/research';
import {example} from '../packages/agents/editorial';
import {explore} from '../packages/agents/director';

test('Venice binary PNG, JSON data URL, bare string and b64_json decode identically',async()=>{
 const png=await sharp({create:{width:16,height:12,channels:3,background:'#ffaaff'}}).png().toBuffer();
 const b=png.toString('base64');
 for(const r of [new Response(new Uint8Array(png),{headers:{'content-type':'image/png'}}),Response.json(b),Response.json({images:['data:image/png;base64,'+b]}),Response.json({data:[{b64_json:b}]})]){
  assert.equal((await (await readPhoto(r)).metadata()).width,16);
 }
 await assert.rejects(readPhoto(Response.json({images:[]})));
 await assert.rejects(readPhoto(new Response('error',{headers:{'content-type':'image/png'}})));
});
test('edit prompt uses only selected scene and fits FireRed constraints',()=>{
 const b=example('drink');
 const draft={...b,fact:'private fact',composition:{...explore(b,'',1)[0],art:'s'.repeat(520)}};
 assert.ok(scenePrompt(draft).length<=1500);
 assert.ok(!scenePrompt(draft).includes('private fact'));
 assert.throws(()=>scenePrompt(draft,90));
});
test('research preserves partial results, excludes unapproved targets and blocks redirects',async()=>{
 let calls=0;
 const get:typeof fetch=async(url,opts)=>{
  calls++;assert.equal(opts?.redirect,'error');
  return String(url).includes('kimino')?new Response('<meta content="Fruit &amp; water" name = "description">',{headers:{'Content-Type':'text/html'}}):new Response('',{status:403});
 };
 for(const id of ['constructor','https://example.com'])await assert.rejects(research(id,get));
 assert.equal(calls,0);
 const data=await research('drink',get);
 assert.equal(data.rivals[0].claim,'Fruit & water');assert.deepEqual(data.unavailable,['Moshi']);
 assert.throws(()=>extract('<meta name="description" content="Just a Moment">'));
});
import sample from '../packages/agents/yuzu.json';
import {proposals} from '../packages/agents/director';
import {editorial} from '../packages/agents/editorial';
test('YUZU production demo has three unique Venice originals and nine matching placements',async()=>{
 const ideas=proposals.parse(sample.ideas);
 assert.equal(new Set(sample.photos).size,3);
 for(const [i,composition] of ideas.entries()){
  const photo=sample.photos[i];
  const meta=await sharp(Buffer.from(photo,'base64')).metadata();
  assert.deepEqual([meta.width,meta.height],[1440,960]);
  const files=editorial({...example('drink'),composition},'drink',photo);
  assert.equal(files.length,3);
  assert.ok(files.every(f=>f.svg.includes(photo)));
 }
});
