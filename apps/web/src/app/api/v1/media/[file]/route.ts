import sharp from 'sharp';
import {store} from '../../../../../../../../packages/storage/db';
import {getMedia} from '../../../../../../../../packages/storage/media';
import {verifyAssetAccess} from '../../../../../../../../packages/platform/storage';
import {signingSecret} from '../../../../../../../../packages/platform/site';
import {drawable} from '../../../../../../../../packages/agents/letters';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// A signed link opens one file of one account: fifteen minutes by default, a day at most. It dies with the file.
export async function GET(req:Request,ctx:{params:Promise<{file:string}>}){
  const gone=()=>new Response('This link has expired. Ask your assistant for a new one, or open your account page.',{status:404,headers:{'Cache-Control':'no-store'}});
  const m=(await ctx.params).file.match(/^([a-f0-9]{32})\.(png|svg|mp4)$/),q=new URL(req.url).searchParams;
  if(!m)return gone();
  const owner=await store().assetOwner(m[1]);
  if(!owner||!verifyAssetAccess(m[1],owner,Number(q.get('exp')),q.get('sig')??'',signingSecret()))return gone();
  const a=await store().asset(m[1],owner),own=a.filename.split('.').pop();
  if(own!==m[2]&&!(own==='svg'&&m[2]==='png'))return gone();
  let bytes=await getMedia(a.filename);
  if(!bytes)return gone();
  if(own==='svg'&&m[2]==='png')bytes=await sharp(await drawable(bytes),{limitInputPixels:20_000_000}).png().toBuffer();
  if(q.has('thumb')&&m[2]==='png')bytes=await sharp(bytes).resize({width:480,height:480,fit:'inside',withoutEnlargement:true}).png().toBuffer();
  const name=(a.label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'blew')+'.'+m[2];
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':m[2]==='svg'?'image/svg+xml':m[2]==='mp4'?'video/mp4':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex',
    'Content-Disposition':`${q.has('save')||m[2]==='svg'?'attachment':'inline'}; filename="${name}"`,'Content-Security-Policy':"default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox"}});
}
