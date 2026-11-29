import {cjQuote,cjVariants} from './cj.js';
// Test checkout preflight only. No payment sessions or supplier purchases.
async function validateCart(request,env,url){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Invalid request'},403);
 if(!String(env.STRIPE_SECRET_KEY||'').trim().startsWith('sk_test_'))return json({error:'Test checkout unavailable'},503);
 let b;try{const raw=await request.text();if(raw.length>16000)return json({error:'Request too large'},413);b=JSON.parse(raw);}catch{return json({error:'Invalid cart'},400);}
 if(!Array.isArray(b?.items)||!b.items.length||b.items.length>20)return json({error:'Cart must contain 1–20 lines'},400);
 const lines=[],seen=new Set();let total=0;
 for(const item of b.items){
  if(!item||!Number.isSafeInteger(item.id)||item.id<=0||typeof item.option!=='string'||!item.option||item.option.length>500||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>10)return json({error:'Invalid cart item'},400);
  const key=JSON.stringify([item.id,item.option]);if(seen.has(key))return json({error:'Duplicate cart line'},400);seen.add(key);
  const {results}=await env.DB.prepare('SELECT p.id,p.name,p.price_cents,v.options,v.cost_cents,v.supplier_vid,p.supplier FROM products p JOIN product_variants v ON v.product_id=p.id WHERE p.active=1 AND p.id=? AND v.options=? LIMIT 2').bind(item.id,item.option).all();
  if(results.length!==1)return json({error:'Product option unavailable or ambiguous'},409);
  const p=results[0];if(!Number.isSafeInteger(p.price_cents)||p.price_cents<=0||p.cost_cents===null||p.price_cents<p.cost_cents)return json({error:'Product pricing requires review'},409);
  total+=p.price_cents*item.quantity;if(!Number.isSafeInteger(total)||total>1000000)return json({error:'Cart exceeds test limit'},400);
  lines.push({supplier:p.supplier,supplier_vid:p.supplier_vid,id:p.id,name:p.name,option:p.options,quantity:item.quantity,unit_price_cents:p.price_cents});
 }
 return {lines,total,zip:typeof b.zip==='string'?b.zip:''};
}

const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function checkoutPreflight(request,env,url){
 const v=await validateCart(request,env,url);if(v instanceof Response)return v;
 if(!/^\d{5}$/.test(v.zip))return json({error:'Enter a valid US ZIP code'},400);
 if(v.lines.length>3)return json({error:'Preview supports up to three product options'},409);
 // Shared D1 budget across isolates; protect supplier API quota.
 const bucket=Math.floor(Date.now()/300000);
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 for(const k of ['store-quote:ip:'+ip,'store-quote:global']){
  const limit=k.endsWith(':global')?6:3;
  const row=await env.DB.prepare('INSERT INTO admin_attempts(k,attempts,bucket) VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET attempts=CASE WHEN bucket=excluded.bucket THEN attempts+excluded.attempts ELSE excluded.attempts END,bucket=excluded.bucket RETURNING attempts').bind(k,v.lines.length,bucket).first();
  if(!row||row.attempts>limit)return json({error:'Shipping preview busy. Try again in a few minutes.'},429);
 }
 const gate=await checkoutSafety(env,v);
 const shipping_status=gate instanceof Response?'unavailable':'review_required';
 const now=Math.floor(Date.now()/1000),expires_at=now+900,checkout_id=crypto.randomUUID();
 await env.DB.batch([
  env.DB.prepare('DELETE FROM test_checkout_intents WHERE expires_at<=?').bind(now),
  env.DB.prepare('INSERT INTO test_checkout_intents(id,destination_zip,cart_json,subtotal_cents,shipping_status,created_at,expires_at) VALUES (?,?,?,?,?,?,?)').bind(checkout_id,v.zip,JSON.stringify(v.lines),v.total,shipping_status,now,expires_at)
 ]);
 return json({mode:'test',checkout_id,expires_at,shipping_status,items:v.lines.map(({supplier,supplier_vid,...line})=>line),subtotal_cents:v.total,currency:'USD',checkout_enabled:false,reason:shipping_status==='unavailable'?'Shipping is currently unavailable for this selection and destination.':'Preliminary shipping checks passed; final confirmation required.'});
}
export async function adminTestCheckout(request,env,url){
 const v=await validateCart(request,env,url);if(v instanceof Response)return v;
 if(v.lines.some(l=>!l.supplier||!l.supplier_vid))return json({error:'Supplier variant identity missing'},409);
 const gate=await checkoutSafety(env,v);
 if(gate instanceof Response)return gate;
 // No Stripe session until the quoted destination can be bound to the payment.
 return json({error:'Margin check passed; checkout held until shipping compatibility and destination binding are implemented'},409);

}

async function checkoutSafety(env,v){
 if(!/^\d{5}$/.test(v.zip))return json({error:'Enter a valid US destination ZIP'},400);
 if(v.lines.length>3)return json({error:'Preview supports up to three product options'},409);
 if(v.lines.some(l=>l.supplier!=='CJdropshipping'))return json({error:'Supplier checkout unsupported'},409);
 try{
  let cost=0,freight=0,factoryOnly=false;
  const variantsByProduct=new Map(),seen=new Set();
  for(const l of v.lines){
   if(seen.has(l.supplier_vid))return json({error:'Repeated supplier variant requires review'},409);
   seen.add(l.supplier_vid);
   let variants=variantsByProduct.get(l.id);
   if(!variants){
    const p=await env.DB.prepare('SELECT supplier_sku FROM products WHERE id=? AND active=1').bind(l.id).first();
    if(!p?.supplier_sku)return json({error:'Supplier reference missing'},409);
    variants=await cjVariants(env,p.supplier_sku);variantsByProduct.set(l.id,variants);
   }
   const variant=variants.find(x=>x.vid===l.supplier_vid);
   if(!variant||!Number.isSafeInteger(variant.cost_cents)||variant.cost_cents<0)return json({error:'Current supplier cost unavailable'},409);
   const q=await cjQuote(env,l.supplier_vid,v.zip,l.quantity);
   if(!q.origin||!q.shipping.length)return json({error:'Inventory or shipping unavailable'},409);
   cost+=variant.cost_cents*l.quantity;freight+=q.shipping[0].cents;factoryOnly||=q.factoryOnly;
  }
  const net=v.total-cost-freight-Math.ceil(v.total*0.079)-30;
  if(net/v.total<0.30)return json({error:'Checkout blocked: estimated margin '+(net/v.total*100).toFixed(1)+'% is below 30% target'},409);
  if(factoryOnly)return json({error:'Checkout held: factory-only inventory requires confirmation'},409);
  return true;
 }catch{return json({error:'Supplier verification unavailable; checkout blocked'},503);}
}
