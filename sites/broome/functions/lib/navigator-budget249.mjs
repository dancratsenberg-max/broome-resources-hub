// Shared atomic quota service contract. A successful reservation is consumed even on AI failure.
// No user query, identifier, or private context is sent to the quota service.
export function makeBudgetReservation(binding){
 return async ()=>{
  if(!binding || typeof binding.fetch!=="function")return false;
  try {
   const response=await binding.fetch(new Request("https://navigator-budget.internal/reserve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bucket:"navigator-global",units:1})}));
   if(response.status!==200)return false;
   const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
   if(type!=='application/json')return false;
   const reader=response.body?.getReader();
   if(!reader)return false;
   const chunks=[];let size=0,timer;
   let result;
   try {
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Quota response timeout')),1000);});
    while(true){const {done,value}=await Promise.race([reader.read(),deadline]);if(done)break;size+=value.byteLength;if(size>128)return false;chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   } finally {clearTimeout(timer);void reader.cancel().catch(()=>{});}
   return result!==null && typeof result==="object" && !Array.isArray(result) && Object.keys(result).length===1 && result.authorized===true;
  } catch {return false;}
 };
}
