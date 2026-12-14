import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {fetchPublicImage,isPublicAddress} from '../packages/platform/storage';
import {GUIDES,guideFor,guideInput} from '../packages/agents/guides';
import {callTool} from '../packages/agents/tools';

const PUBLIC=async()=>[{address:'93.184.216.34'}];
const png=()=>sharp({create:{width:8,height:8,channels:3,background:'#0d47ff'}}).png().toBuffer();
const answer=(body:BodyInit|null,init:ResponseInit={})=>new Response(body,{headers:{'content-type':'image/png'},...init});

test('only addresses on the public internet count as public',()=>{
  for(const ok of ['93.184.216.34','8.8.8.8','2606:4700:4700::1111'])assert.equal(isPublicAddress(ok),true,ok);
  for(const no of ['127.0.0.1','10.1.2.3','172.16.0.1','172.31.255.255','192.168.1.1','169.254.169.254','100.64.0.1','0.0.0.0','224.0.0.1','::1','::','fd00::1','fc00::1','fe80::1','ff02::1','::ffff:10.0.0.1','::ffff:127.0.0.1','not-an-ip'])assert.equal(isPublicAddress(no),false,no);
});

test('a picture is fetched only from a public https address, with nothing but the address sent',async()=>{
  const bytes=await png();
  let seen:{url:string;init:RequestInit}|undefined;
  const fetcher=(async(url:URL,init:RequestInit)=>{seen={url:String(url),init};return answer(bytes);}) as unknown as typeof fetch;
  assert.deepEqual(await fetchPublicImage('https://example.com/a.png',{fetcher,lookup:PUBLIC}),bytes);
  assert.equal(seen!.url,'https://example.com/a.png');assert.equal(seen!.init.redirect,'manual');
  assert.deepEqual(Object.keys(seen!.init.headers as object).sort(),['Accept','User-Agent'],'no cookies, no account data');
  const never=(async()=>{throw new Error('must not be called');}) as unknown as typeof fetch;
  for(const bad of ['http://example.com/a.png','https://localhost/a.png','https://127.0.0.1/a.png','https://10.0.0.5/a.png','https://169.254.169.254/latest/meta-data','https://[::1]/a.png','https://user:pw@example.com/a.png','file:///etc/passwd','nope'])
    await assert.rejects(()=>fetchPublicImage(bad,{fetcher:never,lookup:PUBLIC}),Error,bad);
  // A public-looking name that points at a private machine is refused before any request is made.
  await assert.rejects(()=>fetchPublicImage('https://inside.example.com/a.png',{fetcher:never,lookup:async()=>[{address:'93.184.216.34'},{address:'10.0.0.7'}]}),/blocked/);
  await assert.rejects(()=>fetchPublicImage('https://nowhere.example.com/a.png',{fetcher:never,lookup:async()=>[]}),/blocked/);
});

test('redirects are followed a few times and checked each time; size and type limits hold',async()=>{
  const bytes=await png();
  const hops:string[]=[];
  const redirecting=(async(url:URL)=>{hops.push(String(url));return hops.length===1?new Response(null,{status:302,headers:{location:'/final.png'}}):answer(bytes);}) as unknown as typeof fetch;
  assert.deepEqual(await fetchPublicImage('https://example.com/start',{fetcher:redirecting,lookup:PUBLIC}),bytes);
  assert.deepEqual(hops,['https://example.com/start','https://example.com/final.png']);
  const inward=(async()=>new Response(null,{status:302,headers:{location:'https://192.168.0.1/admin.png'}})) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:inward,lookup:PUBLIC}),/blocked/,'a redirect to a private address');
  const down=(async()=>new Response(null,{status:302,headers:{location:'http://example.com/a.png'}})) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:down,lookup:PUBLIC}),/HTTPS/,'a redirect off https');
  const loop=(async()=>new Response(null,{status:302,headers:{location:'/again'}})) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:loop,lookup:PUBLIC}),/Too many redirects/);
  const page=(async()=>new Response('<html>',{headers:{'content-type':'text/html'}})) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:page,lookup:PUBLIC}),/not a picture/);
  const missing=(async()=>answer(null,{status:404})) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:missing,lookup:PUBLIC}),/answered 404/);
  const claimed=(async()=>new Response(bytes,{headers:{'content-type':'image/png','content-length':'999999'}})) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:claimed,lookup:PUBLIC,maxBytes:1000}),/too large/);
  const lying=(async()=>answer(Buffer.alloc(5000))) as unknown as typeof fetch;
  await assert.rejects(()=>fetchPublicImage('https://example.com/a',{fetcher:lying,lookup:PUBLIC,maxBytes:1000}),/too large/,'a body longer than it claimed');
});

test('get_guide is free, needs no account, and covers every kind of job',async()=>{
  assert.deepEqual(Object.keys(GUIDES).sort(),['cutout','edit','image','post','upscale','video']);
  for(const [topic,g] of Object.entries(GUIDES)){assert.ok(g.order.length&&g.write_it_like.length&&g.avoid.length&&g.then,topic);assert.ok(g.tool.length>3);}
  assert.equal(guideFor(guideInput.parse({})).topic,'image');
  const video=JSON.parse(((await callTool('get_guide',{topic:'video'}))!.content[0] as {text:string}).text);
  assert.equal(video.tool,'create_video');assert.match(video.write_it_like.join(' '),/first frame/);assert.match(video.avoid.join(' '),/Slow zoom/);
  assert.deepEqual(video.other_topics.sort(),['cutout','edit','image','post','upscale']);
  assert.ok((await callTool('get_guide',{topic:'audio'}))!.isError);
});
