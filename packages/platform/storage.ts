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
 * Enforces bounded TTL (10s..900s) so signed asset links expire automatically.
 */
export function signAssetAccess(assetId:string,owner:string,secret:string,ttlSeconds=180,nowMs=Date.now()){
  if(!secret||secret.length<16)throw new Error('Signing secret must be at least 16 characters');
  const boundedTtl=Math.max(10,Math.min(900,Math.floor(ttlSeconds)));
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
