import test from 'node:test';
import assert from 'node:assert/strict';
import {STUDIO_FORMATS,TASTE_PRESETS,composeTasteDirective,findStudioFormat,findTastePreset} from '../packages/domain/taste';
import {estimate,imageBody,promptFor} from '../packages/venice/client';
import type {Project} from '../packages/domain/types';

test('taste system exposes 5 creative formats and 16 curated presets with palettes',()=>{
  assert.equal(STUDIO_FORMATS.length,5);
  assert.equal(TASTE_PRESETS.length,16);
  const cobalt=findTastePreset('cobalt-room');
  assert.ok(cobalt);
  assert.equal(cobalt.palette[0],'#0047FF');
  const fmt=findStudioFormat('web');
  assert.ok(fmt);
  assert.equal(fmt.defaultRatio,'16:9');
  const directive=composeTasteDirective('web','cobalt-room');
  assert.ok(directive.includes('Web & Landing'));
  assert.ok(directive.includes('Cobalt Room'));
});

test('image generation supports 1-4 variants and scales cost reserve safely',async()=>{
  const model={id:'flux-2-pro',type:'image',model_spec:{pricing:{generation:{usd:0.04}},constraints:{promptCharacterLimit:2000}}};
  const body=imageBody(model,'Minimal cobalt architecture','1:1',4);
  assert.equal(body.variants,4);
  const clamped=imageBody(model,'Minimal cobalt architecture','1:1',9);
  assert.equal(clamped.variants,4);
  const q1=await estimate('image',model,{variants:1});
  const q4=await estimate('image',model,{variants:4});
  assert.equal(q4.capMicros,q1.capMicros*4);
  assert.ok(q4.label.includes('4 variants'));
});

test('promptFor injects taste directives for image generation but keeps video prompts clean',()=>{
  const p={title:'Blue Studio Launch',brief:'Cobalt room showcase',audience:'Founders',tone:'Clean',colors:'#0047FF',format:'1:1',messages:[]} as unknown as Project;
  const imgPrompt=promptFor('image',p,'Sculptural cobalt desk lamp',{studioMode:'art',tastePreset:'swiss'});
  assert.ok(imgPrompt.includes('Swiss Grid'));
  assert.ok(imgPrompt.includes('Art & Poster'));
  const vidPrompt=promptFor('video',p,'Slow orbital dolly',{studioMode:'film',tastePreset:'swiss'});
  assert.ok(!vidPrompt.includes('Blue Studio Launch'));
  assert.ok(vidPrompt.includes('Slow orbital dolly'));
});
