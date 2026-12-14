/* food-board.js: the post-in board on County Today (Dan, food heads-ups first). Shows ONLY what the alerts Worker's
   /api/board returns: posts the desk OK'd that have not expired. Residents cannot post here. Hidden while empty or off. */
(function(){'use strict';
var box=document.getElementById('food-board');if(!box)return;
var C=(location.hostname.match(/^(tioga|jefferson)/)||['broome'])[0],NAME=C.charAt(0).toUpperCase()+C.slice(1);
function el(t,txt,p,cls){var e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;if(p)p.appendChild(e);return e}
function when(p){if(p.kind==='now')return 'Today'+(p.start?' · '+p.start+(p.end?' to '+p.end:''):'');
 var d=p.date?new Date(p.date+'T12:00:00'):null;return (d&&!isNaN(d)?d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):(p.when||''))+(p.start?' · '+p.start+(p.end?' to '+p.end:''):'')}
fetch('https://alerts.resourcehubs.org/api/board?county='+encodeURIComponent(NAME)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){
 var posts=(d&&Array.isArray(d.posts)?d.posts:[]).slice(0,12);if(!posts.length)return;
 var list=box.querySelector('.ev-list');list.textContent='';
 posts.forEach(function(p){var c=el('div','',list,'ev-card brhg-glass');
  el('b',p.title||p.text||'',c);
  el('div',[p.org,p.place,when(p)].filter(Boolean).join(' · '),c,'ev-meta');
  if(p.title&&p.text)el('p',p.text,c);
  if(p.kind==='headsup')el('span','Heads-up',c,'ev-tag')});
 box.hidden=false}).catch(function(){});
})();
