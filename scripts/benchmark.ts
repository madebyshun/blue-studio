import {DatabaseSync} from 'node:sqlite';
import {performance} from 'node:perf_hooks';
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE assets(id INTEGER PRIMARY KEY,project_id TEXT,owner TEXT,payload TEXT)');
const insert=db.prepare('INSERT INTO assets VALUES(?,?,?,?)');db.exec('BEGIN');
for(let i=0;i<100_000;i++)insert.run(i,'project-'+(i%10_000),'owner-'+(i%100),'{}');db.exec('COMMIT');
function measure(){const query=db.prepare('SELECT payload FROM assets WHERE project_id=? AND owner=?');for(let i=0;i<10;i++)query.all('project-17','owner-17');const samples=[];for(let i=0;i<200;i++){const start=performance.now();const rows=query.all('project-17','owner-17');if(rows.length!==10)throw new Error('Incorrect benchmark output');samples.push(performance.now()-start);}samples.sort((a,b)=>a-b);return {medianMs:samples[100],p95Ms:samples[190]};}
const baseline=measure();db.exec('CREATE INDEX project_assets ON assets(project_id,owner)');const indexed=measure();console.log(JSON.stringify({fixtureRows:100000,iterations:200,query:'project-owned asset lookup',baseline,indexed,medianSpeedup:baseline.medianMs/indexed.medianMs,note:'Synthetic in-memory query benchmark; not end-to-end app speed'},null,2));db.close();
