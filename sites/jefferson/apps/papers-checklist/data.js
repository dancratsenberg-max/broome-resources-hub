(function(){'use strict';const C=BRHPaperTools,county=document.documentElement.dataset.county;
const statuses=[];
async function request(path,type){try{let r=await fetch(path,{credentials:'same-origin'});if(!r.ok)throw Error('HTTP '+r.status);return await r[type]()}catch(e){statuses.push(path+' unavailable');return null}}
const json=p=>request(p,'json'),text=p=>request(p,'text');
let index=new Map(),ready={},lead={},pick=[],cache=new Map();
function local(key,kind){try{return C.read(localStorage,key,kind)}catch{statuses.push('Could not read '+key+'; nothing was changed');return kind==='array'?[]:{}}}
async function start(){let [h,r,l]=await Promise.all([text('/situations/guide/index.html'),json('/data/situations-'+county+'.json'),json('/data/situation-guides-'+county+'.json')]);if(h)index=C.guideIndex(new DOMParser().parseFromString(h,'text/html'));ready=r||{};lead=l||{};pick=local('brh_situation_picks_v1','array');return {index,pick,...C.resolve(pick,ready,lead,index)}}
async function guide(s){if(!C.slug(s)||!index.has(s))return null;if(!cache.has(s))cache.set(s,(async()=>{let h=await text('/situations/guide/'+s+'.html');if(!h)return null;try{return C.parseGuide(new DOMParser().parseFromString(h,'text/html'),s)}catch{statuses.push('Could not read guide '+s);return null}})());let g=await cache.get(s);if(!g)cache.delete(s);return g}
async function guides(slugs){let found=[],missing=[];for(let i=0;i<slugs.length;i+=6){let batch=slugs.slice(i,i+6),result=await Promise.all(batch.map(guide));result.forEach((g,j)=>g?found.push(g):missing.push(batch[j]))}return{found,missing}}
async function listingData(){let [a,b]=await Promise.all([json('/data/'+county+'/listings.json'),json('/data/events96-saved.json')]);return [...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])]}
function savedIds(){try{return window.BRHMyList.getSavedIds().map(String)}catch{statuses.push('My List saved places unavailable');return []}}
window.BRHPaperData={county,statuses,start,guides,listingData,savedIds,local,json}
})();
