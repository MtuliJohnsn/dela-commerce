export async function syncFulfillment(env){
 const r=await env.DB.prepare(`INSERT INTO test_fulfillment_queue(order_id,status,reason)
 SELECT o.id,CASE WHEN a.order_id IS NULL OR NOT EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id) OR EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id AND (i.supplier<>'CJdropshipping' OR i.supplier_vid IS NULL OR trim(i.supplier_vid)='')) THEN 'blocked' ELSE 'pending_review' END,
 CASE WHEN a.order_id IS NULL THEN 'Shipping address missing' WHEN NOT EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id) THEN 'Order items missing' WHEN EXISTS(SELECT 1 FROM test_checkout_items i WHERE i.order_id=o.id AND (i.supplier<>'CJdropshipping' OR i.supplier_vid IS NULL OR trim(i.supplier_vid)='')) THEN 'Supplier variant unsupported or missing' ELSE 'Awaiting inventory, shipping and profitability checks' END
 FROM test_checkout_orders o LEFT JOIN test_shipping_addresses a ON a.order_id=o.id WHERE o.status='paid'
 ON CONFLICT(order_id) DO UPDATE SET status=excluded.status,reason=excluded.reason WHERE test_fulfillment_queue.status<>excluded.status OR test_fulfillment_queue.reason<>excluded.reason`).run();
 return {updated:r.meta.changes};
}
