import {payments} from '../../../../../../../packages/platform/site';
import {stripeEvent} from '../../../../../../../packages/platform/payments';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/**
 * Stripe calls this when a checkout is paid. The body is trusted only if Stripe signed it with the webhook secret.
 * This is the only place a card payment turns into credits.
 */
export async function POST(req:Request){
  if(Number(req.headers.get('content-length')||0)>262_144)return new Response(null,{status:413});
  const event=stripeEvent(await req.text(),req.headers.get('stripe-signature'),process.env.STRIPE_WEBHOOK_SECRET);
  if(!event)return new Response(null,{status:400});
  await payments().settleStripe(event);
  return Response.json({received:true});
}
