import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LESSONS,WIRES,postsOf} from '../packages/agents/patterns';
import {PICTURED,type Topic} from '../packages/agents/references';

const NUMBERS=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
test('every lesson is counted from posts that are on the wall',()=>{
  for(const [topic,l] of Object.entries(LESSONS)){
    const on=PICTURED.filter(r=>r.topic===topic as Topic),ids=l.patterns.flatMap(p=>p.ids);
    assert.equal(new Set(ids).size,ids.length,topic+': a post is counted once');
    for(const p of l.patterns){
      assert.equal(postsOf(p).length,p.ids.length,`${topic}: ${p.name} names a post that has left the wall`);
      assert.ok(postsOf(p).every(r=>r.topic===topic),`${topic}: ${p.name} names a post from another topic`);
      assert.ok(WIRES.includes(p.wire));
    }
    // When posts are added, the claim is out of date: look at the new pictures, then count again.
    if(l.whole)assert.equal(ids.length,on.length,topic+': a new post is not counted yet');
    const said=[...l.fact.matchAll(/(?:of(?: the)? )(\d+)/g)].map(m=>Number(m[1]));
    for(const n of said)assert.equal(n,on.length,`${topic}: “${l.fact}” but the wall has ${on.length}`);
    for(const m of l.hook.matchAll(/\d+/g))assert.equal(Number(m[0]),on.length,`${topic}: “${l.hook}”`);
    for(const w of l.hook.toLowerCase().split(/\W+/))if(NUMBERS.indexOf(w)>1)assert.equal(NUMBERS.indexOf(w),on.length,`${topic}: “${l.hook}”`);
  }
  const f=LESSONS.funding!,ui=LESSONS['ui-ux']!;
  assert.equal(Number(f.fact.match(/^\d+/)![0]),f.patterns.filter(p=>p.wire!=='letter').reduce((n,p)=>n+p.ids.length,0));
  assert.equal(Number(ui.fact.match(/^\d+/)![0]),ui.patterns[0].ids.length);
});

test('a shared link shows its own page, and no picture carries a brand’s artwork',()=>{
  const read=(f:string)=>fs.readFileSync(new URL('../apps/web/src/'+f,import.meta.url),'utf8');
  assert.doesNotMatch(read('app/layout.tsx'),/og\.png|images:/,'a picture set in the layout would hide the pages’ own');
  for(const f of ['app/opengraph-image.tsx','app/post/[id]/opengraph-image.tsx','app/brand/[slug]/opengraph-image.tsx','app/inspiration/[topic]/opengraph-image.tsx','components/card.tsx','components/Wire.tsx']){
    assert.doesNotMatch(read(f),/twimg|\.shot|avatar|<img/,f);
  }
});
