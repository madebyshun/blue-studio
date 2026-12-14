import fs from 'node:fs';
import path from 'node:path';
export function rootDir(){let dir=process.cwd();for(let i=0;i<5;i++){if(fs.existsSync(path.join(dir,'packages/storage'))&&fs.existsSync(path.join(dir,'AGENTS.md')))return dir;dir=path.dirname(dir);}return process.cwd();}
const env=path.join(rootDir(),'.env.local');
if(fs.existsSync(env)){try{process.loadEnvFile(env);}catch{throw new Error('Blew environment could not be loaded');}}
export const DATA=process.env.BLUE_STUDIO_DATA_DIR||process.env.BLUEBLOOM_DATA_DIR||path.join(rootDir(),'.bluebloom');
/**
 * True only for a request to this computer's own address while no public address is set.
 * Once the site is public a Host header that says "localhost" proves nothing, because anyone can send one, so the local workspace stays shut there.
 */
/** True when the server was told to answer other machines (BLUE_STUDIO_HOST is not this computer). Such a server is never treated as local, even before its public address is set. */
export function exposed(env:Record<string,string|undefined>=process.env){const h=(env.BLUE_STUDIO_HOST||'').trim();return h!==''&&!/^(localhost|127\.0\.0\.1)$/.test(h);}
export function localOnly(host:string|null|undefined,env:Record<string,string|undefined>=process.env){let pub=false;try{pub=new URL(env.BLUE_STUDIO_SITE_URL||'').protocol==='https:';}catch{}return !pub&&!exposed(env)&&/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host??'');}
export function budgetMicros(){const value=process.env.BLUE_STUDIO_BUDGET_USD??process.env.BLUEBLOOM_BUDGET_USD;const n=value===undefined?5:Number(value);return Number.isFinite(n)&&n>=0?Math.floor(Math.min(5,n)*1_000_000):0;}
export function configured(){return Boolean(process.env.VENICE_API_KEY);}
