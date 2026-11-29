import {syncFulfillment} from './fulfillment.js';
import {syncTestShipping} from './shipping.js';
export async function reconcilePending(env){
 await env.DB.prepare('DELETE FROM test_checkout_intents WHERE expires_at<=?').bind(Math.floor(Date.now()/1000)).run();
 const key=String(env.STRIPE_SECRET_KEY||'').trim();
 if(!key.startsWith('sk_test_'))throw Error('Test Stripe key required');
 const {results}=await env.DB.prepare("SELECT id,stripe_session_id,subtotal_cents FROM test_checkout_orders WHERE status='session_created' AND stripe_session_id LIKE 'cs_test_%' ORDER BY created_at,id LIMIT 10").all();
 const summary={checked:0,paid:0,expired:0,unresolved:0,errors:0};
 for(const o of results){
  try{
   if(!o.stripe_session_id.startsWith('cs_test_'))throw Error('Invalid session');
   const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(o.stripe_session_id),{headers:{Authorization:'Bearer '+key},redirect:'manual'});
   if(!r.ok){summary.errors++;if(r.status===429||r.status===401||r.status===403)break;continue;}
   const s=await r.json();summary.checked++;
   if(s.object!=='checkout.session'||s.id!==o.stripe_session_id||s.livemode!==false||s.mode!=='payment'||s.client_reference_id!==o.id||s.metadata?.test_order_id!==o.id||s.currency!=='usd'||s.amount_total!==o.subtotal_cents||s.amount_subtotal!==o.subtotal_cents){summary.errors++;continue;}
   const status=s.payment_status==='paid'&&s.status==='complete'?'paid':s.payment_status==='unpaid'&&s.status==='expired'?'expired':null;
   if(!status){summary.unresolved++;continue;}
   const result=await env.DB.prepare("UPDATE test_checkout_orders SET status=? WHERE id=? AND stripe_session_id=? AND status='session_created'").bind(status,o.id,s.id).run();
   if(result.meta.changes)summary[status]++;
  }catch{summary.errors++;}
 }
 console.log('Stripe test reconciliation',JSON.stringify(summary));
 await syncTestShipping(env);
 await syncFulfillment(env);
 return summary;
}
