import {NextResponse} from 'next/server';
import {STUDIO_FORMATS,TASTE_PRESETS} from '../../../../../../../packages/domain/taste';

export const runtime='nodejs';

export async function GET(){
  return NextResponse.json(
    {
      studio:'Blue Studio',
      domain:'tryblue.studio',
      formats:STUDIO_FORMATS,
      tastePresets:TASTE_PRESETS,
      mcpEndpoint:'/api/v1/mcp',
      llmsTxt:'/llms.txt',
      skillMd:'/SKILL.md'
    },
    {
      headers:{
        'Access-Control-Allow-Origin':'*',
        'Cache-Control':'public, max-age=300'
      }
    }
  );
}
