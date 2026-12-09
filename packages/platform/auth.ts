import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';

export type AuthMode='local-cookie'|'cloud-session';

export type AuthStatus={
  mode:AuthMode;
  productionReady:boolean;
  supportsEmailPasskey:boolean;
  supportsBaseWalletLink:boolean;
  missingEnv:string[];
};

export function getAuthStatus(env:NodeJS.ProcessEnv=process.env):AuthStatus{
  const mode=env.BLUE_STUDIO_AUTH_MODE==='cloud'?'cloud-session':'local-cookie';
  const missingEnv:string[]=[];
  if(!env.BLUE_STUDIO_AUTH_SECRET)missingEnv.push('BLUE_STUDIO_AUTH_SECRET');
  if(!env.DATABASE_URL)missingEnv.push('DATABASE_URL');
  return {
    mode,
    productionReady:mode==='cloud-session'&&missingEnv.length===0,
    supportsEmailPasskey:true,
    supportsBaseWalletLink:true,
    missingEnv
  };
}

/**
 * Generates a prefixed Blue Studio Agent API key (`bsk_live_...`) and its SHA-256 hash.
 * Only the hash is persisted; the plaintext token is returned once at creation.
 */
export function createApiKey(prefix:'bsk_live'|'bsk_test'='bsk_live'){
  const secret=randomBytes(24).toString('base64url');
  const token=`${prefix}_${secret}`;
  const hash=hashApiKey(token);
  return {token,hash,preview:`${prefix}_${secret.slice(0,6)}…`};
}

export function hashApiKey(token:string){
  return createHash('sha256').update(token,'utf8').digest('hex');
}

export function verifyApiKey(token:string,expectedHashHex:string){
  if(!token||!/^[a-f0-9]{64}$/.test(expectedHashHex))return false;
  const actual=Buffer.from(hashApiKey(token),'hex');
  const expected=Buffer.from(expectedHashHex,'hex');
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
}

/** Validates an EIP-55 / hex Ethereum/Base address shape without making RPC calls. */
export function isValidBaseAddress(address:string){
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}
