const base='https://developers.cjdropshipping.com/api2.0/v1';
let cached=null, pending=null;
async function token(env){
 if(!env.CJ_API_KEY)throw Error('CJ_API_KEY missing');
 if(cached&&cached.expiry>Date.now()+60000)return cached.value;
 if(!pending)pending=(async()=>{const r=await fetch(base+'/authentication/getAccessToken',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({apiKey:env.CJ_API_KEY}),redirect:'error'});const j=await r.json();if(!r.ok||!j.result||!j.data?.accessToken)throw Error('CJ authentication failed (code '+(Number(j.code)||r.status)+')');cached={value:j.data.accessToken,expiry:Date.parse(j.data.accessTokenExpiryDate)||Date.now()+3600000};return cached.value;})().finally(()=>pending=null);
 return pending;
}
export async function cjStatus(env){await token(env);return {connected:true};}
