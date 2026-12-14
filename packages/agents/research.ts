import {evidence,type Rival} from './agency';
import type {Ref} from './directions';

// Only category IDs cross the network boundary. No arbitrary URL fetch or redirect.
const sources:Record<Ref,string[][]>={
 drink:[['Kimino','us.kimino.com/products/yuzu-sparkling-water'],['Moshi','tastemoshi.com/collections/yuzu-sparkling-drinks']],
 audio:[['Nothing','nothing.tech'],['Bose','www.bose.com']],
 bag:[['Polène','eng.polene-paris.com'],['Cuyana','cuyana.com']],
 pace:[['Tracksmith','www.tracksmith.com'],['Bandit','banditrunning.com']],
 dew:[['Aesop','www.aesop.com/us/'],['Glossier','www.glossier.com']],
 arch:[['OMA','www.oma.com'],['BIG','big.dk']]
};
export function extract(html:string){
 const meta=html.split(/<\/head\s*>/i)[0].replace(/<!--[\s\S]*?-->/g,'').match(/<meta\b[^>]{1,4096}>/gi)||[];
 for(const key of ['description','og:description','og:title']){
  const tag=meta.find(t=>new RegExp('(?:name|property)\\s*=\\s*["\']'+key+'["\']','i').test(t));
  const value=tag?.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const claim=(value?.[1]||value?.[2]||'').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim().split(/ Subscription shipping/i)[0].slice(0,240);
  if(claim.length>=5&&!/captcha|just a moment|access denied|enable javascript|verify you are human/i.test(claim))return claim;
 }
 throw Error('No usable source description');
}
export async function research(ref:string,get=fetch){
 if(!Object.hasOwn(sources,ref))throw Error('Unknown category');
 const rows=await Promise.allSettled(sources[ref as Ref].map(async ([name,url])=>{
  const source='https://'+url;
  const r=await get(source,{redirect:'error',signal:AbortSignal.timeout(25000),cache:'no-store'});
  if(!r.ok||!r.body||!r.headers.get('content-type')?.includes('text/html'))throw Error();
  const reader=r.body.getReader(),decoder=new TextDecoder();
  let html='';
  try{while(html.length<262144){
    const chunk=await reader.read();if(chunk.done)break;
    html+=decoder.decode(chunk.value,{stream:true});if(/<\/head\s*>/i.test(html))break;
  }}finally{void reader.cancel().catch(()=>{});}
  return evidence.parse({name,source,claim:extract(html)});
 }));
 return {ref,checkedAt:new Date().toISOString(),rivals:rows.flatMap(r=>r.status==='fulfilled'?[r.value]:[]) as Rival[],unavailable:rows.flatMap((r,i)=>r.status==='rejected'?[sources[ref as Ref][i][0]]:[])};
}
