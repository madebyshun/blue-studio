import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const children=[];let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;for(const child of children)child.kill('SIGTERM');process.exitCode=code;}
for(const args of [['node_modules/next/dist/bin/next',process.argv.includes('--built')?'start':'dev','apps/web','--hostname','127.0.0.1','--port','3107'],['--import','tsx','apps/worker/index.ts']]){const child=spawn(process.execPath,args,{stdio:'inherit',env:process.env});children.push(child);child.on('error',()=>stop(1));child.on('exit',code=>stop(code||0));}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
console.log('Blew (tryblue.studio local alpha): http://127.0.0.1:3107 — close this window or press Ctrl+C to stop.');
