import test from 'node:test';import assert from 'node:assert/strict';import {imageBody,estimate,videoOptions,promptFor,cutoutModel} from '../packages/venice/client';import {safePrice} from '../packages/domain/types';
test('cost parsing fails closed for absent, malformed and nonpositive prices',()=>{for(const value of [undefined,null,'',0,-1,'free',Infinity])assert.equal(safePrice(value),null);assert.equal(safePrice('0.01'),.01);});
test('unpriced image models are not quoted, and expensive models hit per-image cap',async()=>{await assert.rejects(()=>estimate('image',{id:'m',type:'image'},{}),/no fixed/);await assert.rejects(()=>estimate('image',{id:'m',type:'image',model_spec:{pricing:{generation:{usd:.6}}}},{}),/0.50/);const q=await estimate('image',{id:'m',type:'image',model_spec:{pricing:{generation:{usd:.01}}}},{});assert.equal(q.capMicros,10500);});
test('text reserve accounts for bounded input and output; costly requests are rejected',async()=>{const model={id:'m',type:'text',model_spec:{pricing:{input:{usd:1},output:{usd:2}}}};const q=await estimate('chat',model,{prompt:'hello'});assert.ok(q.capMicros>6000&&q.capMicros<10000);await assert.rejects(()=>estimate('chat',{...model,model_spec:{pricing:{input:{usd:100},output:{usd:100}}}},{prompt:'hi'}),/0.05/);});
test('image generation sends one variant, no EXIF, and enforces provider prompt length',()=>{const b=imageBody({id:'m',type:'image',model_spec:{constraints:{promptCharacterLimit:8}}},'a bloom','1:1');assert.equal(b.variants,1);assert.equal(b.embed_exif_metadata,false);assert.equal(b.width,1024);assert.throws(()=>imageBody({id:'m',type:'image',model_spec:{constraints:{promptCharacterLimit:2}}},'too long','1:1'),/longer/);});

test('video payload omits unsupported audio and aspect ratio; incompatible duration fails before charge',()=>{const model={id:'v',type:'video',model_spec:{constraints:{model_type:'image-to-video',durations:['5s'],resolutions:['720p'],aspect_ratios:[],audio_configurable:false}}};const body=videoOptions(model,'1:1');assert.ok(!('audio' in body));assert.ok(!('aspect_ratio' in body));assert.throws(()=>videoOptions({...model,model_spec:{constraints:{model_type:'image-to-video',durations:['8s']}}},'1:1'),/5-second/);});
test('fixed edit pricing uses inpaint price and rejects unaccounted reference surcharges',async()=>{const q=await estimate('edit',{id:'m',type:'inpaint',model_spec:{pricing:{inpaint:{usd:.04}}}},{});assert.equal(q.capMicros,42000);await assert.rejects(()=>estimate('edit',{id:'m',type:'inpaint',model_spec:{pricing:{inpaint:{usd:.04},inputImages:{usd:.01}}}},{}),/additional reference/);});

test('video motion prompt does not inject brand headlines that may become accidental lettering',()=>{const p={title:'A BRAND HEADLINE',brief:'Launch this brand'} as Parameters<typeof promptFor>[1];const prompt=promptFor('video',p,'Slow push in');assert.ok(!prompt.includes('A BRAND HEADLINE'));assert.ok(!prompt.includes('Launch this brand'));assert.ok(prompt.includes('Slow push in'));});
test('image sizes follow Venice’s three families, and each is priced from what is sent',async()=>{
  const {imagePlan}=await import('../packages/venice/client');
  // Exact canvas: no side above 1280.
  const canvas={id:'z',type:'image',model_spec:{pricing:{generation:{usd:.01}},constraints:{widthHeightDivisor:8}}};
  assert.deepEqual(imagePlan(canvas,'16:9'),{fields:{width:1280,height:720},usd:.01});assert.deepEqual(imagePlan(canvas,'9:16').fields,{width:720,height:1280});
  // A list of shapes: width and height pick the nearest, as measured.
  const shapes={id:'f',type:'image',model_spec:{pricing:{generation:{usd:.03}},constraints:{aspectRatios:['1:1','16:9','9:16']}}};
  assert.deepEqual(imagePlan(shapes,'16:9'),{fields:{width:1360,height:768},usd:.03});
  // Resolution tiers: the lowest tier is named, and the price is the one listed for it.
  const tiers={id:'s',type:'image',model_spec:{pricing:{resolutions:{'1K':{usd:.03},'2K':{usd:.06}}},constraints:{aspectRatios:['1:1','16:9'],resolutions:['1K','2K'],defaultResolution:'2K'}}};
  assert.deepEqual(imagePlan(tiers,'16:9'),{fields:{aspect_ratio:'16:9',resolution:'1K'},usd:.03});
  assert.throws(()=>imagePlan(tiers,'9:16'),/shape/);
  assert.equal((await estimate('image',tiers,{format:'16:9',variants:2})).capMicros,63000);
  const body=imageBody(tiers,'a bloom','16:9');assert.equal(body.resolution,'1K');assert.equal(body.aspect_ratio,'16:9');assert.ok(!('width' in body));
  // Quality tiers: the quality is named too, and a pair with no listed price is not quoted.
  const quality={id:'g',type:'image',model_spec:{pricing:{resolutions:{'1K':{usd:.07}},quality:{'1K':{low:{usd:.05},medium:{usd:.07},high:{usd:.3}}}},constraints:{aspectRatios:['1:1'],resolutions:['1K'],qualities:['low','medium','high'],defaultQuality:'high'}}};
  assert.deepEqual(imagePlan(quality,'1:1'),{fields:{aspect_ratio:'1:1',resolution:'1K',quality:'medium'},usd:.07});
  await assert.rejects(()=>estimate('image',{...quality,model_spec:{...quality.model_spec,pricing:{quality:{'1K':{low:{usd:.05}}}}}},{format:'1:1'}),/no fixed/);
});
test('an edit model that charges per input picture is priced with one picture; tiered edit models are not quoted',async()=>{
  const per={id:'e',type:'inpaint',model_spec:{pricing:{inpaint:{usd:.04},inputImages:{included:0,additional:{usd:.012}}}}};
  // $0.04 and one picture at $0.012, plus the 5% reserve. Rounded up to a whole micro-dollar.
  assert.ok(Math.abs((await estimate('edit',per,{})).capMicros-54600)<=1);
  assert.equal((await estimate('edit',{...per,model_spec:{pricing:{inpaint:{usd:.04},inputImages:{included:1,additional:{usd:.012}}}}},{})).capMicros,42000);
  await assert.rejects(()=>estimate('edit',{...per,model_spec:{pricing:{inpaint:{usd:.03},resolutions:{'1K':{usd:.03}},inputImages:{included:0,additional:{usd:.012}}}}},{}),/additional reference/);
});
test('Venice’s reason for refusing is kept, shortened, and an unclear failure stays unclear',async t=>{
  const {request,ProviderError}=await import('../packages/venice/client'),key=process.env.VENICE_API_KEY;
  process.env.VENICE_API_KEY='mock';
  try{
    t.mock.method(globalThis,'fetch',async()=>Response.json({error:'Invalid request parameters',details:{_errors:[],width:{_errors:['Too big']}}},{status:400}));
    await assert.rejects(()=>request('/image/generate',{}),(e:unknown)=>e instanceof ProviderError&&e.status===400&&!e.uncertain&&e.detail==='Invalid request parameters (width)');
    t.mock.restoreAll();t.mock.method(globalThis,'fetch',async()=>new Response('upstream down',{status:502}));
    await assert.rejects(()=>request('/image/generate',{}),(e:unknown)=>e instanceof ProviderError&&e.uncertain&&e.detail===undefined);
  }finally{if(key===undefined)delete process.env.VENICE_API_KEY;else process.env.VENICE_API_KEY=key;}
});
test('an upscale is priced from Venice’s listed price for that size, and never guessed',async()=>{
  const up={id:'u',type:'upscale',model_spec:{pricing:{generation:{usd:.01},upscale:{'2x':{usd:.02},'4x':{usd:.08}}}}};
  assert.equal((await estimate('upscale',up,{scale:2})).capMicros,21000);
  assert.equal((await estimate('upscale',up,{scale:4})).capMicros,84000);
  await assert.rejects(()=>estimate('upscale',{id:'u',type:'upscale',model_spec:{pricing:{generation:{usd:.01}}}},{scale:2}),/no listed price/);
  const body=imageBody({id:'m',type:'image'},'a bloom','1:1');assert.equal(body.hide_watermark,true);
});
test('removing a background is priced from the operator’s measured price, and is off without one',async()=>{
  assert.equal(cutoutModel({}),undefined);
  assert.equal(cutoutModel({VENICE_BACKGROUND_REMOVE_USD:'free'}),undefined);
  assert.equal(cutoutModel({VENICE_BACKGROUND_REMOVE_USD:'9'}),undefined,'a price above the per-picture cap is refused');
  const model={id:'bria-bg-remover',type:'cutout',model_spec:{pricing:{cutout:{usd:.03}}}};
  const quote=await estimate('cutout',model,{});
  assert.equal(quote.capMicros,31500);assert.match(quote.label,/measured/i);
  await assert.rejects(()=>estimate('cutout',{id:'x',type:'cutout'},{}),/no price/);
});
