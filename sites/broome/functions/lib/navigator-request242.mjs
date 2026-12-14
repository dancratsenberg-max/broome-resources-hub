// Prototype input boundary; no live AI activation.
export async function readNavigatorRequest(request){
 if(request.method!=='POST'||!(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase().match(/^application\/json$/))return null;
 const encoding=request.headers.get('content-encoding');
 if(encoding!==null&&encoding.trim().toLowerCase()!=='identity')return null;
 const limit=8192;const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))return null;
 try{
  if(!request.body)return null;
  const reader=request.body.getReader();let timer;const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Request body timeout')),5000);});let total=0;const decoder=new TextDecoder('utf-8',{fatal:true});let text='';
  try{while(true){const {done,value}=await Promise.race([reader.read(),deadline]);if(done)break;total+=value.byteLength;if(total>limit){return null;}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();if(length!==null&&Number(length)!==total)return null;}finally{clearTimeout(timer);reader.cancel().catch(()=>{});reader.releaseLock();}
  const p=JSON.parse(text);
  return validateNavigatorPayload(p);
 }catch{return null;}
}

export function validateNavigatorPayload(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||Reflect.ownKeys(p).some(k=>!['query','scope','ids'].includes(k))||['query','scope','ids'].some(k=>{const d=Object.getOwnPropertyDescriptor(p,k);return !d||!Object.prototype.hasOwnProperty.call(d,'value');})||!['query','scope','ids'].every(k=>Object.prototype.hasOwnProperty.call(p,k)))return null;
  if(typeof p.query!=='string'||!p.query.trim()||p.query.length>300||!['directory','category','situations','workspace','groups','tool'].includes(p.scope)||!Array.isArray(p.ids)||p.ids.length>10||Reflect.ownKeys(p.ids).some(k=>k!=='length'&&(typeof k!=='string'||! /^(0|[1-9]\d*)$/.test(k)||Number(k)>=p.ids.length))||Array.from({length:p.ids.length},(_,i)=>Object.getOwnPropertyDescriptor(p.ids,String(i))).some(d=>!d||!Object.prototype.hasOwnProperty.call(d,'value')||typeof d.value!=='string'||!d.value.trim()||d.value.length>128))return null;
  return {query:p.query.trim(),scope:p.scope,ids:[...new Set(Array.from({length:p.ids.length},(_,i)=>Object.getOwnPropertyDescriptor(p.ids,String(i)).value))]};
}
