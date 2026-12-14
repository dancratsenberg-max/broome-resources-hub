/* picks.js: pick as many situations as you want (Dan, Dec 7: "everyone's walk of life is different").
   One list of picked situations on this device (brh_situation_picks_v1), a tray that follows you across
   Find My Situation and Ask the Hub, and one combined plan at situations/plan.html.
   Places are saved ONLY through window.BRHMyList. */
(function(){'use strict';
var KEY='brh_situation_picks_v1',R=document.documentElement.dataset.root||'.';
function read(){try{var a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(function(x){return x&&x.k&&x.t}):[]}catch(_){return []}}
function write(a){try{localStorage.setItem(KEY,JSON.stringify(a))}catch(_){}fire()}
var subs=[];function fire(){subs.forEach(function(f){try{f(read())}catch(_){}});tray()}
var P=window.BRHPicks={list:read,has:function(k){return read().some(function(x){return x.k===k})},
 toggle:function(k,t){/* storage only; the click handler below also updates My List */var a=read(),i=a.map(function(x){return x.k}).indexOf(k);if(i>=0)a.splice(i,1);else a.push({k:k,t:t});write(a);return i<0},
 remove:function(k){read().forEach(function(x){if(x.k===k)toList(x.k,x.t,false)});write(read().filter(function(x){return x.k!==k}))},clear:function(){write([])},on:function(f){subs.push(f)},key:KEY};
/* Dec 8 (Dan's test): a pick now shows up in My List right away, as a step "Work on: ..." with its situation,
   so My List is never empty after "Add to my plan". Taking a pick out removes that step if it isn't done.
   Steps live in brh_workspace_tasks_v1 and brh_mylist_plans_v1 (same as the plan page); places only via BRHMyList. */
var TK='brh_workspace_tasks_v1',PK='brh_mylist_plans_v1';
function pid(k){return 'jefferson:'+(k.indexOf('l:')===0?k.slice(2):'r-'+k.slice(2).toLowerCase().replace(/\W+/g,'-').slice(0,60))}
function toList(k,t,on){try{var T=JSON.parse(localStorage.getItem(TK)||'[]');if(!Array.isArray(T))T=[];var P=JSON.parse(localStorage.getItem(PK)||'{}')||{},id=pid(k),text='Work on: '+t;
 if(on){if(!T.some(function(x){return x.planId===id&&x.text===text}))T.push({id:'pick-'+Date.now().toString(36),text:text,done:false,due:'',priority:'need',resourceId:'',planId:id,stepId:'work'});
  if(!P[id])P[id]={situationId:id.split(':')[1],county:'jefferson',mode:'help',title:t,started:new Date().toISOString().slice(0,10),walls:{}}}
 else{T=T.filter(function(x){return !(x.planId===id&&!x.done)});if(P[id]&&!T.some(function(x){return x.planId===id}))delete P[id]}
 localStorage.setItem(TK,JSON.stringify(T));localStorage.setItem(PK,JSON.stringify(P))}catch(_){}
 try{document.dispatchEvent(new CustomEvent('brh-pick',{detail:{k:k,t:t,on:on}}))}catch(_){}}
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function tray(){if(document.body.dataset.page==='situation-plan')return;var a=read(),el=document.getElementById('pick-tray');
 if(!a.length){if(el)el.remove();document.body.style.paddingBottom='';return}
 if(!el){el=document.createElement('div');el.id='pick-tray';el.setAttribute('role','region');el.setAttribute('aria-label','My picked situations');document.body.appendChild(el)}
 el.innerHTML='<span><b>'+a.length+'</b> situation'+(a.length===1?'':'s')+' picked</span><a class="brhg-pill brhg-pill--gold" href="'+R+'/situations/plan.html#sort">Next: sort them ›</a><button type="button" class="brhg-pill" data-pick-clear>Clear</button>';
 document.body.style.paddingBottom=(el.offsetHeight+24)+'px'}
document.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');
 if(b){e.preventDefault();e.stopPropagation();var tt=b.dataset.pickT||b.dataset.pick,on=P.toggle(b.dataset.pick,tt);toList(b.dataset.pick,tt,on);paint();
  if(window.BRH_SHELL&&BRH_SHELL.note)BRH_SHELL.note(on?'Added to your plan and to My List. Pick as many as fit your life.':'Taken out of your plan and My List.');return}
 if(e.target.closest('[data-pick-clear]')){read().forEach(function(x){toList(x.k,x.t,false)});P.clear();paint()}});
function paint(){document.querySelectorAll('[data-pick]').forEach(function(b){var on=P.has(b.dataset.pick);b.setAttribute('aria-pressed',String(on));b.textContent=b.hasAttribute('data-pick-named')?(on?'✓ ':'＋ ')+b.dataset.pickT:(on?'✓ In my plan':'＋ Add to my plan')})}
P.paint=paint;
var st=document.createElement('style');st.textContent='#pick-tray{position:fixed;left:12px;bottom:12px;z-index:60;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:min(560px,calc(100vw - 120px));padding:10px 14px;border-radius:24px;background:#102746;color:#fff3dc;border:1px solid #f1d6a2;box-shadow:0 8px 24px rgba(0,0,0,.35)}#pick-tray .brhg-pill{min-height:40px}[data-pick]{white-space:nowrap}[data-pick][aria-pressed="true"]{background:var(--brhg-gold,#f1d6a2);color:#102746}';
document.head.appendChild(st);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',tray);else tray();
window.addEventListener('storage',function(e){if(e.key===KEY){tray();paint()}});
})();
