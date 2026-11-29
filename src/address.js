export async function addressSuggestions(request,env,url){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Invalid request'},403);
 if(!env.GEOAPIFY_API_KEY)return json({error:'Address suggestions unavailable'},503);
 let q;try{const raw=await request.text();if(raw.length>1000)return json({error:'Invalid query'},400);q=JSON.parse(raw).query;}catch{return json({error:'Invalid query'},400);}
 if(typeof q!=='string'||q.trim().length<5||q.length>150)return json({suggestions:[]});
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 for(const [k,bucket,limit] of [['geo:day',Math.floor(Date.now()/86400000),1500],['geo:minute',Math.floor(Date.now()/60000),60],['geo:ip:'+ip,Math.floor(Date.now()/60000),15]]){
  const row=await env.DB.prepare('INSERT INTO admin_attempts(k,attempts,bucket) VALUES (?,1,?) ON CONFLICT(k) DO UPDATE SET attempts=CASE WHEN bucket=excluded.bucket THEN attempts+1 ELSE 1 END,bucket=excluded.bucket RETURNING attempts').bind(k,bucket).first();
  if(!row||row.attempts>limit)return json({error:'Suggestions busy; enter address manually'},429);
 }
 const u=new URL('https://api.geoapify.com/v1/geocode/autocomplete');
 u.search=new URLSearchParams({text:q.trim(),filter:'countrycode:us',limit:'5',format:'json',apiKey:env.GEOAPIFY_API_KEY.trim()});
 const r=await fetch(u,{redirect:'manual'});if(!r.ok)return json({error:'Suggestions unavailable'},503);
 const j=await r.json();const states='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
 const suggestions=(Array.isArray(j.results)?j.results:[]).filter(x=>x.country_code==='us'&&x.housenumber&&x.street&&x.city&&states.includes(x.state_code)&&/^\d{5}$/.test(x.postcode)).slice(0,5).map(x=>({label:String(x.formatted||'').slice(0,300),line1:String(x.housenumber+' '+x.street).slice(0,150),city:String(x.city).slice(0,100),state:x.state_code,zip:x.postcode}));
 return json({suggestions});
}
