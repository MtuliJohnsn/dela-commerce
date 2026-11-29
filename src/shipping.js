export async function syncTestShipping(env){
 const key=String(env.STRIPE_SECRET_KEY||'').trim();if(!key.startsWith('sk_test_'))throw Error('Test Stripe key required');
 const {results}=await env.DB.prepare("SELECT o.id,o.stripe_session_id,o.subtotal_cents FROM test_checkout_orders o LEFT JOIN test_shipping_addresses a ON a.order_id=o.id WHERE o.status='paid' AND a.order_id IS NULL ORDER BY o.created_at,o.id LIMIT 10").all();
 const summary={saved:0,missing:0,errors:0};
 for(const o of results){try{
 if(!o.stripe_session_id?.startsWith('cs_test_'))throw Error('Invalid session');
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(o.stripe_session_id),{headers:{Authorization:'Bearer '+key},redirect:'manual'});
 if(!r.ok){summary.errors++;if([401,403,429].includes(r.status))break;continue;}
 const s=await r.json();
 if(s.object!=='checkout.session'||s.id!==o.stripe_session_id||s.livemode!==false||s.mode!=='payment'||s.payment_status!=='paid'||s.status!=='complete'||s.client_reference_id!==o.id||s.metadata?.test_order_id!==o.id||s.currency!=='usd'||s.amount_total!==o.subtotal_cents||s.amount_subtotal!==o.subtotal_cents){summary.errors++;continue;}
 const d=s.collected_information?.shipping_details??s.shipping_details;const a=d?.address;
 const required=[d?.name,a?.line1,a?.city,a?.state,a?.postal_code];
 if(a?.country!=='US'||required.some(x=>typeof x!=='string'||!x.trim()||x.length>300)||!/^\d{5}(-\d{4})?$/.test(a.postal_code)||! /^[A-Za-z]{2}$/.test(a.state)){summary.missing++;continue;}
 await env.DB.prepare("INSERT INTO test_shipping_addresses(order_id,recipient,line1,line2,city,state,postal_code,country) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(order_id) DO NOTHING").bind(o.id,d.name,a.line1,String(a.line2||'').slice(0,300),a.city,a.state.toUpperCase(),a.postal_code,'US').run();summary.saved++;
 }catch{summary.errors++;}}
 console.log('Test shipping sync',JSON.stringify(summary));return summary;
}
