// Copies everything from the older database file (SQLite) into the Postgres database Blew uses now.
// Run it once, with the site stopped:   npm run db:import
// It reads .bluebloom/workspace.sqlite (or the file you name) and writes to DATABASE_URL when that is set,
// otherwise to the local Postgres in the data folder. The ledger comes along, so the budget cap keeps counting
// from where it was. It refuses to run twice.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {DATA} from '../packages/storage/config';
import {TABLES} from '../packages/storage/schema';
import {databaseUrl,openDb,type Db} from '../packages/storage/sql';

export async function importSqlite(file:string,to:Db){
  const from=new DatabaseSync(file,{readOnly:true});
  const have=new Set((from.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]).map(r=>r.name));
  const already=Number((await to.get<{n:number}>('SELECT (SELECT COUNT(*) FROM ledger)+(SELECT COUNT(*) FROM accounts) AS n'))!.n);
  if(already)throw new Error('The new database already holds accounts or a ledger. Nothing was copied.');
  const copied:Record<string,number>={};
  await to.tx(async()=>{
    for(const table of TABLES){
      if(!have.has(table))continue;
      const rows=from.prepare(`SELECT * FROM ${table}`).all() as Record<string,unknown>[];
      for(const row of rows){
        const cols=Object.keys(row);
        // BigInt and Buffer never appear in these tables; a number stays a number.
        await to.run(`INSERT INTO ${table}(${cols.join(',')}) VALUES(${cols.map(()=>'?').join(',')}) ON CONFLICT DO NOTHING`,...cols.map(c=>row[c]));
      }
      copied[table]=rows.length;
    }
    // New usage rows continue after the copied ones.
    await to.run("SELECT setval(pg_get_serial_sequence('venice_usage','id'),GREATEST((SELECT COALESCE(MAX(id),0) FROM venice_usage),1))");
  });
  from.close();
  return copied;
}

if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){
  const file=path.resolve(process.argv[2]??path.join(DATA,'workspace.sqlite'));
  if(!fs.existsSync(file)){console.error('No database file at '+file);process.exit(1);}
  const db=openDb();
  try{
    const copied=await importSqlite(file,db);
    console.log(`Copied from ${file} to ${databaseUrl()?'the server database':'the local database'}:`);
    for(const [t,n] of Object.entries(copied))if(n)console.log(`  ${t}: ${n}`);
    const reserved=Number((await db.get<{v:number}>("SELECT COALESCE(SUM(reserved),0) AS v FROM ledger WHERE state!='released'"))!.v);
    console.log(`Ledger carried over: ${(reserved/1e6).toFixed(4)} USD counted against the cap.`);
  }catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}
  finally{await db.close();}
}
