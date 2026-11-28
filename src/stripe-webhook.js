const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const enc=new TextEncoder();
export async function stripeWebhook(req,env){
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 const secret=String(env.STRIPE_WEBHOOK_SECRET||'').trim();
 if(!secret.startsWith('whsec_')||!String(env.STRIPE_SECRET_KEY||'').trim().startsWith('sk_test_'))return json({error:'Test webhook not configured'},503);
 const header=req.headers.get('Stripe-Signature')||'';
 const fields=header.split(',').map(x=>x.trim());
 const times=fields.filter(x=>x.startsWith('t=')).map(x=>x.slice(2));
 const sigs=fields.filter(x=>/^v1=[a-f0-9]{64}$/.test(x)).map(x=>x.slice(3));
 if(times.length!==1||!/^\d+$/.test(times[0])||Math.abs(Date.now()/1000-Number(times[0]))>300||!sigs.length)return json({error:'Invalid signature timestamp'},400);
 const raw=await req.text();if(raw.length>1000000)return json({error:'Payload too large'},413);
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 let valid=false;for(const sig of sigs){const bytes=Uint8Array.from(sig.match(/../g),x=>parseInt(x,16));if(await crypto.subtle.verify('HMAC',key,bytes,enc.encode(times[0]+'.'+raw)))valid=true;}
 if(!valid)return json({error:'Invalid signature'},400);
 let event;try{event=JSON.parse(raw);}catch{return json({error:'Invalid event'},400);}
 if(event.livemode!==false||event.type!=='checkout.session.completed')return json({received:true,ignored:true});
 const s=event.data?.object;
 if(s?.object!=='checkout.session'||s.livemode!==false||s.mode!=='payment'||s.payment_status!=='paid'||s.status!=='complete'||typeof s.id!=='string'||!s.id.startsWith('cs_test_'))return json({received:true,ignored:true});
 const id=s.metadata?.test_order_id;
 if(typeof id!=='string'||! /^[a-f0-9-]{36}$/.test(id)||s.client_reference_id!==id)return json({received:true,ignored:true});
 const order=await env.DB.prepare('SELECT * FROM test_checkout_orders WHERE id=?').bind(id).first();
 if(!order)return json({received:true,ignored:true});
 if(!order.stripe_session_id)return json({error:'Session association pending'},503);
 if(order.stripe_session_id!==s.id||s.currency!=='usd'||s.amount_total!==order.subtotal_cents||s.amount_subtotal!==order.subtotal_cents)return json({error:'Order payment mismatch'},409);
 if(order.status==='paid')return json({received:true,duplicate:true});
 if(order.status!=='session_created')return json({error:'Order state mismatch'},409);
 await env.DB.prepare("UPDATE test_checkout_orders SET status='paid' WHERE id=? AND stripe_session_id=? AND status='session_created'").bind(id,s.id).run();
 return json({received:true});
}
