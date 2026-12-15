import test from 'node:test';
import assert from 'node:assert/strict';
import {NAME_MAX,linkedBrand} from '../apps/web/src/components/brand';

test('a link can bring a name and a color to the kit',()=>{
  assert.deepEqual(linkedBrand('?name=Fern&color=979749'),{name:'Fern',color:'#979749'});
  assert.deepEqual(linkedBrand('?utm_source=moodpull&color=%23AbCdEf'),{color:'#abcdef'});
  assert.deepEqual(linkedBrand('?name=Caf%C3%A9+%26+Co'),{name:'Café & Co'});
});
test('a bad name or color in a link is left out, and a good one beside it is kept',()=>{
  for(const color of ['','red','fff','97974','9797499','97974g','##979749','979749;x','%0a979749'])assert.deepEqual(linkedBrand('?name=Fern&color='+color),{name:'Fern'},color);
  for(const name of ['','%20%20','%00%07','%E2%80%8B'])assert.deepEqual(linkedBrand(`?name=${name}&color=979749`),{color:'#979749'},name);
  assert.deepEqual(linkedBrand('?from=Kite'),{});
});
test('a long name is cut to what the field holds, never through an emoji',()=>{
  assert.equal(linkedBrand('?name='+'a'.repeat(99)).name,'a'.repeat(NAME_MAX));
  assert.equal(linkedBrand('?name='+encodeURIComponent('a'.repeat(NAME_MAX-1)+'🌿')).name,'a'.repeat(NAME_MAX-1));
  assert.equal(linkedBrand('?name=%20%20'+'a'.repeat(NAME_MAX-1)+'%20b').name,'a'.repeat(NAME_MAX-1));
});
