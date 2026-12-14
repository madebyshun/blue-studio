import {AsyncLocalStorage} from 'node:async_hooks';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {DATA} from './config';
import {SCHEMA} from './schema';

// Blew's database is Postgres. On a server it is the one named in DATABASE_URL (Neon on Vercel).
// With no DATABASE_URL it is PGlite: real Postgres running inside this process, kept in the data folder.
// The rest of the code only sees the small Db interface below, written with ? placeholders.

export type Row=Record<string,unknown>;
export interface Db{
  /** The first row, or undefined. */
  get<T=Row>(sql:string,...params:unknown[]):Promise<T|undefined>;
  all<T=Row>(sql:string,...params:unknown[]):Promise<T[]>;
  /** For INSERT, UPDATE and DELETE. changes is the number of rows touched. */
  run(sql:string,...params:unknown[]):Promise<{changes:number}>;
  /**
   * Runs the work as one transaction and takes the single writer lock first, so two transactions never overlap.
   * That is the behaviour the money code was written for: check the budget, then reserve, with nothing in between.
   * Queries made inside the work, however deep, join the transaction. A transaction inside a transaction joins too.
   */
  tx<T>(work:()=>Promise<T>):Promise<T>;
  close():Promise<void>;
}

type Result={rows:Row[];count:number};
type Runner={query(sql:string,params:unknown[]):Promise<Result>;script(sql:string):Promise<void>};
type Driver={any:Runner;one<T>(work:(r:Runner)=>Promise<T>):Promise<T>;close():Promise<void>};

/** ? placeholders become $1, $2… Question marks inside quoted text are left alone. */
export function numbered(sql:string){
  let n=0,out='',quote='';
  for(const ch of sql){
    if(quote){if(ch===quote)quote='';out+=ch;}
    else if(ch==="'"||ch==='"'){quote=ch;out+=ch;}
    else out+=ch==='?'?'$'+(++n):ch;
  }
  return out;
}

const WRITER=74110,SETUP=74111;
// Changes whenever the list of tables changes, so a server knows whether its database is up to date.
const VERSION=createHash('sha256').update(SCHEMA).digest('hex').slice(0,16);
class Sql implements Db{
  private inside=new AsyncLocalStorage<Runner>();
  private ready:Promise<Driver>;
  constructor(open:()=>Promise<Driver>){
    this.ready=open().then(async d=>{
      // A server that finds the tables already made for this version of the schema goes straight on: one small query.
      const there=await d.any.query("SELECT to_regclass('blew_schema') IS NOT NULL AS there",[]).then(r=>r.rows[0]?.there===true,()=>false);
      const made=there&&await d.any.query('SELECT 1 FROM blew_schema WHERE hash=$1',[VERSION]).then(r=>r.rows.length>0,()=>false);
      if(made)return d;
      // Otherwise make them inside one transaction, under a lock, so two servers starting together do not collide.
      // The lock ends with the transaction, which is the only kind that is safe behind a connection pooler.
      await d.one(async r=>{
        await r.query('BEGIN',[]);
        try{
          await r.query('SELECT pg_advisory_xact_lock($1)',[SETUP]);
          await r.script(SCHEMA+'CREATE TABLE IF NOT EXISTS blew_schema(hash TEXT PRIMARY KEY);');
          await r.query('INSERT INTO blew_schema VALUES($1) ON CONFLICT DO NOTHING',[VERSION]);
          await r.query('COMMIT',[]);
        }catch(e){await r.query('ROLLBACK',[]).catch(()=>{});throw e;}
      });
      return d;
    });
    this.ready.catch(()=>{});
  }
  private async q(sql:string,params:unknown[]){const d=await this.ready;return (this.inside.getStore()??d.any).query(numbered(sql),params);}
  async get<T=Row>(sql:string,...params:unknown[]){return (await this.q(sql,params)).rows[0] as T|undefined;}
  async all<T=Row>(sql:string,...params:unknown[]){return (await this.q(sql,params)).rows as T[];}
  async run(sql:string,...params:unknown[]){return {changes:(await this.q(sql,params)).count};}
  async tx<T>(work:()=>Promise<T>):Promise<T>{
    if(this.inside.getStore())return work();
    const d=await this.ready;
    return d.one(async r=>{
      await r.query('BEGIN',[]);
      try{
        await r.query('SELECT pg_advisory_xact_lock($1)',[WRITER]);
        const v=await this.inside.run(r,work);
        await r.query('COMMIT',[]);
        return v;
      }catch(e){await r.query('ROLLBACK',[]).catch(()=>{});throw e;}
    });
  }
  async close(){await (await this.ready).close();}
}

// Postgres returns 64-bit and decimal numbers as text. Every such number in Blew fits a JavaScript number.
const NUMBERS=[20,1700];

async function remote(url:string):Promise<Driver>{
  const pg=(await import('pg')).default;
  for(const oid of NUMBERS)pg.types.setTypeParser(oid,Number);
  const pool=new pg.Pool({connectionString:url,max:Number(process.env.BLUE_STUDIO_DB_POOL)||5,idleTimeoutMillis:10_000,connectionTimeoutMillis:15_000});
  // A dropped idle connection must not take the process down.
  pool.on('error',()=>{});
  const wrap=(c:{query(text:string,values?:unknown[]):Promise<{rows:Row[];rowCount:number|null}>}):Runner=>({
    query:async(sql,params)=>{const r=await c.query(sql,params);return {rows:r.rows,count:r.rowCount??0};},
    script:async sql=>{await c.query(sql);}
  });
  return {any:wrap(pool),one:async work=>{const c=await pool.connect();try{return await work(wrap(c));}finally{c.release();}},close:()=>pool.end()};
}

type Lite={query(sql:string,params?:unknown[]):Promise<{rows:Row[];affectedRows?:number}>;exec(sql:string):Promise<unknown>;close():Promise<void>};
type Shared={pg:Lite;path?:string;queue:Promise<unknown>;users:number};
/** PGlite is one connection. Everything goes through one queue, and a transaction holds the queue until it ends. */
function local(shared:Shared,schema?:string):Driver{
  const lock=<T>(work:()=>Promise<T>)=>{const next=shared.queue.then(work,work);shared.queue=next.then(()=>{},()=>{});return next as Promise<T>;};
  const here=async()=>{if(schema!==undefined&&shared.path!==schema){await shared.pg.exec(`SET search_path TO ${schema}`);shared.path=schema;}};
  const raw:Runner={
    query:async(sql,params)=>{await here();const r=await shared.pg.query(sql,params);return {rows:r.rows,count:r.affectedRows??0};},
    script:async sql=>{await here();await shared.pg.exec(sql);}
  };
  shared.users++;
  return {any:{query:(s,p)=>lock(()=>raw.query(s,p)),script:s=>lock(()=>raw.script(s))},one:work=>lock(()=>work(raw)),
    // An in-memory database is one schema of a shared instance: closing it only drops that schema.
    close:async()=>{if(schema!==undefined){await lock(()=>shared.pg.exec(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)).catch(()=>{});return;}if(--shared.users<=0)await shared.pg.close();}};
}
async function lite(dataDir?:string):Promise<Shared>{
  const {PGlite}=await import('@electric-sql/pglite');
  const parsers=Object.fromEntries(NUMBERS.map(oid=>[oid,(v:string)=>Number(v)]));
  return {pg:await PGlite.create(dataDir?{dataDir,parsers}:{parsers}) as unknown as Lite,queue:Promise.resolve(),users:0};
}

/** The address of the server database, if one is set. Vercel's Neon integration names it DATABASE_URL. */
export const databaseUrl=(env:Record<string,string|undefined>=process.env)=>env.DATABASE_URL||env.POSTGRES_URL||undefined;

/** A Postgres server at this address. The site and the worker use it through openDb(); tests reach it directly. */
export const serverDb=(url:string):Db=>new Sql(()=>remote(url));
/** The database this process uses: the server one when DATABASE_URL is set, otherwise a local one in the data folder. */
export function openDb(env:Record<string,string|undefined>=process.env):Db{
  const url=databaseUrl(env);
  if(url)return serverDb(url);
  // Vercel has no disk to keep a local database on. Say so plainly instead of failing somewhere deeper.
  if(env.VERCEL)return new Sql(async()=>{throw new Error('Blew needs DATABASE_URL on Vercel: connect a Postgres database to the project.');});
  const dir=path.join(DATA,'pg');
  return new Sql(async()=>{fs.mkdirSync(DATA,{recursive:true,mode:0o700});return local(await lite(dir));});
}

let memory:Promise<Shared>|undefined,schemas=0;
const schemaOf=new WeakMap<Db,string>();
/**
 * A fresh, empty database that lives only in memory. Tests use one each; they share one PGlite and get a schema apiece.
 * Pass an earlier one to get a second, independent handle on the same data, the way two servers share one database.
 */
export function memoryDb(same?:Db):Db{
  const schema=(same&&schemaOf.get(same))??'t'+(++schemas),first=!same;
  const db=new Sql(async()=>{
    const shared=await (memory??=lite());
    if(first)await (shared.queue=shared.queue.then(()=>shared.pg.exec(`CREATE SCHEMA ${schema}`)));
    return local(shared,schema);
  });
  schemaOf.set(db,schema);
  return db;
}
