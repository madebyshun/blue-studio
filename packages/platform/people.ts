import {z} from 'zod';
import {budgetMicros} from '../storage/config';
import type {Store} from '../storage/db';
import {CREDIT_MICROS,OAuthError,type Accounts} from './accounts';

// Letting people in from the list, for the operator's own page. It takes two steps: see exactly who and how much, then say yes to that list.
// The second step names the people, not a number, so a double press or a lost reply never lets in anyone else or pays anyone twice.
export const MOST=50; // people in one go: each may get an email, and a free mail plan sends about a hundred a day
const credits=z.number().int().min(1).max(500);
export const lookInput=z.union([z.strictObject({email:z.string().max(200),credits}),z.strictObject({next:z.number().int().min(1).max(MOST),credits})]);
export const letInInput=z.strictObject({ids:z.array(z.string().regex(/^acct_[0-9a-f]{32}$/)).min(1).max(MOST),credits,notify:z.boolean()});
const usd=(micros:number)=>Math.round(micros/10_000)/100;

/** cap: the most this server may spend at Venice. used: spent or set aside so far, beyond what people paid for. unused: credits people hold. All in USD. */
export async function money(a:Accounts,s:Store){return {cap:usd(budgetMicros()),used:usd(await s.exposureMicros()),unused:usd(await a.unusedMicros())};}

export async function look(a:Accounts,s:Store,q:z.output<typeof lookInput>){
  let people:{id:string;email:string}[];
  if('email' in q){
    const found=await a.find(q.email);
    if(!found)throw new OAuthError('not_listed','No one with that email is on the list. They can join it on the Create page.',404);
    if(!found.waiting)throw new OAuthError('already_in','That person is already in.',409);
    people=[found];
  }else{
    people=await a.next(q.next);
    if(!people.length)throw new OAuthError('nobody','Nobody is waiting.',409);
  }
  const m=await money(a,s),most=usd(people.length*q.credits*CREDIT_MICROS);
  // A warning, not a stop: the cap itself still stops every run that would pass it.
  return {people:people.map(p=>({id:p.id,email:p.email})),credits:q.credits,most,left:Math.max(0,usd((m.cap-m.used)*1_000_000)),over:m.used+m.unused+most>m.cap};
}

export async function letIn(a:Accounts,q:z.output<typeof letInInput>,tell?:(email:string,credits:number)=>Promise<void>,gap=600,within=80_000){
  const done=await a.letIn(q.ids,q.credits),failed:string[]=[];let sent=0;
  // One after another, under two a second: a mail service refuses a burst. A failed email never takes the credits back.
  // The server cuts a request off after two minutes, so emails stop before that and the rest are named as not sent.
  if(q.notify&&tell){
    const stop=Date.now()+within;
    for(const [i,p] of done.entries()){
      if(Date.now()>stop){failed.push(p.email);continue;}
      if(i)await new Promise(r=>setTimeout(r,gap));
      try{await tell(p.email,q.credits);sent++;}catch{failed.push(p.email);}
    }
  }
  return {people:done.map(p=>p.email),credits:q.credits,already:new Set(q.ids).size-done.length,sent,failed};
}
