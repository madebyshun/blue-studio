import type {Store} from './db';

// How many times each step of the way in happened, per UTC day. One number per day and step, nothing else:
// no address, no cookie, no account, no page. It cannot say who did what, or whether two steps were the same person.
// 'x' and 'ig' say that a visit came from a link on X or Instagram. They are visits too, so they are counted beside 'visit', not instead of it.
export const STEPS=['visit','x','ig','wall','post','draft','save','offer','join','ask','create'] as const;
export type Step=typeof STEPS[number];
/** Steps a page may report by itself. The others are counted by the server where they happen. */
export const PAGE_STEPS:readonly Step[]=['visit','x','ig','wall','post','save','offer'];
export const STEP_NAMES:Record<Step,string>={visit:'Opened Blew',x:'Came from X',ig:'Came from Instagram',wall:'Opened Inspiration',post:'Opened a post',draft:'Asked Venice to write',save:'Saved a graphic',offer:'Opened Create',join:'Joined the list or opened an account',ask:'Asked for a sign-in code',create:'Approved a picture or clip'};

// The table is in packages/storage/schema.ts.
const dayOf=(d:Date)=>d.toISOString().slice(0,10);
/** Adds one to today's count for a step. Never throws: counting must not break the thing being counted. */
export async function countStep(s:Store,step:Step,at=new Date()){
  if(!STEPS.includes(step))return;
  try{await s.db.run('INSERT INTO funnel VALUES(?,?,1) ON CONFLICT(day,step) DO UPDATE SET n=funnel.n+1',dayOf(at),step);}catch{}
}
export type FunnelDay={day:string}&Record<Step,number>;
/** Counts per UTC day, oldest first, with empty days filled in. */
export async function funnelByDay(s:Store,days=14,today=new Date()):Promise<FunnelDay[]>{
  const from=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()-(days-1)));
  const rows=await s.db.all<{day:string;step:string;n:number}>('SELECT day,step,n FROM funnel WHERE day>=?',dayOf(from));
  return Array.from({length:days},(_,i)=>{
    const day=dayOf(new Date(from.getTime()+i*86_400_000)),out={day} as FunnelDay;
    for(const step of STEPS)out[step]=Number(rows.find(r=>r.day===day&&r.step===step)?.n??0);
    return out;
  });
}
/** The same days added up. */
export function funnelTotals(days:FunnelDay[]):Record<Step,number>{
  const out={} as Record<Step,number>;
  for(const step of STEPS)out[step]=days.reduce((n,d)=>n+d[step],0);
  return out;
}
