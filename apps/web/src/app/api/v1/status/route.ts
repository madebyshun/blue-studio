import {NextResponse} from 'next/server';
import {configured,budgetMicros} from '../../../../../../../packages/storage/config';
import {store} from '../../../../../../../packages/storage/db';
import {usageTotals} from '../../../../../../../packages/storage/usage';
import {earlyAccess} from '../../../../../../../packages/platform/accounts';
import {MCP_PATH,mailReady,publicOrigin} from '../../../../../../../packages/platform/site';

export const runtime='nodejs';
export const dynamic='force-dynamic';

// What is switched on right now, and nothing that is only planned: no plans, prices or payment methods.
export async function GET(){
  const pub=!!publicOrigin();
  return NextResponse.json(
    {
      studio:'Blew',
      // Counts of finished calls on this server. No account, prompt or file is in them.
      venice:{configured:configured(),budgetCeilingUsd:budgetMicros()/1e6,usage:await usageTotals(store()).catch(()=>null)},
      // On a public address sign-in needs a mail service; on this computer the code is shown on the page.
      signIn:{open:!pub||mailReady(),earlyAccess:earlyAccess()},
      mcp:MCP_PATH
    },
    {headers:{'Cache-Control':'no-store'}}
  );
}
