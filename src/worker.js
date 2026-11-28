import {admin} from './admin.js';
export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if (url.pathname.startsWith('/api/admin/')) { try { return await admin(request,env,url); } catch { return json({error:'Admin service unavailable'},503); } }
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
    return json({products:results});
   }
   return json({error:'Not found'},404);
  } catch { return json({error:'Service unavailable'},503); }
 }
};
