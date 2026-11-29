import {addressSuggestions} from './address.js';
import {reconcilePending} from './reconcile.js';
import {stripeWebhook} from './stripe-webhook.js';
import {admin} from './admin.js';
import {checkoutPreflight} from './checkout.js';
export default {
 async scheduled(controller,env,ctx){ctx.waitUntil(reconcilePending(env));},
 async fetch(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if (url.pathname === '/api/address/suggest') { try { return await addressSuggestions(request,env,url); } catch { return json({error:'Address suggestions unavailable'},503); } }
  if (url.pathname === '/api/stripe/webhook') { try { return await stripeWebhook(request,env); } catch { return json({error:'Webhook processing unavailable'},503); } }
  if (url.pathname.startsWith('/api/admin/')) { try { return await admin(request,env,url); } catch { return json({error:'Admin service unavailable'},503); } }
  if (url.pathname === '/api/checkout/preflight') { try { return await checkoutPreflight(request,env,url); } catch { return json({error:'Checkout validation unavailable'},503); } }
  if (request.method !== 'GET') return json({error:'Method not allowed'},405);
  try {
   if (url.pathname === '/api/health') {
    await env.DB.prepare('SELECT 1').first();
    return json({status:'ok',database:'connected'});
   }
   if (url.pathname === '/api/categories') {
    const {results}=await env.DB.prepare('SELECT id,name FROM categories ORDER BY name').all();
    return json({categories:results});
   }
   if (url.pathname === '/api/products') {
    const {results}=await env.DB.prepare('SELECT p.id,p.name,p.description,p.price_cents,p.image_url,c.name AS category FROM products p JOIN categories c ON c.id=p.category_id WHERE p.active=1 ORDER BY p.id LIMIT 100').all();
    const variants=await env.DB.prepare("SELECT v.product_id,v.options FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.active=1 ORDER BY v.product_id,v.options").all();
    const byProduct=new Map();for(const v of variants.results){if(!v.options)continue;const list=byProduct.get(v.product_id)||[];if(!list.includes(v.options))list.push(v.options);byProduct.set(v.product_id,list);}
    return json({products:results.map(p=>({...p,variants:byProduct.get(p.id)||[]}))});
   }
   return json({error:'Not found'},404);
  } catch { return json({error:'Service unavailable'},503); }
 }
};
