import {readNavigatorRequest} from '../lib/navigator-request242.mjs';
import {safety} from '../lib/navigator-prototype.mjs';
function reply(status,error){return new Response(JSON.stringify({error}),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
// Validation is active; AI remains disabled regardless of environment bindings.
export async function onRequestPost({request}){
 if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST','Cache-Control':'no-store'}});
 // Same-origin browser requests only; not an authentication or rate-limit mechanism.
 const origin=request.headers.get('Origin');
 const site=request.headers.get('Sec-Fetch-Site');
 if((origin!==null&&origin!==new URL(request.url).origin)||(site!==null&&site!=='same-origin'&&site!=='none'))return reply(403,'Navigator request origin rejected. Use standard search.');
 const payload=await readNavigatorRequest(request);
 if(!payload)return reply(400,'Invalid Navigator request. Use standard search.');
 if(safety(payload.query))return reply(503,'Navigator is unavailable for this request. Use emergency guidance and standard search.');
 return reply(503,'Navigator AI is not enabled. Use standard search.');
}
export async function onRequest(context){if(context.request.method==='POST')return onRequestPost(context);return new Response(null,{status:405,headers:{Allow:'POST','Cache-Control':'no-store'}});}
