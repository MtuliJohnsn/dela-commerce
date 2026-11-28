// Supplier adapters are explicitly enabled only after implementation and testing.
import {cjStatus,cjSearch,cjVariants,cjQuote} from './cj.js';
const adapters=Object.freeze({cj:{name:'CJdropshipping',configured:env=>Boolean(env.CJ_API_KEY),status:cjStatus,search:cjSearch,variants:cjVariants,quote:cjQuote}});
const planned=[{id:'aliexpress',name:'AliExpress'},{id:'printful',name:'Printful'},{id:'printify',name:'Printify'},{id:'custom',name:'Direct / custom supplier'}];
export function supplierList(env){return [...Object.entries(adapters).map(([id,a])=>({id,name:a.name,configured:a.configured(env),implemented:true})),...planned.map(p=>({...p,configured:false,implemented:false}))];}
export function supplierAdapter(id){if(!Object.hasOwn(adapters,id))throw Error('Supplier integration unavailable');return adapters[id];}
