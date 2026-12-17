/* plan-plus.js (Dan, Dec 17): My plan is where everything comes together.
   - About you: the "Narrow it down" picks (fms-rf2), with a link to change them.
   - Your next steps: for each picked situation that has a guide, its "Do this first", steps and "What to bring",
     as a checklist. Checking a step saves it to My List (brh_workspace_tasks_v1) right away.
   - Guides that fit you: from the Narrow it down picks (fms-rf2-out.g).
   - "Save my plan to My List" also saves every step as a task, next to the places plan.js already saves. */
(function(){'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var COUNTY=(location.hostname.split('.')[0]||'broome').replace(/[^a-z]/g,'');if(['broome','tioga','jefferson'].indexOf(COUNTY)<0)COUNTY='broome';
var TK='brh_workspace_tasks_v1';
function tasks(){try{var a=JSON.parse(localStorage.getItem(TK)||'[]');return Array.isArray(a)?a:[]}catch(e){return []}}
function saveTasks(a){try{localStorage.setItem(TK,JSON.stringify(a))}catch(e){}}
function upsert(t){var a=tasks(),i=-1;a.forEach(function(x,j){if(x.id===t.id)i=j});if(i>=0){a[i].done=t.done;a[i].text=t.text}else a.push(t);saveTasks(a)}
function isDone(id){return tasks().some(function(x){return x.id===id&&x.done})}
function slugify(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)}
function clean(el){var c=el.cloneNode(true);[].forEach.call(c.querySelectorAll('sup'),function(x){x.remove()});return c.textContent.replace(/\s+/g,' ').trim()}
function short(s,n){return s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s}

var READY=null,LEAD=null,IDX=null,GUIDES={};
function load(){
  return Promise.all([
    fetch('/data/situations-'+COUNTY+'.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null}),
    fetch('/data/situation-guides-'+COUNTY+'.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null}),
    fetch('/situations/guide/index.html').then(function(r){return r.ok?r.text():''}).catch(function(){return ''})
  ]).then(function(v){
    READY={};((v[0]&&v[0].situations)||[]).forEach(function(s){if(s.guide)READY[s.t.toLowerCase()]=s.guide.split('/').pop().replace('.html','')});
    LEAD={};Object.keys(v[1]||{}).forEach(function(id){LEAD[id]=String(v[1][id]).split('/').pop().replace('.html','')});
    IDX={};if(v[2]){var d=new DOMParser().parseFromString(v[2],'text/html');[].forEach.call(d.querySelectorAll('main a[href$=".html"]'),function(a){var sl=a.getAttribute('href').split('/').pop().replace('.html','');if(sl!=='index')IDX[sl]=a.textContent.trim()})}
  });
}
function guideFor(p){ if(p.k.indexOf('r:')===0) return READY[p.k.slice(2).toLowerCase()]||READY[String(p.t).toLowerCase()]||'';
  if(p.k.indexOf('l:')===0) return LEAD[p.k.slice(2)]||''; return '' }
function getGuide(slug){
  if(GUIDES[slug]) return GUIDES[slug];
  GUIDES[slug]=fetch('/situations/guide/'+slug+'.html').then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(h){
    var d=new DOMParser().parseFromString(h,'text/html'),out={title:clean(d.querySelector('h1')||d.createElement('i')),first:'',steps:[],bring:[]};
    [].forEach.call(d.querySelectorAll('h2'),function(h2){var t=h2.textContent.trim().toLowerCase(),n=h2.nextElementSibling;
      if(t==='do this first'&&n) out.first=short(clean(n),320);
      if(h2.id==='steps'&&n) [].forEach.call(n.querySelectorAll(':scope>li'),function(li){var h3=li.querySelector('h3'),p=li.querySelector('p');out.steps.push({h:h3?clean(h3):short(clean(li),90),d:p?short(clean(p),230):''})});
      if(h2.id==='bring'&&n) [].forEach.call(n.querySelectorAll('li'),function(li){out.bring.push(short(clean(li),160))});
    });
    return out;
  }).catch(function(){return null});
  return GUIDES[slug];
}

/* ---- About you ---- */
function aboutYou(){
  var out={};try{out=JSON.parse(localStorage.getItem('fms-rf2-out')||'{}')||{}}catch(e){}
  var w=out.w||[];
  return '<section class="pp brhg-glass" id="pp-about"><h2>About you</h2>'+
   (w.length?'<p class="pp-chips">'+w.map(function(x){return '<span>'+esc(x)+'</span>'}).join('')+'</p><p class="pp-small">Your plan below puts the steps and guides that fit these first. <a href="/situations/index.html#refine">Change these ›</a></p>'
    :'<p class="pp-small">Tell us a little about you (age, income, insurance, benefits, veteran, disability, recovery, family) and the plan fits you better. Everything is optional and stays on this device. <a class="brhg-pill brhg-pill--gold" href="/situations/index.html#refine">Narrow it down ›</a></p>')+'</section>';
}
function fitGuides(){
  var out={};try{out=JSON.parse(localStorage.getItem('fms-rf2-out')||'{}')||{}}catch(e){}
  var g=(out.g||[]).filter(function(s){return IDX[s]}).slice(0,12);
  if(!g.length) return '';
  return '<section class="pp brhg-glass" id="pp-fit"><h2>Guides that fit you</h2><p class="pp-small">Step-by-step guides that match what you told us.</p><div class="pp-row">'+
    g.map(function(s){return '<a class="pp-chip" href="/situations/guide/'+s+'.html">'+esc(IDX[s])+'</a>'}).join('')+'</div></section>';
}

/* ---- Next steps ---- */
function stepId(slug,i){return 'gs-'+slug+'-'+i}
var FB=null; fetch('/data/guide-fallbacks.json?v=20261217a').then(function(r){return r.ok?r.json():{}}).then(function(d){FB=d||{}; if(document.getElementById('pp-steps')) render();}).catch(function(){FB={}});
function card(p,slug,g){
  var fb=FB&&FB[slug];
  var plan=COUNTY+':g-'+slug;
  var li=function(id,html,txt){return '<li><label><input type="checkbox" data-task="'+id+'" data-plan="'+plan+'" data-txt="'+esc(txt)+'"'+(isDone(id)?' checked':'')+'> <span>'+html+'</span></label></li>'};
  var steps=[];
  if(g.first) steps.push(li(stepId(slug,'first'),'<b>Do this first.</b> '+esc(g.first),short(g.first,150)));
  g.steps.forEach(function(s,i){steps.push(li(stepId(slug,i),'<b>'+esc(s.h)+'</b>'+(s.d?'<small>'+esc(s.d)+'</small>':''),s.h))});
  return '<article class="pp-card" data-slug="'+slug+'" data-title="'+esc(p.t)+'"><h3>'+esc(p.t)+'</h3>'+
    '<ol class="pp-steps">'+steps.join('')+'</ol>'+
    (g.bring.length?'<details class="pp-bring"><summary>What to bring</summary><ul>'+g.bring.map(function(b){return '<li>'+esc(b)+'</li>'}).join('')+'</ul></details>':'')+
    (fb&&fb.t.length?'<details class="pp-bring"><summary>If it doesn\'t work out</summary><ul>'+fb.t.map(function(x){return '<li><b>'+esc(x[0])+':</b> '+esc(x[1])+'</li>'}).join('')+'</ul></details>':'')+
    (fb&&fb.o.length?'<details class="pp-bring"><summary>Don\'t forget</summary><ul>'+fb.o.map(function(x){return '<li><a href="'+esc(x[1])+'">'+esc(x[0])+'</a></li>'}).join('')+'</ul></details>':'')+
    '<p class="pp-small"><a href="/situations/guide/'+slug+'.html">Read the whole guide: '+esc(g.title)+' ›</a></p></article>';
}
function render(){
  var host=$('#pp-host'); if(!host) return;
  var picks=(window.BRHPicks?BRHPicks.list():[]);
  var html=aboutYou();
  var withG=picks.map(function(p){return {p:p,slug:guideFor(p)}}).filter(function(x){return x.slug});
  var steps='<section class="pp brhg-glass" id="pp-steps"><h2>Your next steps</h2>';
  if(!picks.length) steps+='<p class="pp-small">Pick what is going on for you and your step-by-step plan shows up here.</p></section>';
  else if(!withG.length) steps+='<p class="pp-small">Step-by-step guides for these are still being written for this county. Your places to start are below.</p></section>';
  else steps+='<p class="pp-small">Check things off as you go. Each check saves to <a href="/my-list/">My List</a> on this device.</p><div id="pp-cards"><p class="pp-small">Loading your steps…</p></div></section>';
  host.innerHTML=html+steps+fitGuides();
  if(withG.length) Promise.all(withG.map(function(x){return getGuide(x.slug)})).then(function(gs){
    var box=$('#pp-cards'); if(!box) return;
    box.innerHTML=withG.map(function(x,i){return gs[i]?card(x.p,x.slug,gs[i]):''}).join('')||'<p class="pp-small">Couldn\'t load the steps right now. Open each guide from Find My Situation.</p>';
  });
}
document.addEventListener('change',function(e){var c=e.target; if(!c.matches||!c.matches('#pp-host input[data-task]')) return;
  var card=c.closest('.pp-card'),txt=c.getAttribute('data-txt')+' ('+card.getAttribute('data-title')+')';
  upsert({id:c.getAttribute('data-task'),text:txt,done:c.checked,due:'',priority:/first$/.test(c.getAttribute('data-task'))?'must':'need',resourceId:'',planId:c.getAttribute('data-plan'),stepId:c.getAttribute('data-task')});
  if(window.BRH_SHELL&&BRH_SHELL.note) BRH_SHELL.note(c.checked?'Saved to My List':'Updated in My List');
});
/* Save my plan: also save every step as a task */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#saveall'); if(!b) return;
  [].forEach.call(document.querySelectorAll('#pp-host input[data-task]'),function(c){var card=c.closest('.pp-card');
    var txt=c.getAttribute('data-txt')+' ('+card.getAttribute('data-title')+')';
    var id=c.getAttribute('data-task'),a=tasks(),have=a.some(function(x){return x.id===id});
    if(!have) upsert({id:id,text:txt,done:c.checked,due:'',priority:/first$/.test(id)?'must':'need',resourceId:'',planId:c.getAttribute('data-plan'),stepId:id});
  });
  [].forEach.call(document.querySelectorAll('#pp-host details.pp-bring'),function(d){var card=d.closest('.pp-card'),id='gb-'+card.getAttribute('data-slug');
    var items=[].map.call(d.querySelectorAll('li'),function(li){return li.textContent}).join('; ');
    if(!tasks().some(function(x){return x.id===id})) upsert({id:id,text:'Bring: '+short(items,200)+' ('+card.getAttribute('data-title')+')',done:false,due:'',priority:'need',resourceId:'',planId:COUNTY+':g-'+card.getAttribute('data-slug'),stepId:id});
  });
},true);

function mount(){
  var picked=$('#picked'); if(!picked) return false;
  var panel=picked.closest('section')||picked.parentNode;
  if(!$('#pp-host')){var h=document.createElement('div');h.id='pp-host';panel.parentNode.insertBefore(h,panel.nextSibling)}
  return true;
}
function start(){ if(!mount()) return; load().then(render); if(window.BRHPicks&&BRHPicks.on) BRHPicks.on(function(){render()}); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
