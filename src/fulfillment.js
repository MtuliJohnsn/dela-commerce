import {cjQuote,cjVariants} from './cj.js';
export async function syncFulfillment(env){
 const r=await env.DB.prepare(`INSERT INTO test_fulfillment_queue(order_id,status,reason)
 SELECT o.id,CASE WHEN a.order_id IS NULL OR NOT EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id) OR EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id AND (i.supplier<>'CJdropshipping' OR i.supplier_vid IS NULL OR trim(i.supplier_vid)='')) THEN 'blocked' ELSE 'pending_review' END,
 CASE WHEN a.order_id IS NULL THEN 'Shipping address missing' WHEN NOT EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id) THEN 'Order items missing' WHEN EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id AND (i.supplier<>'CJdropshipping' OR i.supplier_vid IS NULL OR trim(i.supplier_vid)='')) THEN 'Supplier variant unsupported or missing' ELSE 'Awaiting inventory, shipping and profitability checks' END
 FROM test_checkout_orders o LEFT JOIN test_shipping_addresses a ON a.order_id=o.id WHERE o.status='paid'
 ON CONFLICT(order_id) DO UPDATE SET status=excluded.status,reason=excluded.reason WHERE (excluded.status='blocked' AND (test_fulfillment_queue.status<>excluded.status OR test_fulfillment_queue.reason<>excluded.reason)) OR (excluded.status='pending_review' AND test_fulfillment_queue.reason IN ('Shipping address missing','Order items missing','Supplier variant unsupported or missing','Retry: supplier API unavailable'))`).run();
 const key=String(env.STRIPE_SECRET_KEY||'').trim();
 if(!key.startsWith('sk_test_'))return {updated:r.meta.changes,checked:0};
 const {results}=await env.DB.prepare(`SELECT q.order_id,o.subtotal_cents,a.postal_code,
 (SELECT COUNT(*) FROM test_checkout_items WHERE order_id=o.id) AS lines,
 i.quantity,i.supplier_vid,p.supplier_sku
 FROM test_fulfillment_queue q JOIN test_checkout_orders o ON o.id=q.order_id
 JOIN test_shipping_addresses a ON a.order_id=o.id JOIN test_checkout_items i ON i.order_id=o.id
 LEFT JOIN products p ON p.id=i.product_id
 WHERE o.status='paid' AND q.status='pending_review' AND q.reason='Awaiting inventory, shipping and profitability checks'
 GROUP BY q.order_id ORDER BY q.created_at,q.order_id LIMIT 2`).all();
 let checked=0;
 for(const o of results){
  let status='pending_review',reason;
  try{
   if(o.lines!==1||o.quantity!==1){reason='Hold: multi-unit shipping not supported';}
   else if(!o.supplier_sku){status='blocked';reason='Supplier product reference missing';}
   else{
    const variants=await cjVariants(env,o.supplier_sku);
    const v=variants.find(v=>v.vid===o.supplier_vid);
    if(!v||!Number.isSafeInteger(v.cost_cents)||v.cost_cents<0){status='blocked';reason='Current supplier variant cost unavailable';}
    else{
     const q=await cjQuote(env,o.supplier_vid,o.postal_code.slice(0,5));
     if(!q.origin||!q.shipping.length){status='blocked';reason='Inventory or shipping unavailable';}
     else{
      const shipping=q.shipping[0].cents;
      const net=o.subtotal_cents-v.cost_cents-shipping-Math.ceil(o.subtotal_cents*0.079)-30;
      const margin=net/o.subtotal_cents;
      const detail=' | Estimated net $'+(net/100).toFixed(2)+' | Margin '+(margin*100).toFixed(1)+'%';
      if(net<0){status='blocked';reason='Estimated loss even with cheapest quoted shipping'+detail;}
      else if(margin<0.30){reason='Hold: below 30% target margin'+detail;}
      else if(q.factoryOnly){reason='Hold: factory-only inventory'+detail;}
      else{reason='Hold: margin passes; shipping compatibility requires review'+detail;}
     }
    }
   }
  }catch{reason='Retry: supplier API unavailable';}
  await env.DB.prepare("UPDATE test_fulfillment_queue SET status=?,reason=? WHERE order_id=? AND status='pending_review' AND reason='Awaiting inventory, shipping and profitability checks'").bind(status,reason,o.order_id).run();
  checked++;
 }
 return {updated:r.meta.changes,checked};
}
