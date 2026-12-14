/* fms-flow.js: Find My Situation as one stepped flow (Dan approved, Dec 7).
   Find: one "What's going on?" box + life areas. A one-line "Is this happening today?" check: only a yes brings
   "Urgent needs: where to turn" up first; otherwise it waits lower on the page (always one tap away).
   The answer lives for this visit only (sessionStorage brh_fms_today), so the plan page can put it first too.
   Picks stay in BRHPicks (localStorage), so going back and forth never loses them. */
(function(){'use strict';
var $=function(s){return document.querySelector(s)},box=$('#today-q'),urg=$('#urgent-needs'),home=$('#your-plan');if(!box||!urg)return;
var KEY='brh_fms_today';
function get(){try{return sessionStorage.getItem(KEY)||''}catch(e){return ''}}
function set(v){try{sessionStorage.setItem(KEY,v)}catch(e){}}
function apply(v,move){box.querySelectorAll('[data-today]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.today===v))});
 var link=box.querySelector('.today-link');
 if(v==='yes'){box.after(urg);if(link)link.hidden=true;if(move){urg.focus();urg.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}}
 else{if(home)home.before(urg);if(link)link.hidden=false}}
box.addEventListener('click',function(e){var b=e.target.closest('[data-today]');if(!b)return;set(b.dataset.today);apply(b.dataset.today,true)});
apply(get(),false);
/* a life-area tap shows its situations right away */
var f=$('#folders'),c=$('#count');if(f&&c)f.addEventListener('click',function(e){if(e.target.closest('[data-f]'))setTimeout(function(){c.scrollIntoView({block:'start',behavior:'smooth'})},60)});
})();

/* Dan Dec 13: situation card opens as a floating popup over the grid (backdrop, close, Esc),
   instead of expanding inline into a huge column that shoves the page around. */
(function(){'use strict';
var list=document.getElementById('list');if(!list)return;
var bd=document.createElement('div');bd.id='sit-backdrop';bd.hidden=true;bd.setAttribute('aria-hidden','true');document.body.appendChild(bd);
var cur=null;
function close(refocus){if(!cur)return;var d=cur;cur=null;d.open=false;bd.hidden=true;document.body.classList.remove('sit-lock');
 if(refocus){var s=d.querySelector('summary');if(s)s.focus()}}
function open(d){document.querySelectorAll('.sit[open]').forEach(function(x){if(x!==d)x.open=false});
 cur=d;bd.hidden=false;document.body.classList.add('sit-lock');
 var body=d.querySelector('.body'),sum=d.querySelector('summary');if(!body||!sum)return;
 var old=body.querySelector('.sit-pop-head');if(old)old.remove();
 var head=document.createElement('div');head.className='sit-pop-head';
 var t=document.createElement('b');t.textContent=(sum.querySelector('b')||{}).textContent||'Situation';head.appendChild(t);
 var row=document.createElement('span');row.className='row';
 var pb=sum.querySelector('[data-pick]');
 if(pb){var p=document.createElement('button');p.type='button';p.className='brhg-pill';p.dataset.pick=pb.dataset.pick;p.dataset.pickT=pb.dataset.pickT;
  p.setAttribute('aria-pressed',pb.getAttribute('aria-pressed')||'false');p.textContent=pb.textContent;row.appendChild(p)}
 var x=document.createElement('button');x.type='button';x.className='brhg-pill sit-pop-close';x.textContent='✕ Close';
 x.setAttribute('aria-label','Close this situation');row.appendChild(x);head.appendChild(row);
 body.insertBefore(head,body.firstChild);body.scrollTop=0;x.focus()}
document.addEventListener('toggle',function(e){var d=e.target;
 if(!d.classList||!d.classList.contains('sit'))return;
 if(d.open)open(d);else if(cur===d)close(false)},true);
bd.addEventListener('click',function(){close(true)});
document.addEventListener('click',function(e){if(e.target.closest('.sit-pop-close'))close(true)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&cur)close(true)});
})();
