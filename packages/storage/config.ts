import fs from 'node:fs';
import path from 'node:path';
export function rootDir(){let dir=process.cwd();for(let i=0;i<5;i++){if(fs.existsSync(path.join(dir,'backlog.csv'))&&fs.existsSync(path.join(dir,'AGENTS.md')))return dir;dir=path.dirname(dir);}return process.cwd();}
const env=path.join(rootDir(),'.env.local');
if(fs.existsSync(env)){try{process.loadEnvFile(env);}catch{throw new Error('Blue Studio environment could not be loaded');}}
export const DATA=process.env.BLUE_STUDIO_DATA_DIR||process.env.BLUEBLOOM_DATA_DIR||path.join(rootDir(),'.bluebloom');
export function budgetMicros(){const value=process.env.BLUE_STUDIO_BUDGET_USD??process.env.BLUEBLOOM_BUDGET_USD;const n=value===undefined?5:Number(value);return Number.isFinite(n)&&n>=0?Math.floor(Math.min(5,n)*1_000_000):0;}
export function configured(){return Boolean(process.env.VENICE_API_KEY);}
