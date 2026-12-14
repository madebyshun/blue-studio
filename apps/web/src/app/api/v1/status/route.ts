import {settings} from '../../../../../../../packages/agents/checkout';
import {NextResponse} from 'next/server';
import {configured,budgetMicros} from '../../../../../../../packages/storage/config';
import {store} from '../../../../../../../packages/storage/db';
import {usageTotals} from '../../../../../../../packages/storage/usage';
import {getAuthStatus} from '../../../../../../../packages/platform/auth';
import {getStorageStatus} from '../../../../../../../packages/platform/storage';
import {getBillingStatus} from '../../../../../../../packages/platform/billing';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(){
  const auth=getAuthStatus();
  const storage=getStorageStatus();
  const billing=getBillingStatus();
  const veniceConfigured=configured();
  return NextResponse.json(
    {
      studio:'Blew',
      domain:'tryblue.studio',
      environment:auth.productionReady&&storage.productionReady?'production':'local-alpha',
      // Counts of finished calls on this server. No account, prompt or file is in them.
      venice:{configured:veniceConfigured,budgetCeilingUsd:budgetMicros()/1e6,usage:usageTotals(store())},
      gates:{
        auth,
        storage,
        billing:{...billing,baseX402Ready:false},
        socialPack:{preview:'/agents',checkout:'/api/v1/pack',network:'base-sepolia',configured:Boolean(settings()),livePayments:false},
        agentNative:{llmsTxt:'/llms.txt',skillMd:'/SKILL.md',tasteApi:'/api/v1/taste',mcpEndpoint:'/api/v1/mcp',ready:true},
        creativeKit:{route:'/tools',clientSideOnly:true,ready:true}
      }
    },
    {headers:{'Cache-Control':'no-store'}}
  );
}
