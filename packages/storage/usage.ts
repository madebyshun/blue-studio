import type {Store} from './db';
import {now} from './db';

// What Blew has run on Venice: one row per finished call. Counts and model names only.
// Prompts, pictures and replies are never written here.
export type UsageKind='text'|'image'|'edit'|'upscale'|'cutout'|'video';
export type Usage={kind:UsageKind;purpose:string;model:string;owner?:string;inputTokens?:number;outputTokens?:number;units?:number;micros?:number};
// The table is in packages/storage/schema.ts.
const whole=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0?Math.min(Math.round(n),1e12):0;
export async function recordUsage(s:Store,u:Usage){
  await s.db.run('INSERT INTO venice_usage(at,kind,purpose,model,owner,input_tokens,output_tokens,units,micros) VALUES(?,?,?,?,?,?,?,?,?)',
    now(),u.kind,u.purpose.slice(0,40),u.model.slice(0,80),(u.owner??'platform').slice(0,64),whole(u.inputTokens),whole(u.outputTokens),whole(u.units),whole(u.micros));
}
export type Totals={calls:number;tokens:number;inputTokens:number;outputTokens:number;images:number;edits:number;upscales:number;cutouts:number;videos:number;models:number;since:string|null};
/** Everything counted so far. Safe to show in public: it holds no account, prompt or file. */
export async function usageTotals(s:Store):Promise<Totals>{
  const r=(await s.db.get("SELECT COUNT(*) calls,COALESCE(SUM(input_tokens),0) i,COALESCE(SUM(output_tokens),0) o,COALESCE(SUM(CASE WHEN kind='image' THEN units END),0) images,COALESCE(SUM(CASE WHEN kind='edit' THEN units END),0) edits,COALESCE(SUM(CASE WHEN kind='upscale' THEN units END),0) upscales,COALESCE(SUM(CASE WHEN kind='cutout' THEN units END),0) cutouts,COALESCE(SUM(CASE WHEN kind='video' THEN units END),0) videos,COUNT(DISTINCT model) models,MIN(at) since FROM venice_usage"))! as Record<string,number|string|null>;
  return {calls:Number(r.calls),tokens:Number(r.i)+Number(r.o),inputTokens:Number(r.i),outputTokens:Number(r.o),images:Number(r.images),edits:Number(r.edits),upscales:Number(r.upscales),cutouts:Number(r.cutouts),videos:Number(r.videos),models:Number(r.models),since:(r.since as string|null)??null};
}
export type Day={day:string;calls:number;tokens:number;images:number;edits:number;upscales:number;cutouts:number;videos:number};
/** Counts per UTC day, oldest first, with empty days filled in so a chart has no gaps. */
export async function usageByDay(s:Store,days=14,today=new Date()):Promise<Day[]>{
  const from=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()-(days-1)));
  const rows=await s.db.all("SELECT substr(at,1,10) AS day,COUNT(*) calls,COALESCE(SUM(input_tokens+output_tokens),0) tokens,COALESCE(SUM(CASE WHEN kind='image' THEN units END),0) images,COALESCE(SUM(CASE WHEN kind='edit' THEN units END),0) edits,COALESCE(SUM(CASE WHEN kind='upscale' THEN units END),0) upscales,COALESCE(SUM(CASE WHEN kind='cutout' THEN units END),0) cutouts,COALESCE(SUM(CASE WHEN kind='video' THEN units END),0) videos FROM venice_usage WHERE at>=? GROUP BY 1",from.toISOString()) as Record<string,number|string>[];
  const byDay=new Map(rows.map(r=>[String(r.day),r]));
  return Array.from({length:days},(_,i)=>{
    const day=new Date(from.getTime()+i*86_400_000).toISOString().slice(0,10),r=byDay.get(day);
    return {day,calls:Number(r?.calls??0),tokens:Number(r?.tokens??0),images:Number(r?.images??0),edits:Number(r?.edits??0),upscales:Number(r?.upscales??0),cutouts:Number(r?.cutouts??0),videos:Number(r?.videos??0)};
  });
}
export type ByModel={model:string;kind:UsageKind;calls:number;units:number;tokens:number};
/** What each model has been used for, most used first. Model ids are Venice's public ids. */
export async function usageByModel(s:Store):Promise<ByModel[]>{
  return (await s.db.all('SELECT model,kind,COUNT(*) calls,COALESCE(SUM(units),0) units,COALESCE(SUM(input_tokens+output_tokens),0) tokens FROM venice_usage GROUP BY model,kind ORDER BY calls DESC,model') as Record<string,number|string>[])
    .map(r=>({model:String(r.model),kind:String(r.kind) as UsageKind,calls:Number(r.calls),units:Number(r.units),tokens:Number(r.tokens)}));
}
/** Calls and reserved cost since a moment, for one owner or for everyone. */
export async function usageSince(s:Store,since:string,q:{owner?:string;kind?:UsageKind;purpose?:string}={}){
  const r=(await s.db.get('SELECT COUNT(*) calls,COALESCE(SUM(micros),0) micros FROM venice_usage WHERE at>=? AND (?::text IS NULL OR owner=?) AND (?::text IS NULL OR kind=?) AND (?::text IS NULL OR purpose=?)',
    since,q.owner??null,q.owner??null,q.kind??null,q.kind??null,q.purpose??null,q.purpose??null))! as {calls:number;micros:number};
  return {calls:Number(r.calls),micros:Number(r.micros)};
}
