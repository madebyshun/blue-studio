import {NextResponse} from 'next/server';
import {configured,budgetMicros} from '../../../../../../../packages/storage/config';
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
      studio:'Blue Studio',
      domain:'tryblue.studio',
      environment:auth.productionReady&&storage.productionReady?'production':'local-alpha',
      venice:{configured:veniceConfigured,budgetCeilingUsd:budgetMicros()/1e6},
      gates:{
        auth,
        storage,
        billing,
        agentNative:{llmsTxt:'/llms.txt',skillMd:'/SKILL.md',tasteApi:'/api/v1/taste',mcpEndpoint:'/api/v1/mcp',ready:true},
        creativeKit:{route:'/tools',clientSideOnly:true,ready:true}
      }
    },
    {headers:{'Cache-Control':'no-store'}}
  );
}
