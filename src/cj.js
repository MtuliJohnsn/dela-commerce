const base='https://developers.cjdropshipping.com/api2.0/v1';
let cached=null, pending=null;
async function token(env){
 if(!env.CJ_API_KEY)throw Error('CJ_API_KEY missing');
 if(cached&&cached.expiry>Date.now()+60000)return cached.value;
 if(!pending)pending=(async()=>{let r;try{r=await fetch(base+'/authentication/getAccessToken',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apiKey:env.CJ_API_KEY.trim()}),redirect:'manual'});}catch{throw Error('CJ network request failed');}if(r.status>=300&&r.status<400)throw Error('CJ endpoint redirected (HTTP '+r.status+')');let j;try{j=await r.json();}catch{throw Error('CJ non-JSON response (HTTP '+r.status+')');}if(!r.ok||!j.result||!j.data?.accessToken)throw Error('CJ authentication failed (code '+(Number(j.code)||r.status)+')');cached={value:j.data.accessToken,expiry:Date.parse(j.data.accessTokenExpiryDate)||Date.now()+3600000};return cached.value;})().finally(()=>pending=null);
 return pending;
}
export async function cjStatus(env){await token(env);return {connected:true};}

export async function cjSearch(env,query){
 const u=new URL(base+'/product/list');u.searchParams.set('productNameEn',query);u.searchParams.set('pageNum','1');u.searchParams.set('pageSize','20');
 const access=await token(env);let r;try{r=await fetch(u,{headers:{'CJ-Access-Token':access},redirect:'manual'});}catch{throw Error('CJ search network failure');}if(r.status>=300&&r.status<400)throw Error('CJ search redirect (HTTP '+r.status+')');let j;try{j=await r.json();}catch{throw Error('CJ search non-JSON response (HTTP '+r.status+')');}
 if(!r.ok||!j.result)throw Error('CJ search rejected (HTTP '+r.status+', code '+(Number(j.code)||0)+')');if(!Array.isArray(j.data?.list))throw Error('CJ search unexpected response format');
 return j.data.list.map(p=>({pid:String(p.pid||''),name:String(p.productNameEn||''),image:String(p.productImage||''),price:String(p.sellPrice??''),sku:String(p.productSku||'')})).filter(p=>p.pid&&p.name);
}

export async function cjVariants(env,sku){
 const u=new URL(base+'/product/variant/query');u.searchParams.set(sku.startsWith('pid:')?'pid':/^(\d{10,}|[a-f0-9]{8}-[a-f0-9-]{27})$/i.test(sku.trim())?'pid':'productSku',sku.replace(/^pid:/,'').trim());
 let access;try{access=await token(env);}catch(e){throw Error('CJ variant authentication failed');}let r;try{r=await fetch(u,{headers:{'CJ-Access-Token':access},redirect:'manual'});}catch{throw Error('CJ variant network failure');}if(r.status>=300&&r.status<400)throw Error('CJ variant redirect HTTP '+r.status);let j;try{j=await r.json();}catch{throw Error('CJ variant non-JSON HTTP '+r.status);}
 if(!r.ok||!j.result||!Array.isArray(j.data))throw Error('CJ variant lookup failed (code '+(Number(j.code)||r.status)+')');
 return j.data.map(v=>({vid:String(v.vid||''),sku:String(v.variantSku||''),options:String(v.variantKey||v.variantNameEn||''),cost_cents:v.variantSellPrice!=null&&v.variantSellPrice!==''&&Number.isFinite(Number(v.variantSellPrice))&&Number(v.variantSellPrice)>=0?Math.round(Number(v.variantSellPrice)*100):null})).filter(v=>v.vid);
}
