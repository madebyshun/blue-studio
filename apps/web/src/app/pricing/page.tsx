import type {Metadata} from 'next';
import Link from 'next/link';
import {findInput,findModels,quotedCredits} from '../../../../../packages/agents/models';
import {earlyAccess,trialCredits} from '../../../../../packages/platform/accounts';
import {CREDITS_PER_USD,PACKS,methods,open} from '../../../../../packages/platform/payments';
import {cutoutModel} from '../../../../../packages/venice/client';
import AgentNav,{AgentFoot} from '../../components/AgentNav';
import Packs,{type Run} from './Packs';

export const metadata:Metadata={
  title:'Pricing — Blew',
  description:`Posts, logos and brand kits are free. Pictures, edits and clips use credits: 1 USD buys ${CREDITS_PER_USD}, with no subscription, and you see the price before anything runs.`
};
export const dynamic='force-dynamic';
const TASKS=['image','edit','video','upscale'] as const;
const WHAT:Record<typeof TASKS[number],[one:string,many:string]>={image:['Picture','pictures'],edit:['Edit','edits'],video:['Clip, 5 seconds','clips'],upscale:['Enlarge, twice as large','pictures']};
// Venice prices a clip when it is asked for and lists nothing for it. This is what a run of this model was quoted at on this server, the same number the Create page shows.
const CLIP:Record<string,number>={'kling-v3-turbo-standard-image-to-video':65.1};

export default async function Page(){
  // Prices are read from Venice's catalog for the models switched on here. If it does not answer, the packs stay and the list is left out, never guessed.
  const found=await Promise.race([findModels(findInput.parse({runs_here:true,limit:25})).catch(()=>undefined),new Promise<undefined>(r=>setTimeout(r,4000))]);
  const cut=cutoutModel(),pay=methods(),selling=open(pay),early=earlyAccess(),trial=trialCredits();
  const runs:Run[]=TASKS.flatMap(task=>(found?.models??[]).filter(m=>m.task===task).flatMap(m=>{
    const credits=quotedCredits(m.price)??CLIP[m.id];
    return credits===undefined?[]:[{id:task+m.id,what:WHAT[task][0],many:WHAT[task][1],model:m.name,credits,about:task==='video'}];
  }).sort((a,b)=>a.credits-b.credits));
  if(found&&cut)runs.push({id:'cutout',what:'Cut out',many:'cut-outs',model:'Background remover',credits:quotedCredits({credits:cut.model_spec!.pricing!.cutout.usd*100})!,about:false});
  const ways=[pay.usdc&&`in USDC on ${pay.usdc.network}`,pay.card&&'by card through Polar'].filter(Boolean).join(' or ');
  const FAQ:[string,string][]=[
    ['What is a credit worth?',`You pay ${100/CREDITS_PER_USD} US cents for a credit, and it covers one US cent of Venice’s price. The rest pays for running Blew and for payment fees.`],
    ['Is there a subscription?','No. You buy a pack once, and nothing renews on its own.'],
    ['Do credits expire?','No. They stay in your account until you use them or delete the account.'],
    ['What happens when a run fails?','If Venice refuses a request, its credits come back. If the outcome is unclear, they stay set aside until it is checked, and the work is not started a second time.'],
    ['Can a price change?','Venice sets the price of each model and can change it. The quote you see before a run is the most that run can use.'],
    ['Does my assistant pay the same?','Yes. Claude, ChatGPT, Codex and Cursor use the same credits, get the same quote and need your yes before anything runs.'],
    selling?['How can I pay?',`${ways[0].toUpperCase()+ways.slice(1)}. ${[pay.usdc&&'With USDC you pay from your own wallet, which shows the amount before you agree. Blew never asks for your keys.',pay.card&&'With a card, Polar takes the payment and is the name on your receipt. Card details never reach Blew.'].filter(Boolean).join(' ')}`]
      :['How can I pay?','Buying is not open yet. It opens with USDC on Base, paid from your own wallet. Cards come later.'],
    ...(pay.card?[['Is tax included?','Not for cards. Where sales tax or VAT applies, Polar adds it at checkout, and you see the total before you pay.'] as [string,string]]:[]),
    ...(pay.usdc||!selling?[['What do I need to pay with USDC?','A wallet with USDC on Base and a little ETH on Base for the network fee. One USDC counts as one US dollar. The credits are added about ten seconds after you send it.'] as [string,string]]:[]),
    early?['Do I need to buy credits to start?','No. Create is opening in small groups, and the first credits come with your invitation.'+(selling?' If you buy a pack, Create opens for you at once.':'')]
      :['Do I need to buy credits to start?',trial>0?`No. A new account starts with ${trial} credits.`:'For pictures and clips, yes. Everything in the free list works without them.']
  ];
  return <main className="ag wall-page">
    <div className="wall-top"><AgentNav here="pricing"/></div>
    <div className="cl pr">
      <header className="pr-top"><h1>Posts are free. Pictures use credits.</h1>
        <p>Buy credits when you need them, with no subscription. You see what each run costs before it starts.</p></header>
      <Packs packs={PACKS} runs={runs} rate={CREDITS_PER_USD} selling={selling} ways={ways} early={early}/>
      <section className="cl-sec">
        <h2>What is free. <span>With or without an account.</span></h2>
        <div className="pr-free">
          <div><h3>Without an account</h3><ul>
            <li>Every post on <Link href="/inspiration">Inspiration</Link>, with a note on why it works</li>
            <li>Any of them remade with your name, color and logo</li>
            <li>A <Link href="/kit">brand kit</Link>: logo, profile picture and cover</li>
            <li>PNG files, and SVG files you can still edit</li>
          </ul></div>
          <div><h3>With a free account</h3><ul>
            <li>Blew inside Claude, ChatGPT, Codex or Cursor, through <Link href="/mcp">MCP</Link></li>
            <li>Posts and logos made by your assistant, saved in one place</li>
            <li>Keys for <Link href="/docs">your own code</Link></li>
            <li>The price of any run, before you own a single credit</li>
          </ul></div>
        </div>
      </section>
      <section className="wall-faq split"><h2>Questions about pricing.</h2><div>{FAQ.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    </div>
    <AgentFoot note="Models are served by Venice and made by different companies. Their prices are Venice’s and can change. Venice does not endorse Blew."/>
  </main>;
}
