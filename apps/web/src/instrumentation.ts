// Runs once when the site's server starts.
// On this computer the local database can be opened by one process only, so the site runs the worker inside itself.
// On a server (DATABASE_URL set) the worker is a process of its own: `apps/worker/index.ts`, a Vercel Daemon on Vercel.
export async function register(){
  if(process.env.NEXT_RUNTIME!=='nodejs')return;
  const {databaseUrl}=await import('../../../packages/storage/sql');
  if(databaseUrl()||process.env.VERCEL||process.env.BLUE_STUDIO_WORKER==='off')return;
  const once=globalThis as {blewWorker?:AbortController};
  if(once.blewWorker)return;
  once.blewWorker=new AbortController();
  const {runWorker}=await import('../../worker/run');
  void runWorker({signal:once.blewWorker.signal}).catch(e=>console.error('Blew worker stopped:',e instanceof Error?e.message:e));
}
