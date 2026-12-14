import { z } from 'zod';
export const idSchema=z.string().regex(/^[a-f0-9]{32}$/);
export const briefSchema=z.object({
  title:z.string().trim().min(1).max(80),
  brief:z.string().trim().max(6000),
  audience:z.string().max(300).default('Founders and creators'),
  tone:z.string().max(200).default('Confident, fresh, considered'),
  colors:z.string().max(150).default('#0047FF, #DCE7FF, #F8FAFC'),
  format:z.enum(['1:1','9:16','16:9']).default('1:1')
});
export type Brief=z.infer<typeof briefSchema>;
export type Direction={id:string;name:string;description:string;prompt:string;palette:string[]};
export type Shot={id:string;title:string;prompt:string;duration:number;assetId?:string;endAssetId?:string;caption:string};
export type Message={id:string;role:'user'|'assistant';content:string;createdAt:string;actions?:import('./chat-actions').ChatAction[]};
export type Project={id:string;owner:string;createdAt:string;updatedAt:string;title:string;brief:string;audience:string;tone:string;colors:string;format:'1:1'|'9:16'|'16:9';directions:Direction[];shots:Shot[];messages:Message[];sample:boolean};
export type Asset={id:string;projectId:string;owner:string;parentId:string|null;kind:'image'|'video';filename:string;mime:string;label:string;createdAt:string;sample:boolean;prompt:string;model:string;jobId?:string};
export type Kind='chat'|'directions'|'storyboard'|'image'|'edit'|'upscale'|'cutout'|'video'|'render';
export type JobState='queued'|'submitting'|'processing'|'ready'|'failed'|'unknown';
export type Job={id:string;owner:string;projectId:string;kind:Kind;model:string;state:JobState;params:Record<string,unknown>;capMicros:number;providerId:string|null;result:string|null;error:string|null;createdAt:string;updatedAt:string};
export const actionSchema=z.object({
  projectId:idSchema,
  kind:z.enum(['chat','directions','storyboard','image','edit','video','render']),
  prompt:z.string().max(6000).default(''),
  assetId:idSchema.optional(),
  endAssetId:idSchema.optional(),
  shotId:z.string().max(80).optional(),
  model:z.string().max(150).optional(),
  variants:z.number().int().min(1).max(4).default(1),
  tastePreset:z.string().max(60).optional(),
  studioMode:z.string().max(40).optional()
});
export type Action=z.infer<typeof actionSchema>;
export const micros=(usd:number)=>Math.ceil(usd*1_000_000);
export const dollars=(v:number)=>v/1_000_000;
export function safePrice(value:unknown):number|null {const n=typeof value==='number'?value:typeof value==='string'?Number(value):NaN;return Number.isFinite(n)&&n>0?n:null;}
