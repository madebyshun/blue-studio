import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const children=[];let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;for(const child of children)child.kill('SIGTERM');process.exitCode=code;}
// On this computer the site answers on 127.0.0.1:3107 only. A server sets BLUE_STUDIO_HOST=0.0.0.0, and PORT if its host asks for one.
const host=process.env.BLUE_STUDIO_HOST||'127.0.0.1',port=/^\d{2,5}$/.test(process.env.PORT||'')?process.env.PORT:'3107';
// With a server database the worker is a process of its own. Without one, the site runs the worker inside itself,
// because the local database can be opened by one process only.
const server=!!(process.env.DATABASE_URL||process.env.POSTGRES_URL);
for(const args of [['node_modules/next/dist/bin/next',process.argv.includes('--built')?'start':'dev','apps/web','--hostname',host,'--port',port],...(server?[['--import','tsx','apps/worker/index.ts']]:[])]){const child=spawn(process.execPath,args,{stdio:'inherit',env:process.env});children.push(child);child.on('error',()=>stop(1));child.on('exit',code=>stop(code||0));}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
console.log(`Blew: http://${host}:${port} — close this window or press Ctrl+C to stop.`);
