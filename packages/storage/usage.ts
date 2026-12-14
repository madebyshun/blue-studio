import type {Store} from './db';
import {now} from './db';

// What Blew has run on Venice: one row per finished call. Counts and model names only.
// Prompts, pictures and replies are never written here.
export type UsageKind='text'|'image'|'edit'|'upscale'|'cutout'|'video';
export type Usage={kind:UsageKind;purpose:string;model:string;owner?:string;inputTokens?:number;outputTokens?:number;units?:number;micros?:number};
const ready=new WeakSet<Store>();
function table(s:Store){
  if(!ready.has(s)){
    s.db.exec('CREATE TABLE IF NOT EXISTS venice_usage(id INTEGER PRIMARY KEY AUTOINCREMENT,at TEXT NOT NULL,kind TEXT NOT NULL,purpose TEXT NOT NULL,model TEXT NOT NULL,owner TEXT NOT NULL,input_tokens INTEGER NOT NULL,output_tokens INTEGER NOT NULL,units INTEGER NOT NULL,micros INTEGER NOT NULL)');
    // Work finished before this count existed is carried over once from the job list. Its token counts were never recorded, so they stay at zero.
    if(!Number((s.db.prepare('SELECT COUNT(*) n FROM venice_usage').get() as {n:number}).n)){
      const done=s.db.prepare("SELECT kind,model,owner,params,cap,updated FROM jobs WHERE state='ready' AND kind IN('image','edit','video','chat','directions','storyboard') ORDER BY updated").all() as {kind:string;model:string;owner:string;params:string;cap:number;updated:string}[];
      const add=s.db.prepare('INSERT INTO venice_usage(at,kind,purpose,model,owner,input_tokens,output_tokens,units,micros) VALUES(?,?,?,?,?,0,0,?,?)');
      for(const j of done){
        let units=1;
        try{const v=JSON.parse(j.params).variants;if(j.kind==='image'&&Number.isInteger(v)&&v>1&&v<=4)units=v;}catch{}
        add.run(j.updated,['image','edit','video'].includes(j.kind)?j.kind:'text',j.kind,j.model,j.owner,units,j.cap);
      }
    }
    ready.add(s);
  }
  return s.db;
}
const whole=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0?Math.min(Math.round(n),1e12):0;
export function recordUsage(s:Store,u:Usage){
  table(s).prepare('INSERT INTO venice_usage(at,kind,purpose,model,owner,input_tokens,output_tokens,units,micros) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(now(),u.kind,u.purpose.slice(0,40),u.model.slice(0,80),(u.owner??'platform').slice(0,64),whole(u.inputTokens),whole(u.outputTokens),whole(u.units),whole(u.micros));
}
export type Totals={calls:number;tokens:number;inputTokens:number;outputTokens:number;images:number;edits:number;upscales:number;cutouts:number;videos:number;models:number;since:string|null};
/** Everything counted so far. Safe to show in public: it holds no account, prompt or file. */
export function usageTotals(s:Store):Totals{
  const r=table(s).prepare("SELECT COUNT(*) calls,COALESCE(SUM(input_tokens),0) i,COALESCE(SUM(output_tokens),0) o,COALESCE(SUM(CASE WHEN kind='image' THEN units END),0) images,COALESCE(SUM(CASE WHEN kind='edit' THEN units END),0) edits,COALESCE(SUM(CASE WHEN kind='upscale' THEN units END),0) upscales,COALESCE(SUM(CASE WHEN kind='cutout' THEN units END),0) cutouts,COALESCE(SUM(CASE WHEN kind='video' THEN units END),0) videos,COUNT(DISTINCT model) models,MIN(at) since FROM venice_usage").get() as Record<string,number|string|null>;
  return {calls:Number(r.calls),tokens:Number(r.i)+Number(r.o),inputTokens:Number(r.i),outputTokens:Number(r.o),images:Number(r.images),edits:Number(r.edits),upscales:Number(r.upscales),cutouts:Number(r.cutouts),videos:Number(r.videos),models:Number(r.models),since:(r.since as string|null)??null};
}
export type Day={day:string;calls:number;tokens:number;images:number;edits:number;upscales:number;cutouts:number;videos:number};
/** Counts per UTC day, oldest first, with empty days filled in so a chart has no gaps. */
export function usageByDay(s:Store,days=14,today=new Date()):Day[]{
  const from=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()-(days-1)));
  const rows=table(s).prepare("SELECT substr(at,1,10) day,COUNT(*) calls,COALESCE(SUM(input_tokens+output_tokens),0) tokens,COALESCE(SUM(CASE WHEN kind='image' THEN units END),0) images,COALESCE(SUM(CASE WHEN kind='edit' THEN units END),0) edits,COALESCE(SUM(CASE WHEN kind='upscale' THEN units END),0) upscales,COALESCE(SUM(CASE WHEN kind='cutout' THEN units END),0) cutouts,COALESCE(SUM(CASE WHEN kind='video' THEN units END),0) videos FROM venice_usage WHERE at>=? GROUP BY day").all(from.toISOString()) as Record<string,number|string>[];
  const byDay=new Map(rows.map(r=>[String(r.day),r]));
  return Array.from({length:days},(_,i)=>{
    const day=new Date(from.getTime()+i*86_400_000).toISOString().slice(0,10),r=byDay.get(day);
    return {day,calls:Number(r?.calls??0),tokens:Number(r?.tokens??0),images:Number(r?.images??0),edits:Number(r?.edits??0),upscales:Number(r?.upscales??0),cutouts:Number(r?.cutouts??0),videos:Number(r?.videos??0)};
  });
}
export type ByModel={model:string;kind:UsageKind;calls:number;units:number;tokens:number};
/** What each model has been used for, most used first. Model ids are Venice's public ids. */
export function usageByModel(s:Store):ByModel[]{
  return (table(s).prepare('SELECT model,kind,COUNT(*) calls,COALESCE(SUM(units),0) units,COALESCE(SUM(input_tokens+output_tokens),0) tokens FROM venice_usage GROUP BY model,kind ORDER BY calls DESC,model').all() as Record<string,number|string>[])
    .map(r=>({model:String(r.model),kind:String(r.kind) as UsageKind,calls:Number(r.calls),units:Number(r.units),tokens:Number(r.tokens)}));
}
/** Calls and reserved cost since a moment, for one owner or for everyone. */
export function usageSince(s:Store,since:string,q:{owner?:string;kind?:UsageKind;purpose?:string}={}){
  const r=table(s).prepare('SELECT COUNT(*) calls,COALESCE(SUM(micros),0) micros FROM venice_usage WHERE at>=? AND (? IS NULL OR owner=?) AND (? IS NULL OR kind=?) AND (? IS NULL OR purpose=?)')
    .get(since,q.owner??null,q.owner??null,q.kind??null,q.kind??null,q.purpose??null,q.purpose??null) as {calls:number;micros:number};
  return {calls:Number(r.calls),micros:Number(r.micros)};
}
