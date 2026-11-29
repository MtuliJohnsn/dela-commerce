// Per-isolate pacing; not a global account-wide rate limiter.
let queue=Promise.resolve(), nextRequest=0;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function pacedFetch(url,options){
 const task=queue.then(async()=>{
  for(let attempt=0;attempt<2;attempt++){
   await sleep(Math.max(0,nextRequest-Date.now()));
   nextRequest=Date.now()+1500;
   const response=await fetch(url,options);
   if(response.status!==429||attempt===1)return response;
   const header=response.headers.get('Retry-After');
   const seconds=header===null?NaN:Number(header);
   const delay=Number.isFinite(seconds)?seconds*1000:header?Date.parse(header)-Date.now():3000;
   if(Number.isFinite(delay)&&delay>10000){nextRequest=Math.max(nextRequest,Date.now()+delay);return response;}
   nextRequest=Math.max(nextRequest,Date.now()+Math.max(3000,Number.isFinite(delay)?delay:0));
   await response.body?.cancel();
  }
 });
 queue=task.then(()=>{},()=>{});
 return task;
}
const quoteCache=new Map(), quotePending=new Map();
export async function cjQuote(env,vid,zip,quantity=1){
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10)throw Error('Invalid quote quantity');
 const key=JSON.stringify([vid,zip,quantity]), now=Date.now();
 const cached=quoteCache.get(key);
 if(cached&&cached.until>now)return {...cached.value,cached:true,quotedAt:cached.at};
 if(quotePending.has(key))return quotePending.get(key);
 const task=liveQuote(env,vid,zip,quantity).then(value=>{
  const at=Date.now();
  if(quoteCache.size>=100)quoteCache.delete(quoteCache.keys().next().value);
  quoteCache.set(key,{value,at,until:at+300000});
  return {...value,cached:false,quotedAt:at};
 }).finally(()=>quotePending.delete(key));
 quotePending.set(key,task);return task;
}
const base='https://developers.cjdropshipping.com/api2.0/v1';
let cached=null, pending=null;
async function token(env){
 if(!env.CJ_API_KEY)throw Error('CJ_API_KEY missing');
 if(cached&&cached.expiry>Date.now()+60000)return cached.value;
 if(!pending)pending=(async()=>{let r;try{r=await pacedFetch(base+'/authentication/getAccessToken',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apiKey:env.CJ_API_KEY.trim()}),redirect:'manual'});}catch{throw Error('CJ network request failed');}if(r.status>=300&&r.status<400)throw Error('CJ endpoint redirected (HTTP '+r.status+')');let j;try{j=await r.json();}catch{throw Error('CJ non-JSON response (HTTP '+r.status+')');}if(!r.ok||!j.result||!j.data?.accessToken)throw Error('CJ authentication failed (code '+(Number(j.code)||r.status)+')');cached={value:j.data.accessToken,expiry:Date.parse(j.data.accessTokenExpiryDate)||Date.now()+3600000};return cached.value;})().finally(()=>pending=null);
 return pending;
}
export async function cjStatus(env){await token(env);return {connected:true};}

export async function cjSearch(env,query){
 const u=new URL(base+'/product/list');u.searchParams.set('productNameEn',query);u.searchParams.set('pageNum','1');u.searchParams.set('pageSize','20');
 const access=await token(env);let r;try{r=await pacedFetch(u,{headers:{'CJ-Access-Token':access},redirect:'manual'});}catch{throw Error('CJ search network failure');}if(r.status>=300&&r.status<400)throw Error('CJ search redirect (HTTP '+r.status+')');let j;try{j=await r.json();}catch{throw Error('CJ search non-JSON response (HTTP '+r.status+')');}
 if(!r.ok||!j.result)throw Error('CJ search rejected (HTTP '+r.status+', code '+(Number(j.code)||0)+')');if(!Array.isArray(j.data?.list))throw Error('CJ search unexpected response format');
 return j.data.list.map(p=>({pid:String(p.pid||''),name:String(p.productNameEn||''),image:String(p.productImage||''),price:String(p.sellPrice??''),sku:String(p.productSku||'')})).filter(p=>p.pid&&p.name);
}

export async function cjVariants(env,sku){
 const u=new URL(base+'/product/variant/query');u.searchParams.set(sku.startsWith('pid:')?'pid':/^(\d{10,}|[a-f0-9]{8}-[a-f0-9-]{27})$/i.test(sku.trim())?'pid':'productSku',sku.replace(/^pid:/,'').trim());
 let access;try{access=await token(env);}catch(e){throw Error('CJ variant authentication failed');}let r;try{r=await pacedFetch(u,{headers:{'CJ-Access-Token':access},redirect:'manual'});}catch{throw Error('CJ variant network failure');}if(r.status>=300&&r.status<400)throw Error('CJ variant redirect HTTP '+r.status);let j;try{j=await r.json();}catch{throw Error('CJ variant non-JSON HTTP '+r.status);}
 if(!r.ok||!j.result||!Array.isArray(j.data))throw Error('CJ variant lookup failed (code '+(Number(j.code)||r.status)+')');
 return j.data.map(v=>({vid:String(v.vid||''),sku:String(v.variantSku||''),options:String(v.variantKey||v.variantNameEn||''),cost_cents:v.variantSellPrice!=null&&v.variantSellPrice!==''&&Number.isFinite(Number(v.variantSellPrice))&&Number(v.variantSellPrice)>=0?Math.round(Number(v.variantSellPrice)*100):null})).filter(v=>v.vid);
}

async function cjRead(env,path,body){
 const stage=body?'shipping':'inventory';
 let access;try{access=await token(env);}catch{throw Error('CJ '+stage+' authentication failed');}
 let r;try{r=await pacedFetch(base+path,{method:body?'POST':'GET',headers:{'CJ-Access-Token':access,'Content-Type':'application/json'},redirect:'manual',...(body?{body:JSON.stringify(body)}:{})});}catch{throw Error('CJ '+stage+' network failure');}
 if(r.status>=300&&r.status<400)throw Error('CJ '+stage+' redirect HTTP '+r.status);
 let j;try{j=await r.json();}catch{throw Error('CJ '+stage+' non-JSON HTTP '+r.status);}
 if(!r.ok||!j.result)throw Error('CJ '+stage+' rejected (HTTP '+r.status+', code '+(Number(j.code)||0)+')');
 if(!Array.isArray(j.data))throw Error('CJ '+stage+' unexpected data format');
 return j.data;
}
async function liveQuote(env,vid,zip,quantity){
 const stock=await cjRead(env,'/product/stock/queryByVid?vid='+encodeURIComponent(vid));
 const qty=x=>x!==null&&x!==undefined&&x!==''&&Number.isSafeInteger(Number(x))&&Number(x)>=0?Number(x):null;
 const warehouses=stock.filter(w=>w&&typeof w==='object').map(w=>({country:String(w.countryCode||'').trim().toUpperCase(),name:String(w.areaEn||''),stock:qty(w.cjInventoryNum),factory:qty(w.factoryInventoryNum),total:qty(w.totalInventoryNum)}));
 const eligible=warehouses.filter(w=>/^[A-Z]{2}$/.test(w.country)&&w.stock>=quantity);
 const factory=warehouses.filter(w=>w.country==='CN'&&w.factory>=quantity);
 const origin=eligible.find(w=>w.country==='US')||eligible[0]||factory[0];
 const factoryOnly=!!origin&&!(origin.stock>=quantity);
 if(!origin)return {warehouses,origin:null,shipping:[]};
 const raw=await cjRead(env,'/logistic/freightCalculate',{startCountryCode:origin.country,endCountryCode:'US',zip,products:[{vid,quantity}]});
 return {warehouses,origin:origin.country,factoryOnly,shipping:raw.filter(x=>x&&typeof x==='object'&&x.logisticPrice!=null&&x.logisticPrice!==''&&Number.isFinite(Number(x.logisticPrice))&&Number(x.logisticPrice)>=0).map(x=>({name:String(x.logisticName||''),days:String(x.logisticAging||''),cents:Math.round(Number(x.logisticPrice)*100)})).sort((a,b)=>a.cents-b.cents)};
}
