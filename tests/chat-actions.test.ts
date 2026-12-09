import test from 'node:test';import assert from 'node:assert/strict';
import { parseChatActions } from '../packages/domain/chat-actions';
test('extracts valid trailing actions and strips the block',()=>{
  const r=parseChatActions('Try a bolder hero.\n```actions\n[{"kind":"image","label":"Bold hero","prompt":"cobalt hero shot"},{"kind":"video","label":"Animate","prompt":"slow push in"}]\n```');
  assert.equal(r.content,'Try a bolder hero.');assert.equal(r.actions.length,2);assert.equal(r.actions[1].kind,'video');
});
test('drops invalid kinds, malformed JSON and caps at three',()=>{
  assert.deepEqual(parseChatActions('x\n```actions\nnot json\n```').actions,[]);
  assert.deepEqual(parseChatActions('x\n```actions\n[{"kind":"export","label":"a","prompt":"b"}]\n```').actions,[]);
  const many=JSON.stringify(Array.from({length:6},()=>({kind:'image',label:'a',prompt:'b'})));
  assert.equal(parseChatActions('x\n```actions\n'+many+'\n```').actions.length,3);
});
test('plain replies are untouched',()=>{const r=parseChatActions('Just advice.');assert.equal(r.content,'Just advice.');assert.deepEqual(r.actions,[]);});
