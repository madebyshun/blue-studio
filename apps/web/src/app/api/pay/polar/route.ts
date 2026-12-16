import {payments} from '../../../../../../../packages/platform/site';
import {polarEvent} from '../../../../../../../packages/platform/payments';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/**
 * Polar calls this when an order is paid, refunded or lost in a dispute. The body is trusted only if Polar signed it
 * with the webhook secret. This is the only place a card payment turns into credits, and a refund takes them back.
 */
export async function POST(req:Request){
  if(Number(req.headers.get('content-length')||0)>262_144)return new Response(null,{status:413});
  const event=polarEvent(await req.text(),{id:req.headers.get('webhook-id'),timestamp:req.headers.get('webhook-timestamp'),signature:req.headers.get('webhook-signature')},process.env.POLAR_WEBHOOK_SECRET);
  if(!event)return new Response(null,{status:403});
  await payments().settlePolar(event);
  return Response.json({received:true});
}
