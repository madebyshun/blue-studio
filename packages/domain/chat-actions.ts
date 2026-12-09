import { z } from 'zod';
// Chat can propose next studio steps. Proposals are inert: each one still goes through quote → approve.
export const CHAT_ACTION_KINDS=['image','video','storyboard','directions'] as const;
export type ChatActionKind=typeof CHAT_ACTION_KINDS[number];
export type ChatAction={kind:ChatActionKind;label:string;prompt:string};
const actionSchema=z.object({kind:z.enum(CHAT_ACTION_KINDS),label:z.string().trim().min(1).max(60),prompt:z.string().trim().min(1).max(1200)});
const BLOCK=/```actions\s*([\s\S]*?)```\s*$/;
export const CHAT_ACTION_INSTRUCTION='When a concrete next step would help, end your reply with one fenced block labelled actions containing a JSON array of up to 3 objects {"kind":"image"|"video"|"storyboard"|"directions","label":"short button text","prompt":"ready-to-run generation prompt"}. Only propose; never say anything was generated. Omit the block when no action fits.';
/** Split model output into visible text and validated action proposals. Invalid blocks are dropped, never executed. */
export function parseChatActions(text:string):{content:string;actions:ChatAction[]}{
  const m=text.match(BLOCK);
  if(!m)return {content:text.trim(),actions:[]};
  const content=text.slice(0,m.index).trim();
  let raw:unknown;try{raw=JSON.parse(m[1]);}catch{return {content,actions:[]};}
  if(!Array.isArray(raw))return {content,actions:[]};
  const actions:ChatAction[]=[];
  for(const item of raw){const r=actionSchema.safeParse(item);if(r.success&&actions.length<3)actions.push(r.data);}
  return {content:content||'Here are suggested next steps.',actions};
}
