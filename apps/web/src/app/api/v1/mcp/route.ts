import {NextRequest,NextResponse} from 'next/server';
import {STUDIO_FORMATS,TASTE_PRESETS,composeTasteDirective} from '../../../../../../../packages/domain/taste';
import {configured} from '../../../../../../../packages/storage/config';

export const runtime='nodejs';

const MCP_TOOLS=[
  {
    name:'list_taste_presets',
    description:'List all 5 Blue Studio formats and 16 curated Taste Presets with hex palettes and art-direction rules.',
    inputSchema:{type:'object',properties:{},additionalProperties:false}
  },
  {
    name:'compose_taste_prompt',
    description:'Compile a short creative idea with a Blue Studio Format and Taste Preset into a zero-slop art-direction prompt.',
    inputSchema:{
      type:'object',
      properties:{
        idea:{type:'string',description:'Core visual concept or brief'},
        studioMode:{type:'string',enum:['web','marketing','app','art','film']},
        tastePreset:{type:'string',description:'Taste preset id such as cobalt-room, swiss, editorial, brutalist'}
      },
      required:['idea'],
      additionalProperties:false
    }
  },
  {
    name:'get_studio_capabilities',
    description:'Return Blue Studio endpoints, supported formats, privacy model, and local/cloud status.',
    inputSchema:{type:'object',properties:{},additionalProperties:false}
  }
];

function rpc(id:unknown,result:unknown){
  return NextResponse.json({jsonrpc:'2.0',id:id??null,result},{headers:{'Cache-Control':'no-store'}});
}

function rpcError(id:unknown,code:number,message:string){
  return NextResponse.json({jsonrpc:'2.0',id:id??null,error:{code,message}},{status:400,headers:{'Cache-Control':'no-store'}});
}

export async function POST(req:NextRequest){
  let body:{id?:unknown;method?:string;params?:{name?:string;arguments?:Record<string,unknown>}};
  try{body=await req.json();}catch{return rpcError(null,-32700,'Invalid JSON');}
  const {id,method,params}=body;
  if(method==='initialize'){
    return rpc(id,{protocolVersion:'2025-03-26',serverInfo:{name:'blue-studio-mcp',version:'0.1.0'},capabilities:{tools:{}}});
  }
  if(method==='tools/list'){
    return rpc(id,{tools:MCP_TOOLS});
  }
  if(method==='tools/call'){
    const name=params?.name;
    const args=params?.arguments||{};
    if(name==='list_taste_presets'){
      return rpc(id,{content:[{type:'text',text:JSON.stringify({formats:STUDIO_FORMATS,tastePresets:TASTE_PRESETS},null,2)}]});
    }
    if(name==='compose_taste_prompt'){
      const idea=String(args.idea||'').trim();
      if(!idea)return rpcError(id,-32602,'idea is required');
      const directive=composeTasteDirective(typeof args.studioMode==='string'?args.studioMode:undefined,typeof args.tastePreset==='string'?args.tastePreset:'cobalt-room');
      const compiled=`${idea}\n\n${directive}\nNo text, logo, or watermark unless explicitly requested. Zero AI slop.`;
      return rpc(id,{content:[{type:'text',text:compiled}]});
    }
    if(name==='get_studio_capabilities'){
      return rpc(id,{content:[{type:'text',text:JSON.stringify({studio:'Blue Studio',domain:'tryblue.studio',veniceConfigured:configured(),formats:STUDIO_FORMATS.map(f=>f.id),tastePresetCount:TASTE_PRESETS.length,endpoints:{taste:'/api/v1/taste',status:'/api/v1/status',tools:'/tools',llms:'/llms.txt',skill:'/SKILL.md'}},null,2)}]});
    }
    return rpcError(id,-32601,`Unknown tool: ${String(name)}`);
  }
  return rpcError(id,-32601,`Unsupported MCP method: ${String(method)}`);
}
