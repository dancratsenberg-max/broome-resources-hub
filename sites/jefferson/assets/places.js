/*r67*/var brhTel67=(s)=>{const m=String(s||'').match(/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/);if(m)return '+1'+m[1]+m[2]+m[3];const d=String(s||'').replace(/\D/g,'');return /^([2-9]11|988)$/.test(d)?d:''};
/* places.js: situation -> places (Dan approved the matching, Dec 7). Ids from data/sit-places-<county>.json
   (strong matches only); names and phones from the Hub's own /data/<county>/listings.json, loaded once, on first need.
   window.BRHPlaces.forSits([sid...]) -> [{id, hits, best, sits}] ranked (more picks answered first);
   BRHPlaces.details() -> Promise<Map id -> row|null>; BRHPlaces.card(id,row,tags) -> HTML. */
(function(){'use strict';
var R=document.documentElement.dataset.root||'',C='jefferson',SP=null,DT=null;
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function map(){return SP||(SP=fetch(R+'/data/sit-places-'+C+'.json').then(function(r){return r.json()}).then(function(d){return d.places||{}}).catch(function(){return {}}))}
function details(){return DT||(DT=fetch('/data/'+C+'/listings.json').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(rows){var M=new Map();(Array.isArray(rows)?rows:rows.listings||[]).forEach(function(x){if(x&&x.id!=null)M.set(String(x.id),x)});return M}).catch(function(){return null}))}
function forSits(ids){return map().then(function(P){var sc={};ids.forEach(function(sid){(P[sid]||[]).forEach(function(lid,rank){var c=sc[lid]||(sc[lid]={id:lid,hits:0,best:99,sits:[]});c.hits++;c.best=Math.min(c.best,rank);c.sits.push(sid)})});
 return Object.keys(sc).map(function(k){return sc[k]}).sort(function(a,b){return b.hits-a.hits||a.best-b.best})})}
/* Dec 8: research notes in listing fields (CONFLICT ... both versions print) never show to residents. */
var INTERNAL=/CONFLICT|PRESERVED|Provider-published|\bregistry\b|AGREE on|EXCEPTIO|both layers|own page governs|both versions/i;
function pub(v,plain){return v&&INTERNAL.test(String(v))?plain:v}
function card(id,r,tags){if(r){r=Object.assign({},r);r.address=pub(r.address,'Call to confirm the address');r.town=pub(r.town,'');r.title=pub(r.title,null)||(r.name&&!INTERNAL.test(r.name)?r.name:null)}var n=r?(r.title||r.name||id):'A place on the Hub',a=r?[r.address,r.town].filter(Boolean).join(', '):'',p=r&&r.phone||'',w=r&&(r.website||r.url)||'';
 var saved=window.BRHMyList&&BRHMyList.isSaved(id);
 return '<div class="place"><b>'+esc(n)+'</b>'+(tags&&tags.length?'<div class="tags">'+tags.map(function(t){return '<i>'+esc(t)+'</i>'}).join('')+'</div>':'')+(a?'<p>'+esc(a)+'</p>':'')+(r?'':'<p>Details show on the Hub itself.</p>')+
  '<div class="row">'+(p?'<a class="brhg-pill" href="tel:'+esc(brhTel67(p))+'">Call '+esc(p)+'</a>':'')+(w&&/^https?:/.test(w)?'<a class="brhg-pill" href="'+esc(w)+'" target="_blank" rel="noopener">Website</a>':'')+
  '<button type="button" class="brhg-pill" data-save="'+esc(id)+'">'+(saved?'★ Saved':'☆ Save')+'</button></div></div>'}
var NOTE='Matched by the kind of place it is. Call first to check it fits. <a style="color:var(--brhg-gold)" href="'+R+'/situations/tell-us.html">Doesn\'t fit? Tell us</a>.';
window.BRHPlaces={forSits:forSits,details:details,card:card,note:NOTE,has:function(sid){return map().then(function(P){return !!P[sid]})}};
document.addEventListener('click',function(e){var s=e.target.closest('[data-save]');if(!s||s.closest('#out[data-plan]'))return;
 if(window.BRHMyList){if(BRHMyList.add(s.dataset.save))s.textContent='★ Saved'}else if(window.BRH_SHELL)BRH_SHELL.note('Saving works on the Hub itself. This preview cannot save.')});
})();
