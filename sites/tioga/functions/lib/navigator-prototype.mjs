// Shared, opt-in Navigator prototype. No production activation by default.
export const scopes = new Set(['directory','category','situations','workspace','groups','tool']);
export function validateSelection(raw, allowed) {
  if(typeof raw==='string'){if(raw.length>4096)return null;try{raw=JSON.parse(raw)}catch{return null}}
  if(!raw || typeof raw!=='object'||Array.isArray(raw)||Reflect.ownKeys(raw).length!==1) return null;
  const field=Object.getOwnPropertyDescriptor(raw,'recommended_ids');
  if(!field||!Object.prototype.hasOwnProperty.call(field,'value')||!Array.isArray(field.value)||field.value.length>5)return null;
  const ids=field.value;
  if(Reflect.ownKeys(ids).some(k=>k!=='length'&&(typeof k!=='string'||! /^(0|[1-9]\d*)$/.test(k)||Number(k)>=ids.length)))return null;
  const clean=[];
  for(let i=0;i<ids.length;i++){const d=Object.getOwnPropertyDescriptor(ids,String(i));if(!d||!Object.prototype.hasOwnProperty.call(d,'value')||typeof d.value!=='string'||!allowed.has(d.value))return null;clean.push(d.value);}
  return [...new Set(clean)];
}
import {safety} from '../../assets/navigator-safety239.mjs';
export {safety};
export async function selectResources({query,scope,ids,records,run}){
  if(typeof query!=='string'||!query.trim()||query.length>300||!scopes.has(scope)||!Array.isArray(ids)||ids.length>10||Array.from(ids).some(x=>typeof x!=='string'||!x.trim()||x.length>128)||!Array.isArray(records)||typeof run!=='function')return null;
  if(safety(query))return null;
  const wanted=new Set(ids), seen=new Set(), candidates=records.filter(r=>r&&typeof r==='object'&&wanted.has(r.id)&&!seen.has(r.id)&&seen.add(r.id)).slice(0,10).map(r=>({id:r.id,title:String(r.title).slice(0,180),shelf:String(r.shelf).slice(0,180),text:String(r.text).slice(0,500)}));
  if(!candidates.length)return [];
  let result,timer;const controller=new AbortController();
  try {
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('Navigator model timeout'));},8000);});
    result=await Promise.race([Promise.resolve().then(()=>run({query,scope,candidates,signal:controller.signal})),deadline]);
  } catch { return null; } finally { clearTimeout(timer); }
  try { return validateSelection(result,new Set(candidates.map(r=>r.id))); } catch { return null; }
}

import {loadTrustedRecords} from './navigator-records241.mjs';
// The future endpoint must use this adapter, not caller-supplied records.
// A deployment must supply a shared, atomic budget reservation function.
// Missing, failed, or non-boolean authorization fails closed; no in-memory quota.
export async function reserveNavigatorBudget(reserve){
  if(typeof reserve!=='function')return false;
  let timer;
  try {
    const deadline=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1500);});
    return (await Promise.race([Promise.resolve().then(()=>reserve()),deadline]))===true;
  } catch { return false; } finally { clearTimeout(timer); }
}
export async function selectTrustedResources({query,scope,ids,assets,requestUrl,run,reserve}) {
  if(typeof query!=='string'||!query.trim()||query.length>300||!scopes.has(scope)||safety(query)||typeof run!=='function')return null;
  const records=await loadTrustedRecords({assets,requestUrl,ids});
  if(records===null)return null;
  if(!records.length)return [];
  return selectResources({query,scope,ids,records,run:async payload=>{if(payload.signal.aborted||!await reserveNavigatorBudget(reserve)||payload.signal.aborted)throw new Error("Navigator budget unavailable");return run(payload);}});
}
