import {syncFulfillment} from './fulfillment.js';
import {syncTestShipping} from './shipping.js';
import {adminTestCheckout} from './checkout.js';
import {supplierList,supplierAdapter} from './suppliers.js';
const {status:cjStatus,search:cjSearch,variants:cjVariants,quote:cjQuote}=supplierAdapter('cj');
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));}
async function equal(a,b){const x=await digest(a),y=await digest(b);let d=0;for(let i=0;i<x.length;i++)d|=x.charCodeAt(i)^y.charCodeAt(i);return d===0;}
const cookie='__Host-dela_admin';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
async function sign(s,secret){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode(s)));}
async function valid(req,env){const t=req.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'';const [expiry,nonce,sig,...rest]=t.split('.');return !rest.length&&/^\d+$/.test(expiry||'')&&Number(expiry)>Date.now()&&Number(expiry)<Date.now()+3600001&&/^[a-f0-9-]{36}$/.test(nonce||'')&&/^[a-f0-9]{64}$/.test(sig||'')&&await equal(sig,await sign(expiry+'.'+nonce,env.SESSION_SECRET));}
async function syncVariants(env,id,ref){
 const variants=await cjVariants(env,ref);
 if(!variants.length)throw Error('No variants returned');
 if(variants.length>500)throw Error('Too many variants for automatic import');
 await env.DB.batch([env.DB.prepare('DELETE FROM product_variants WHERE product_id=?').bind(id),...variants.map(v=>env.DB.prepare('INSERT INTO product_variants(product_id,supplier_vid,supplier_sku,options,cost_cents) VALUES (?,?,?,?,?)').bind(id,v.vid,v.sku,v.options,v.cost_cents))]);
 return variants;
}
export async function admin(req,env,url){
 if(!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<24||!env.SESSION_SECRET||env.SESSION_SECRET.length<32){ const issues=[]; if(!env.ADMIN_EMAIL)issues.push('ADMIN_EMAIL missing'); if(!env.ADMIN_PASSWORD)issues.push('ADMIN_PASSWORD missing'); else if(env.ADMIN_PASSWORD.length<24)issues.push('ADMIN_PASSWORD too short (minimum 24 characters)'); if(!env.SESSION_SECRET)issues.push('SESSION_SECRET missing'); else if(env.SESSION_SECRET.length<32)issues.push('SESSION_SECRET too short (minimum 32 characters)'); return json({error:'Admin configuration required: '+issues.join('; ')},503); }
 if(req.method!=='GET'&&(req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json')))return json({error:'Invalid request'},403);
 if(url.pathname==='/api/admin/login'&&req.method==='POST'){
  const bucket=Math.floor(Date.now()/900000);
  const key=await digest((req.headers.get('CF-Connecting-IP')||'unknown')+':'+bucket);
  const row=await env.DB.prepare('INSERT INTO admin_attempts(k, attempts, bucket) VALUES (?,1,?) ON CONFLICT(k) DO UPDATE SET attempts=attempts+1 RETURNING attempts').bind(key,bucket).first();
  if(row.attempts>5)return json({error:'Try again in 15 minutes'},429);
  const b=await req.json();if(typeof b.email!=='string'||typeof b.password!=='string'||b.email.length>320||b.password.length>1024)return json({error:'Invalid credentials'},401);
  const a=await equal(b.email.trim().toLowerCase(),env.ADMIN_EMAIL.trim().toLowerCase()),p=await equal(b.password,env.ADMIN_PASSWORD);
  if(!a||!p)return json({error:'Invalid credentials'},401);
  const s=(Date.now()+3600000)+'.'+crypto.randomUUID();
  return json({ok:true},200,{'Set-Cookie':cookie+'='+s+'.'+await sign(s,env.SESSION_SECRET)+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=3600'});
 }
 if(!await valid(req,env))return json({error:'Login required'},401);
 if(url.pathname==='/api/admin/stripe/verify-payment'&&req.method==='POST'){
 const b=await req.json();if(typeof b.id!=='string'||! /^[a-f0-9-]{36}$/.test(b.id))return json({error:'Invalid order ID'},400);
 const o=await env.DB.prepare('SELECT * FROM test_checkout_orders WHERE id=?').bind(b.id).first();
 if(!o||!o.stripe_session_id?.startsWith('cs_test_'))return json({error:'Test session not found'},404);
 const key=String(env.STRIPE_SECRET_KEY||'').trim();if(!key.startsWith('sk_test_'))return json({error:'Test key required'},503);
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(o.stripe_session_id),{headers:{Authorization:'Bearer '+key},redirect:'manual'});
 if(!r.ok)return json({error:'Stripe verification failed (HTTP '+r.status+')'},502);
 const s=await r.json();
 if(s.object!=='checkout.session'||s.id!==o.stripe_session_id||s.livemode!==false||s.mode!=='payment'||s.client_reference_id!==o.id||s.metadata?.test_order_id!==o.id||s.currency!=='usd'||s.amount_total!==o.subtotal_cents||s.amount_subtotal!==o.subtotal_cents)return json({error:'Stripe session or amount mismatch'},409);
 if(s.payment_status==='paid'&&s.status==='complete'){
 await env.DB.prepare("UPDATE test_checkout_orders SET status='paid' WHERE id=? AND stripe_session_id=? AND status='session_created'").bind(o.id,s.id).run();
 }
 const current=await env.DB.prepare('SELECT status FROM test_checkout_orders WHERE id=?').bind(o.id).first();
 return json({status:current.status,stripe_payment_status:s.payment_status,stripe_session_status:s.status});
 }
 if(url.pathname==='/api/admin/stripe/sync-shipping'&&req.method==='POST')return json(await syncTestShipping(env));
 if(url.pathname==='/api/admin/fulfillment/sync'&&req.method==='POST')return json(await syncFulfillment(env));
 if(url.pathname==='/api/admin/fulfillment'&&req.method==='GET'){
 const r=await env.DB.prepare('SELECT q.order_id,q.status,q.reason,o.subtotal_cents FROM test_fulfillment_queue q JOIN test_checkout_orders o ON o.id=q.order_id WHERE o.status=\'paid\' ORDER BY q.created_at DESC,q.order_id LIMIT 50').all();
 return json({orders:r.results});
 }
 if(url.pathname==='/api/admin/test-orders'&&req.method==='GET'){
 const [counts,orders,items]=await env.DB.batch([
 env.DB.prepare("SELECT status,COUNT(*) AS n FROM test_checkout_orders GROUP BY status"),
 env.DB.prepare("SELECT o.id,o.status,o.subtotal_cents,o.currency,o.created_at,a.city AS shipping_city,a.state AS shipping_state,a.country AS shipping_country FROM test_checkout_orders o LEFT JOIN test_shipping_addresses a ON a.order_id=o.id ORDER BY o.created_at DESC,o.id DESC LIMIT 50"),
 env.DB.prepare("SELECT order_id,product_name,option_label,quantity,unit_price_cents FROM test_checkout_items WHERE order_id IN (SELECT id FROM test_checkout_orders ORDER BY created_at DESC,id DESC LIMIT 50) ORDER BY order_id,product_name,option_label")]);
 return json({counts:counts.results,orders:orders.results.map(o=>({...o,items:items.results.filter(i=>i.order_id===o.id)}))});
 }
 if(url.pathname==='/api/admin/stripe/test-checkout'&&req.method==='POST')return adminTestCheckout(req,env,url);
 if(url.pathname==='/api/admin/stripe/status'&&req.method==='POST'){
  const key=String(env.STRIPE_SECRET_KEY||'').trim();
  if(!key.startsWith('sk_test_'))return json({error:'Stripe test secret key required (sk_test_)'},400);
  let r;
  try{
   r=await fetch('https://api.stripe.com/v1/balance',{headers:{Authorization:'Bearer '+key},redirect:'manual'});
  }catch(e){return json({error:'Stripe network request failed ('+(e instanceof TypeError?'TypeError':'transport error')+')'},502);}
  if(!r.ok)return json({error:'Stripe connection rejected (HTTP '+r.status+')'},502);
  let b;try{b=await r.json();}catch{return json({error:'Stripe returned an unreadable response'},502);}
  if(b?.object!=='balance'||b?.livemode!==false)return json({error:'Stripe test mode could not be verified'},502);
  return json({connected:true,mode:'test'});
 }

 if(url.pathname==='/api/admin/suppliers'&&req.method==='GET')return json({suppliers:supplierList(env)});
 if(url.pathname==='/api/admin/cj/status'&&req.method==='POST'){try{return json(await cjStatus(env));}catch(e){return json({error:/^CJ (authentication failed|API|network request failed|endpoint redirected|non-JSON response)/.test(e.message)||e.message==='CJ_API_KEY missing'?e.message:'CJ connection unavailable'},502);}}
 if(url.pathname==='/api/admin/cj/search'&&req.method==='POST'){
 const b=await req.json();if(typeof b.query!=='string'||b.query.trim().length<2||b.query.length>100)return json({error:'Enter a search term (2–100 characters)'},400);
 try{return json({products:await cjSearch(env,b.query.trim())});}catch(e){const m=String(e.message);return json({error:/^CJ (search (network failure|redirect \(HTTP \d+\)|non-JSON response \(HTTP \d+\)|rejected \(HTTP \d+, code \d+\)|unexpected response format)|authentication failed \(code \d+\))$/.test(m)?m:'CJ search unavailable; authentication or transport error'},502);}
 }
 if(url.pathname==='/api/admin/cj/import'&&req.method==='POST'){
 const b=await req.json(),p=b.product;
 if(!p||typeof p.pid!=='string'||!p.pid.trim()||p.pid.length>180||typeof p.name!=='string'||!p.name.trim()||!Number.isSafeInteger(b.category_id)||!/^\d+(\.\d{1,2})?$/.test(String(p.price)))return json({error:'Product ID, category and single numeric supplier price required'},400);
 const cost=Math.round(Number(p.price)*100),price=Math.round(Number(b.price_cents));
 if(!Number.isSafeInteger(cost)||cost<=0||!Number.isSafeInteger(price)||price<cost)return json({error:'Review supplier and selling prices'},400);
 let image=null;try{const u=new URL(p.image);if(u.protocol==='https:'&&u.href.length<=2048)image=u.href;}catch{}
 const ref='pid:'+p.pid.trim();
 const r=await env.DB.prepare("INSERT INTO products(name,category_id,price_cents,cost_cents,description,supplier,supplier_sku,active,image_url) SELECT ?,?,?,?,'','CJdropshipping',?,0,? WHERE NOT EXISTS (SELECT 1 FROM products WHERE supplier='CJdropshipping' AND supplier_sku=?) RETURNING id").bind(p.name.trim().slice(0,200),b.category_id,price,cost,ref,image,ref).first();
 const saved=r||await env.DB.prepare("SELECT id FROM products WHERE supplier='CJdropshipping' AND supplier_sku=?").bind(ref).first();
 const existing=await env.DB.prepare('SELECT COUNT(*) AS n FROM product_variants WHERE product_id=?').bind(saved.id).first().catch(()=>null);
 if(!existing)return json({ok:true,duplicate:!r,id:saved.id,warning:'Draft saved; database migration 0003 required'});
 if(existing.n)return json({ok:true,duplicate:!r,id:saved.id,variant_count:existing.n});
 try{const variants=await syncVariants(env,saved.id,ref);return json({ok:true,duplicate:!r,id:saved.id,variant_count:variants.length});}catch{return json({ok:true,duplicate:!r,id:saved.id,warning:'Draft saved; variant sync failed. Retry from product editor.'});}
 }
 if(url.pathname==='/api/admin/version'&&req.method==='GET')return json({version:'quote-diagnostics-v3'});
 if(url.pathname==='/api/admin/cj/quote'&&req.method==='POST'){
 const b=await req.json();if(!Number.isSafeInteger(b.id)||typeof b.vid!=='string'||!/^\d{5}$/.test(b.zip||''))return json({error:'Select saved variant and enter US ZIP code'},400);
 const v=await env.DB.prepare('SELECT v.cost_cents,p.price_cents,p.image_url FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.product_id=? AND v.supplier_vid=? AND p.supplier=?').bind(b.id,b.vid,'CJdropshipping').first();
 if(!v)return json({error:'Saved variant not found'},404);
 try{const q=await cjQuote(env,b.vid,b.zip);const shipping=q.shipping.map(s=>({...s,recommended_cents:v.cost_cents===null?null:Math.ceil((v.cost_cents+s.cents+30)*1000/621)}));const reasons=[];let status='quote_passed';if(!q.origin){status='not_eligible';reasons.push('No confirmed eligible inventory origin');}else if(!shipping.length){status='not_eligible';reasons.push('No shipping quotation');}else if(v.cost_cents===null){status='needs_review';reasons.push('Variant cost unknown');}else if(!shipping.some(s=>s.recommended_cents!==null&&s.recommended_cents<=v.price_cents)){status='not_eligible';reasons.push('Saved price does not meet target margin on any quoted method');}if(q.factoryOnly){if(status==='quote_passed')status='needs_review';reasons.push('Factory-only stock requires fulfillment confirmation');}if(!v.image_url){if(status==='quote_passed')status='needs_review';reasons.push('Product image missing');}reasons.push('Confirm shipping compatibility, other variants and destinations before publishing');return json({...q,cost_cents:v.cost_cents,price_cents:v.price_cents,pricing:{target_margin:0.30,reserve:0.05,fee_rate:0.029,fee_fixed_cents:30},shipping,eligibility:{status,reasons}});}catch(e){return json({error:/^CJ (inventory|shipping) (authentication failed|network failure|redirect HTTP \d+|non-JSON HTTP \d+|rejected \(HTTP \d+, code \d+\)|unexpected data format)$/.test(e.message)?e.message:'CJ quote processing error (v3)'},502);}
 }
 if(url.pathname==='/api/admin/cj/saved-variants'&&req.method==='POST'){
 const b=await req.json();if(!Number.isSafeInteger(b.id))return json({error:'Save product first'},400);
 const r=await env.DB.prepare('SELECT supplier_vid AS vid,supplier_sku AS sku,options,cost_cents FROM product_variants WHERE product_id=?').bind(b.id).all();return json({variants:r.results});
 }
 if(url.pathname==='/api/admin/cj/variants'&&req.method==='POST'){
 const b=await req.json();if(!Number.isSafeInteger(b.id))return json({error:'Save product first'},400);
 const p=await env.DB.prepare('SELECT supplier,supplier_sku FROM products WHERE id=?').bind(b.id).first();
 if(!p||p.supplier!=='CJdropshipping'||!p.supplier_sku)return json({error:'CJ product SKU required'},400);
 try{return json({variants:await syncVariants(env,b.id,p.supplier_sku)});}catch(e){return json({error:/^CJ variant (lookup failed \(code \d+\)|authentication failed|network failure|redirect HTTP \d+|non-JSON HTTP \d+)$/.test(e.message)?e.message:'CJ variant lookup unavailable'},502);}
 }
 if(url.pathname==='/api/admin/logout'&&req.method==='POST')return json({ok:true},200,{'Set-Cookie':cookie+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'});
 if(url.pathname==='/api/admin/catalog'&&req.method==='GET'){
  const [p,c,o]=await env.DB.batch([env.DB.prepare('SELECT * FROM products ORDER BY id DESC LIMIT 200'),env.DB.prepare('SELECT * FROM categories ORDER BY name'),env.DB.prepare('SELECT COUNT(*) AS orders FROM orders')]);
  return json({products:p.results,categories:c.results,orders:o.results[0].orders});
 }
 if(url.pathname==='/api/admin/categories'&&req.method==='POST'){
  const b=await req.json();if(typeof b.name!=='string'||!b.name.trim()||b.name.length>100)return json({error:'Invalid category'},400);
  await env.DB.prepare('INSERT OR IGNORE INTO categories(name) VALUES (?)').bind(b.name.trim()).run();return json({ok:true});
 }
 if(url.pathname==='/api/admin/products'&&req.method==='POST'){
  const b=await req.json();if(typeof b.name!=='string'||!b.name.trim()||b.name.length>200||!Number.isSafeInteger(b.category_id)||!Number.isSafeInteger(b.price_cents)||b.price_cents<0||!Number.isSafeInteger(b.cost_cents)||b.cost_cents<0)return json({error:'Invalid product'},400);
  let image=null;if(b.image_url){try{const u=new URL(b.image_url);if(u.protocol!=='https:'||u.href.length>2048)throw Error();image=u.href;}catch{return json({error:'Image must be an HTTPS URL'},400);}}
  // Active means visible in the test storefront, never approved for live sale.
  if(b.active===true){
   if(!Number.isSafeInteger(b.id)||b.supplier!=='CJdropshipping'||!b.supplier_sku||!image||b.price_cents<=0)return json({error:'Preview publication requires a saved CJ product, image and positive price'},409);
   const p=await env.DB.prepare('SELECT supplier,supplier_sku FROM products WHERE id=?').bind(b.id).first();
   if(!p||p.supplier!==b.supplier||p.supplier_sku!==b.supplier_sku)return json({error:'Supplier identity changed; save as draft first'},409);
   const v=await env.DB.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN cost_cents IS NULL OR cost_cents<0 OR supplier_vid='' OR options='' OR cost_cents+30>?*0.621 THEN 1 ELSE 0 END) AS bad, COUNT(DISTINCT options) AS labels FROM product_variants WHERE product_id=?").bind(b.price_cents,b.id).first();
   if(!v?.n||v.bad||v.labels!==v.n)return json({error:'Preview publication blocked: missing or ambiguous variants, unknown cost, or price below minimum margin before freight'},409);
  }
  const fields=[b.name.trim(),b.category_id,b.price_cents,b.cost_cents,String(b.description||'').slice(0,4000),String(b.supplier||'').slice(0,200),String(b.supplier_sku||'').slice(0,200),b.active===true?1:0,image];
  if(b.id!=null){if(!Number.isSafeInteger(b.id))return json({error:'Invalid ID'},400);await env.DB.prepare('UPDATE products SET name=?,category_id=?,price_cents=?,cost_cents=?,description=?,supplier=?,supplier_sku=?,active=?,image_url=? WHERE id=?').bind(...fields,b.id).run();}
  else await env.DB.prepare('INSERT INTO products(name,category_id,price_cents,cost_cents,description,supplier,supplier_sku,active,image_url) VALUES (?,?,?,?,?,?,?,?,?)').bind(...fields).run();
  return json({ok:true});
 }
 return json({error:'Not found'},404);
}
