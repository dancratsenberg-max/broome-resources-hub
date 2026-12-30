/* guide-chain.js (Sarge, Dec 29 2026; Dan: the site should flow through all seven stages, not stop at "here are the places").
   On step-by-step guides and answer pages it adds: save buttons on the places the page names (My List), the Hub tools for those
   places' shelves, and links between guides and answer pages. Data: /data/guide-chain.json (tools/guide_chain.py at build time).
   Safety topics get no save buttons. Changes no existing section, search, saving or crisis code. No outside calls. */
(function(){'use strict';
var key=location.pathname.replace(/^\//,'');if(!/\.html$/.test(key))key+='.html';
if(!/^(situations\/guide|answers)\//.test(key))return;
var main=document.querySelector('main')||document.body;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var css=document.createElement('style');css.textContent='.gc-box{margin:22px 0;padding:14px 16px;border-radius:14px;border:1px solid rgba(20,33,61,.25)}.gc-box h2{margin:0 0 8px}.gc-box ul{list-style:none;margin:0 0 6px;padding:0}.gc-box li{margin:0 0 8px}.gc-box a{font-weight:700}.gc-kind{font-weight:400;font-size:.9em;opacity:.85;margin-left:6px}.gc-save{display:inline-block;min-height:44px;margin:6px 8px 0 0;padding:8px 14px;border-radius:9999px;border:2px solid currentColor;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer}.gc-save[aria-pressed="true"]{background:#14406e;color:#fff;border-color:#14406e}.gc-all{margin:0 0 12px}.gc-note{margin:6px 0 0;font-size:.95em}';document.head.appendChild(css);
function store(cb){if(window.BRHMyList)return cb();var s=document.createElement('script');s.src='/mylist-store.js';s.onload=function(){if(window.BRHMyList)cb()};document.head.appendChild(s)}
function isSaved(id){try{return window.BRHMyList.isSaved(id)}catch(e){return false}}
function paint(b){var on=isSaved(b.dataset.gcId);b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'Saved to My List \u2713':'Save to My List'}
function addButtons(scope){var seen={},ids=[];Array.prototype.forEach.call(scope.querySelectorAll('a[href^="/place/"]'),function(a){var id=decodeURIComponent(a.getAttribute('href').split('/place/')[1].split(/[?#]/)[0]);if(!id||seen[id])return;var card=a.closest('.card,.fp-card,article,li')||a.parentNode;if(card.querySelector('.gc-save'))return;seen[id]=1;ids.push(id);
  var b=document.createElement('button');b.type='button';b.className='gc-save';b.dataset.gcId=id;b.setAttribute('aria-label','Save '+a.textContent.trim()+' to My List');paint(b);
  b.addEventListener('click',function(){try{window.BRHMyList.toggle(id)}catch(e){}paint(b);status.textContent=isSaved(id)?'Saved. It is in My List on this device.':'Removed from My List.'});card.appendChild(b)});return ids}
var status=document.createElement('p');status.className='gc-note';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
function saves(){var where=document.getElementById('where');var scope=where?where.parentNode:main;var ids=addButtons(scope);
  if(ids.length>1&&!document.querySelector('.gc-all')){var all=document.createElement('p');all.className='gc-all';var b=document.createElement('button');b.type='button';b.className='gc-save';b.textContent='Save all '+ids.length+' places to My List';
    b.addEventListener('click',function(){var list=[];Array.prototype.forEach.call(main.querySelectorAll('.gc-save[data-gc-id]'),function(x){if(list.indexOf(x.dataset.gcId)<0)list.push(x.dataset.gcId)});list.forEach(function(id){try{if(!isSaved(id))window.BRHMyList.add(id)}catch(e){}});Array.prototype.forEach.call(main.querySelectorAll('.gc-save[data-gc-id]'),paint);status.innerHTML='Saved '+list.length+' places. <a href="/my-list/">Open My List</a>'});
    all.appendChild(b);all.appendChild(status);var h=where||main.querySelector('.cards');if(h&&h.parentNode)h.parentNode.insertBefore(all,h.nextSibling);else main.appendChild(all)}
  if(!status.parentNode){var first=main.querySelector('.gc-save');if(first)first.parentNode.appendChild(status)}}
fetch('/data/guide-chain.json?v=20261229a').then(function(r){if(!r.ok)throw Error();return r.json()}).then(function(D){var g=D[key];if(!g)return;
  if(g.tools.length||g.more.length){var sec=document.createElement('section');sec.id='gc-next';sec.className='gc-box';var h='';
    if(g.tools.length)h+='<h2>Tools that can help</h2><ul>'+g.tools.map(function(t){return '<li><a href="/'+esc(t[1])+'">'+esc(t[0])+'</a></li>'}).join('')+'</ul>';
    if(g.more.length)h+='<h2>'+(/^answers\//.test(key)?'Step by step for this':'More answers about this')+'</h2><ul>'+g.more.map(function(t){return '<li><a href="/'+esc(t[1])+'">'+esc(t[0])+'</a><span class="gc-kind">'+esc(t[2])+'</span></li>'}).join('')+'</ul>';
    sec.innerHTML=h;var anchor=document.getElementById('related')||document.getElementById('sources')||main.querySelector('.hub-disclaimer');if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(sec,anchor);else main.appendChild(sec)}
  if(!g.nosave)store(function(){saves();var n=0,t=setInterval(function(){saves();if(++n>=6)clearInterval(t)},700);window.addEventListener('brh-mylist-updated',function(){Array.prototype.forEach.call(main.querySelectorAll('.gc-save[data-gc-id]'),paint)})})
}).catch(function(){});
})();
