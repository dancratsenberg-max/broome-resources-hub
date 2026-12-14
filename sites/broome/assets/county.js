/* county.js — shows the next events on County Today & Events when the live events index is reachable (same origin). */
(function(){var box=document.getElementById('coming-up'),el=document.getElementById('events');if(!box)return;
fetch('/data/events96-index.json').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){var a=Array.isArray(d)?d:(d.events||d.items||[]),now=new Date().toISOString().slice(0,10);
 a=a.filter(function(x){var dt=x.date||x.start||x.d||'';return dt&&String(dt).slice(0,10)>=now}).sort(function(x,y){return String(x.date||x.start||x.d).localeCompare(String(y.date||y.start||y.d))}).slice(0,8);
 if(!a.length)return;var e=(window.BRH_SHELL||{}).esc||String;el.innerHTML=a.map(function(x){return '<div class="ev brhg-glass"><b>'+e(x.title||x.name||x.t)+'</b><span>'+e(String(x.date||x.start||x.d).slice(0,16).replace('T',' '))+(x.town||x.where?' · '+e(x.town||x.where):'')+'</span></div>'}).join('');box.hidden=false}).catch(function(){});})();
