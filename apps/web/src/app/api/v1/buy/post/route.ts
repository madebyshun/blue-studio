import {createHash} from 'node:crypto';
import {sellPost} from '../../../../../../../../packages/agents/shop';
import {allow} from '../../../../../../../../packages/platform/site';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=240;
/** One post for one payment, with no account. Off unless BLUE_STUDIO_SELL_POSTS is set. */
export async function POST(req:Request){
  const who=createHash('sha256').update(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'local').digest('hex').slice(0,24);
  if(!allow('buy:'+who,30))return Response.json({error:'too_many_requests',message:'Wait a minute and try again.'},{status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}});
  return sellPost(req);
}
