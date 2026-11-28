// Test checkout preflight only. No payment sessions or supplier purchases.
export async function checkoutPreflight(request,env,url){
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
  const {results}=await env.DB.prepare('SELECT p.id,p.name,p.price_cents,v.options,v.cost_cents FROM products p JOIN product_variants v ON v.product_id=p.id WHERE p.active=1 AND p.id=? AND v.options=? LIMIT 2').bind(item.id,item.option).all();
  if(results.length!==1)return json({error:'Product option unavailable or ambiguous'},409);
  const p=results[0];if(!Number.isSafeInteger(p.price_cents)||p.price_cents<=0||p.cost_cents===null||p.price_cents<p.cost_cents)return json({error:'Product pricing requires review'},409);
  total+=p.price_cents*item.quantity;if(!Number.isSafeInteger(total)||total>1000000)return json({error:'Cart exceeds test limit'},400);
  lines.push({id:p.id,name:p.name,option:p.options,quantity:item.quantity,unit_price_cents:p.price_cents});
 }
 return json({mode:'test',items:lines,subtotal_cents:total,currency:'USD',checkout_enabled:false,reason:'Shipping, inventory and payment verification pending'});
}
