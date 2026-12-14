// The list of people who registered while Blew was register-first.
//   npm run waitlist                                   how many are waiting and how many were let in
//   npm run waitlist -- grant --credits 100 --people 50            give 100 credits to the 50 who waited longest
//   npm run waitlist -- grant --credits 100 --people 50 --notify   the same, and email each of them once
// Credits are a promise to pay Venice: 100 credits is up to 1 USD a person. The shared budget still stops everyone together.
import {accounts,mailReady,publicOrigin,sendReady} from '../packages/platform/site';
import {budgetMicros} from '../packages/storage/config';

async function main(){
  const args=process.argv.slice(2),num=(flag:string)=>{const i=args.indexOf(flag);return i<0?NaN:Number(args[i+1]);};
  const db=accounts(),before=await db.line();
  if(args[0]!=='grant'){
    console.log(`${before.waiting} waiting, ${before.granted} let in.`);
    if(before.waiting)console.log('Let people in with: npm run waitlist -- grant --credits 100 --people 50');
    return;
  }
  const credits=num('--credits'),people=num('--people'),notify=args.includes('--notify'),origin=publicOrigin();
  if(notify&&(!mailReady()||!origin))throw new Error('--notify needs BLUE_STUDIO_SITE_URL, BLUE_STUDIO_RESEND_KEY and BLUE_STUDIO_MAIL_FROM. Nothing was granted.');
  const let_in=await db.grant(credits,people);
  console.log(`${let_in.length===1?'1 person now has':let_in.length+' people now have'} ${credits} credits${let_in.length===1?'':' each'}: up to ${(let_in.length*credits/100).toFixed(2)} USD of Venice’s price. The shared budget is ${(budgetMicros()/1e6).toFixed(2)} USD.`);
  if(notify){
    let sent=0;const failed:string[]=[];
    for(const a of let_in){try{await sendReady(a.email,credits,origin!);sent++;}catch{failed.push(a.email);}}
    console.log(`${sent} emails sent.`);
    if(failed.length)console.log(`These could not be reached, and still have their credits:\n${failed.join('\n')}`);
  }
  const after=await db.line();
  console.log(`${after.waiting} still waiting, ${after.granted} let in.`);
}
main().catch(e=>{console.error((e as Error).message);process.exit(1);});
