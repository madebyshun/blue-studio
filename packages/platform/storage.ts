import {createHmac,timingSafeEqual} from 'node:crypto';

export type StorageMode='local-disk'|'private-s3';

export type StorageStatus={
  mode:StorageMode;
  productionReady:boolean;
  privateByDefault:boolean;
  signedUrlsEnabled:boolean;
  missingEnv:string[];
};

export function getStorageStatus(env:NodeJS.ProcessEnv=process.env):StorageStatus{
  const missingEnv:string[]=[];
  if(!env.S3_ENDPOINT)missingEnv.push('S3_ENDPOINT');
  if(!env.S3_BUCKET)missingEnv.push('S3_BUCKET');
  if(!env.S3_ACCESS_KEY_ID)missingEnv.push('S3_ACCESS_KEY_ID');
  if(!env.S3_SECRET_ACCESS_KEY)missingEnv.push('S3_SECRET_ACCESS_KEY');
  const mode=missingEnv.length===0?'private-s3':'local-disk';
  return {
    mode,
    productionReady:mode==='private-s3',
    privateByDefault:true,
    signedUrlsEnabled:Boolean(env.BLUE_STUDIO_SIGNING_SECRET||env.S3_SECRET_ACCESS_KEY),
    missingEnv
  };
}

/**
 * Generates an expiring HMAC-SHA256 signed media path for private object delivery.
 * Enforces bounded TTL (10s..24h) so signed asset links expire automatically. Fifteen minutes unless the caller asks for longer.
 */
export const MAX_LINK_SECONDS=86_400;
export function signAssetAccess(assetId:string,owner:string,secret:string,ttlSeconds=180,nowMs=Date.now()){
  if(!secret||secret.length<16)throw new Error('Signing secret must be at least 16 characters');
  const boundedTtl=Math.max(10,Math.min(MAX_LINK_SECONDS,Math.floor(ttlSeconds)));
  const exp=Math.floor(nowMs/1000)+boundedTtl;
  const sig=createHmac('sha256',secret).update(`${assetId}:${owner}:${exp}`).digest('base64url');
  return {exp,sig,query:`exp=${exp}&sig=${sig}`};
}

export function verifyAssetAccess(assetId:string,owner:string,exp:number,sig:string,secret:string,nowMs=Date.now()){
  if(!secret||!sig||!Number.isInteger(exp))return false;
  if(Math.floor(nowMs/1000)>exp)return false;
  const expected=createHmac('sha256',secret).update(`${assetId}:${owner}:${exp}`).digest('base64url');
  const a=Buffer.from(sig,'utf8');
  const b=Buffer.from(expected,'utf8');
  return a.length===b.length&&timingSafeEqual(a,b);
}

/**
 * Strict SSRF guard for any future external reference URL import.
 * Rejects non-HTTPS schemes, localhost, private IPv4/IPv6 ranges, and link-local metadata hosts.
 */
export function assertSafeExternalUrl(rawUrl:string):URL{
  let parsed:URL;
  try{parsed=new URL(rawUrl);}catch{throw new Error('Invalid URL');}
  if(parsed.protocol!=='https:')throw new Error('Only HTTPS URLs are allowed');
  const host=parsed.hostname.toLowerCase();
  if(
    host==='localhost'||
    host.endsWith('.local')||
    host.endsWith('.internal')||
    host==='::1'||
    host.startsWith('[::1]')||
    host.startsWith('fc')||
    host.startsWith('fd')||
    /^127\./.test(host)||
    /^10\./.test(host)||
    /^192\.168\./.test(host)||
    /^169\.254\./.test(host)||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)||
    /^0\./.test(host)
  ){
    throw new Error('Private or loopback network hosts are blocked');
  }
  return parsed;
}

const privateV4=(ip:string)=>{const [a,b]=ip.split('.').map(Number);return a===0||a===10||a===127||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===192&&b===0)||(a===198&&(b===18||b===19))||a>=224;};
/** True only for an address on the public internet. Anything loopback, private, link-local, shared or multicast is refused. */
export function isPublicAddress(ip:string){
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(ip))return !privateV4(ip);
  const v6=ip.toLowerCase(),mapped=v6.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if(mapped)return !privateV4(mapped[1]);
  return v6.includes(':')&&!(v6==='::'||v6==='::1'||/^f[cd]/.test(v6)||/^fe[89ab]/.test(v6)||v6.startsWith('ff')||v6.startsWith('::ffff:')||v6.startsWith('64:ff9b:')||v6.startsWith('2001:db8:'));
}
export type Lookup=(host:string)=>Promise<{address:string}[]>;
const dnsLookup:Lookup=async host=>(await import('node:dns/promises')).lookup(host,{all:true});
/** An https address whose host resolves only to the public internet. Throws for anything else. */
export async function publicUrl(raw:string,lookup:Lookup=dnsLookup){
  const u=assertSafeExternalUrl(raw);
  if(u.username||u.password||u.hostname.startsWith('['))throw new Error('That address is not allowed');
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(u.hostname)){if(!isPublicAddress(u.hostname))throw new Error('Private or loopback network hosts are blocked');}
  else{const found=await lookup(u.hostname).catch(()=>[]);if(!found.length||!found.every(a=>isPublicAddress(a.address)))throw new Error('Private or loopback network hosts are blocked');}
  return u;
}
/**
 * Reads one small JSON document from a public https address. Used for the page an app publishes about itself
 * when it signs in without registering. No redirects are followed, nothing but the address is sent, and
 * the read stops at the size limit.
 */
export async function fetchPublicJson(rawUrl:string,o:{maxBytes?:number;fetcher?:typeof fetch;lookup?:Lookup}={}):Promise<unknown>{
  const max=o.maxBytes??10_240,u=await publicUrl(rawUrl,o.lookup??dnsLookup);
  const r=await (o.fetcher??fetch)(u,{redirect:'manual',headers:{Accept:'application/json','User-Agent':'Blew/1.0'},signal:AbortSignal.timeout(5_000)});
  if(r.status!==200)throw new Error('The address answered '+r.status);
  if(!/json/i.test(r.headers.get('content-type')||''))throw new Error('That address is not a JSON document');
  const reader=r.body?.getReader();if(!reader)throw new Error('The address sent nothing');
  const chunks:Uint8Array[]=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;if((size+=value.length)>max){void reader.cancel();throw new Error('The document is too large');}chunks.push(value);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
/**
 * Downloads one picture from a public https address, for an account that asked for it.
 * The host must resolve only to public addresses, each redirect is checked the same way, nothing but the
 * address is sent (no cookies, no account data), and the download stops at the size limit.
 */
export async function fetchPublicImage(rawUrl:string,o:{maxBytes?:number;fetcher?:typeof fetch;lookup?:Lookup}={}):Promise<Buffer>{
  const max=o.maxBytes??8*1024*1024,fetcher=o.fetcher??fetch,lookup=o.lookup??dnsLookup;
  let url=rawUrl;
  for(let hop=0;hop<4;hop++){
    const u=await publicUrl(url,lookup);
    const r=await fetcher(u,{redirect:'manual',headers:{Accept:'image/png,image/jpeg,image/webp','User-Agent':'Blew/1.0'},signal:AbortSignal.timeout(15_000)});
    if(r.status>=300&&r.status<400){const next=r.headers.get('location');if(!next)throw new Error('The address redirects nowhere');url=new URL(next,u).href;continue;}
    if(!r.ok)throw new Error('The address answered '+r.status);
    if(!(r.headers.get('content-type')||'').toLowerCase().startsWith('image/'))throw new Error('That address is not a picture');
    if(Number(r.headers.get('content-length')||0)>max)throw new Error('The picture is too large');
    const reader=r.body?.getReader();if(!reader)throw new Error('The address sent nothing');
    const chunks:Uint8Array[]=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;if((size+=value.length)>max){void reader.cancel();throw new Error('The picture is too large');}chunks.push(value);}
    return Buffer.concat(chunks);
  }
  throw new Error('Too many redirects');
}
