import test from 'node:test';
import assert from 'node:assert/strict';
import {enabled,findInput,findModels} from '../packages/agents/models';

const spec=(extra:object)=>({offline:false,privacy:'private',...extra});
// Unique ids per test file keep this apart from the five-minute catalog cache other tests may fill.
const CATALOG=[
  {id:'pic-fast',type:'image',created:3,model_spec:spec({name:'Pic Fast',description:'A fast image model for product shots. It also does posters.',pricing:{generation:{usd:.03,diem:.03}},constraints:{aspectRatios:['1:1','16:9'],promptCharacterLimit:1500}})},
  {id:'pic-sizes',type:'image',created:2,model_spec:spec({name:'Pic Sizes',privacy:'anonymized',description:'Priced by size.',pricing:{resolutions:{'1K':{usd:.07},'2K':{usd:.1}}},model_sets:['featured']})},
  {id:'pic-adult',type:'image',created:9,model_spec:spec({name:'Adult',uncensored:true,pricing:{generation:{usd:.01}}})},
  {id:'pic-off',type:'image',created:9,model_spec:spec({name:'Off',offline:true})},
  {id:'fix-one',type:'inpaint',created:1,model_spec:spec({name:'Fix One',pricing:{inpaint:{usd:.04}}})},
  {id:'move-it',type:'video',created:1,model_spec:spec({name:'Move It',constraints:{model_type:'image-to-video',durations:['5s','10s'],aspect_ratios:['16:9']}})},
  {id:'move-adult',type:'video',created:1,model_spec:spec({name:'No',model_sets:['uncensored']})},
  {id:'say-it',type:'tts',created:1,model_spec:spec({name:'Say It',pricing:{input:{usd:3.5,diem:3.5}}})},
  {id:'odd-kind',type:'decision',created:1,model_spec:spec({name:'Odd'})}
];

test('the model catalog is searchable, leaves adult and offline models out, and says what runs here',async t=>{
  const env={...process.env},asked:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:string)=>{asked.push(input);return Response.json({data:CATALOG});});
  try{
    Object.assign(process.env,{VENICE_API_KEY:'mock',VENICE_IMAGE_MODEL:'pic-fast',VENICE_IMAGE_MODELS:'pic-sizes, pic-fast,bad id!',VENICE_EDIT_MODEL:'',VENICE_VIDEO_MODEL:'move-it',VENICE_UPSCALE_MODEL:'',VENICE_UPSCALE_MODELS:''});
    delete process.env.VENICE_EDIT_MODELS;delete process.env.VENICE_VIDEO_MODELS;
    assert.deepEqual(enabled('image'),['pic-fast','pic-sizes']);
    assert.deepEqual(enabled('edit'),[]);
    const all=await findModels(findInput.parse({limit:25}));
    assert.equal(asked.length,1);assert.match(asked[0],/^https:\/\/api\.venice\.ai\/api\/v1\/models\?type=all$/);
    assert.deepEqual(all.models.map(m=>m.id).sort(),['fix-one','move-it','pic-fast','pic-sizes','say-it']);
    assert.equal(all.venice_catalog,5);assert.deepEqual(all.by_task,{image:2,edit:1,video:1,speech:1});
    assert.deepEqual(all.runs_here,{image:['pic-fast','pic-sizes'],edit:[],upscale:[],video:['move-it']});
    // What runs here comes first.
    assert.deepEqual(all.models.slice(0,3).map(m=>m.runs_here),[true,true,true]);
    const fast=all.models.find(m=>m.id==='pic-fast')!;
    assert.deepEqual(fast.price,{credits:3,per:'image'});
    assert.equal(fast.about,'A fast image model for product shots.');
    assert.deepEqual(fast.limits,{ratios:['1:1','16:9'],durations:undefined,resolutions:undefined,prompt_characters:1500});
    assert.deepEqual(all.models.find(m=>m.id==='pic-sizes')!.price,{credits_from:7,per:'image',note:'Priced by resolution.'});
    assert.equal(all.models.find(m=>m.id==='move-it')!.made_for,'image-to-video');
    assert.deepEqual((all.models.find(m=>m.id==='say-it')!.price as any).listed_usd,{input:3.5});
    assert.equal(all.models.find(m=>m.id==='fix-one')!.runs_here,false);

    assert.deepEqual((await findModels(findInput.parse({task:'image',query:'product shots'}))).models.map(m=>m.id),['pic-fast']);
    assert.deepEqual((await findModels(findInput.parse({runs_here:true,task:'video'}))).models.map(m=>m.id),['move-it']);
    assert.equal((await findModels(findInput.parse({query:'nothing like this'}))).matches,0);
    assert.equal(asked.length,1,'the catalog is cached');

    // With no Venice key, generation is off, so nothing runs here.
    delete process.env.VENICE_API_KEY;
    assert.deepEqual(enabled('image'),[]);
    assert.ok((await findModels(findInput.parse({}))).models.every(m=>!m.runs_here));
  }finally{process.env=env;}
});
