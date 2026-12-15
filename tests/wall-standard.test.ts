import test from 'node:test';
import assert from 'node:assert/strict';
import {PICTURED} from '../packages/agents/references';
import {LIMITS,misses} from '../packages/agents/wall-standard';
import measured from '../packages/agents/reference-measures.json';

test('every post on the wall meets the measured half of the standard',()=>{
  const m=measured as unknown as Record<string,[number,number]>,brands=new Map<string,number>(),looks=new Map<string,number>();
  for(const r of PICTURED){
    assert.ok(m[r.id],`${r.name} ${r.id} is not measured: run npm run wall:check`);
    assert.deepEqual(misses({w:r.shot!.w,h:r.shot!.h,hues:m[r.id][0],clutter:m[r.id][1]},r.frame),[],`${r.name} ${r.id}`);
    brands.set(r.name,(brands.get(r.name)??0)+1);looks.set(r.frame!,(looks.get(r.frame!)??0)+1);
  }
  for(const [name,n] of brands)assert.ok(n<=LIMITS.perBrand,`${name} has ${n} posts`);
  for(const [look,n] of looks)assert.ok(n/PICTURED.length<=LIMITS.perLook,`${look} fills ${Math.round(n/PICTURED.length*100)}% of the wall`);
});
test('the standard turns away what it is meant to',()=>{
  const good={w:1200,h:675,hues:1,clutter:6};
  assert.deepEqual(misses(good),[]);
  assert.equal(misses({...good,w:800,h:419}).length,1);assert.equal(misses({...good,w:2400,h:700}).length,1);
  assert.equal(misses({...good,hues:3}).length,1);assert.equal(misses({...good,clutter:20}).length,1);
  assert.deepEqual(misses({...good,clutter:40},'pattern'),[]);
});
