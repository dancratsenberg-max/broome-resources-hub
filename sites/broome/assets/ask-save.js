/* ask-save.js: makes "Save to My List" and "Save this plan to My List" on the Ask page really save (Vinny Dec 8:
   they only changed the button and saved nothing). The Ask answers carry place NAMES, not ids, so each name is looked
   up in this site's own /data/<county>/listings.json. A found place is saved through window.BRHMyList only.
   A name with no exact match becomes a step in My List ("Look up: <name>") so nothing is silently lost.
   Runs in the capture phase, before the page's own click handlers. Touches no crisis code. */
(function(){'use strict';
var out=document.getElementById('out');if(!out)return;
var C=(location.hostname.split('.')[0]||'').replace(/-.*$/,'');if(!/^(broome|tioga|jefferson)$/.test(C))C='broome';
var TK='brh_workspace_tasks_v1',IDX=null;
function norm(s){return String(s||'').toLowerCase().replace(/[‘’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function index(){return IDX||(IDX=fetch('/data/'+C+'/listings.json').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(rows){
 var M=new Map();(Array.isArray(rows)?rows:rows.listings||[]).forEach(function(x){if(!x||x.id==null)return;var k=norm(x.title||x.name);if(k&&!M.has(k))M.set(k,String(x.id))});return M}).catch(function(){return new Map()}))}
function step(text){
 /* the same task shape My List and the situations plan already write */
 try{var T=JSON.parse(localStorage.getItem(TK)||'[]');if(!Array.isArray(T))T=[];
  if(T.some(function(t){return t&&t.text===text&&!t.done}))return;
  T.push({id:'ask-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:text,done:false,due:'',priority:'need',planId:'ask',stepId:''});
  localStorage.setItem(TK,JSON.stringify(T))}catch(_){}
}
function save(name){return index().then(function(M){
 var id=M.get(norm(name)),L=window.BRHMyList;
 if(id&&L&&typeof L.add==='function'){L.add(id);return 'place'}
 step('Look up: '+name);return 'step'})}
function toast(m){var t=document.getElementById('toast');if(!t)return;setTimeout(function(){t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('on')},2600)},0)}
out.addEventListener('click',function(e){
 var b=e.target.closest('[data-save]');
 if(b){if(b.getAttribute('aria-pressed')==='true')return; /* un-saving stays in My List; remove it there */
  save(b.dataset.save).then(function(k){toast(k==='place'?'Saved to My List':'Added to My List as a step to look up')});return}
 var p=e.target.closest('#saveplan');
 if(p){e.stopImmediatePropagation();
  var plan=p.closest('.plan'),steps=[],names=[];
  if(plan){plan.querySelectorAll('ol>li').forEach(function(li){steps.push(li.textContent.replace(/\s+/g,' ').trim())});
   plan.querySelectorAll('[data-save]').forEach(function(s){if(names.indexOf(s.dataset.save)<0)names.push(s.dataset.save)})}
  steps.forEach(function(s){step(s)});
  Promise.all(names.slice(0,12).map(save)).then(function(r){
   var n=r.filter(function(k){return k==='place'}).length;
   p.textContent='Saved to My List';p.disabled=true;
   toast('Saved to My List: '+steps.length+' steps'+(n?' and '+n+' places':''))});
 }
},true);
/* the page's own Save click runs after ours and sets the button to "Saved"; Save plan's old message no longer runs */
})();
