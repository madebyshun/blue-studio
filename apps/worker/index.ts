import {databaseUrl} from '../../packages/storage/sql';
import {runWorker} from './run';

// The worker as a process of its own: on a server, beside a database both it and the site can reach.
// On this computer, with no DATABASE_URL, the site runs the worker inside itself instead (apps/web/src/instrumentation.ts),
// because the local database can only be opened by one process.
if(!databaseUrl()){
  console.error('Blew worker: set DATABASE_URL to run the worker as its own process. Without it, `npm run studio` runs the worker inside the site.');
  process.exit(1);
}
const stop=new AbortController();
process.on('SIGINT',()=>stop.abort());
process.on('SIGTERM',()=>stop.abort());
// Rest three seconds between looks at an empty queue, and leave another worker's fresh submission alone for fifteen minutes.
await runWorker({signal:stop.signal,idleMs:Number(process.env.BLUE_STUDIO_WORKER_IDLE_MS)||3000,staleMs:15*60_000});
process.exit(0);
