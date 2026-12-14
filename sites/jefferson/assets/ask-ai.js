/* ask-ai.js: phase 2 helper for Ask the Hub. Does nothing unless /api/ask says {on:true}
   (the Workers AI binding is added on the Pages project; see docs/DEPLOY-PLAN.md).
   The phone still does the matching and the crisis check first. The helper only re-orders the phone's own top 30 cards
   and writes the "What we heard" line. Every id it returns is checked against the cards we sent. */
(function(){'use strict';
if(typeof rank!=='function'||typeof concepts!=='function'||typeof ALL==='undefined')return;
var on=false,timer=null,busy=false,seq=0,out=document.getElementById('out'),qEl=document.getElementById('q');if(!out||!qEl)return;
fetch('/api/ask',{headers:{accept:'application/json'}}).then(function(r){return r.ok?r.json():null}).then(function(j){on=!!(j&&j.on);if(on&&qEl.value.trim())go()}).catch(function(){});
new MutationObserver(function(){if(!on||busy)return;clearTimeout(timer);timer=setTimeout(go,650)}).observe(out,{childList:true});
function go(){var q=qEl.value.trim(),my=++seq;if(!q)return;
 try{var nq=norm(q);if(CRISIS.some(function(r){return r.test(nq)}))return;
   /* r38: safety words never go to the AI helper either */
   if(typeof SAFETY!=='undefined'&&SAFETY.some(function(r){return r.test(nq)}))return;
   if(window.HUBWORDS&&(HUBWORDS.crisis(q)||HUBWORDS.safety(q)))return;
   if(window.BRHUrgent&&BRHUrgent.safety38&&BRHUrgent.safety38(q))return;
   /* r38: anything the Hub's crisis check flags (any panel) stays on the phone */
   if(window.BRHUrgent&&typeof BRHUrgent.tier==='function'){var t38=BRHUrgent.tier(q);if(t38&&t38.tier&&t38.tier!=='none')return}
   if(window.BRHUrgent&&typeof BRHUrgent.kind==='function'&&/^(emergency|crisis|safety)$/.test(BRHUrgent.kind(q)||''))return;
   if(window.BRHNeed&&typeof BRHNeed.urgent==='function'&&BRHNeed.urgent(q))return}catch(_){return}
 var r=rank(q,concepts(q)).slice(0,30);if(!r.length)return;
 var cards=r.map(function(x){return {id:'c'+ALL.indexOf(x.s),t:x.s.t}});
 fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:q,cards:cards})})
 .then(function(res){return res.ok?res.json():null}).then(function(a){if(!a||my!==seq||a.crisis)return;
  var ok={};cards.forEach(function(c){ok[c.id]=1});var ids=(a.ids||[]).filter(function(i){return ok[i]});
  busy=true;try{
   var heard=out.querySelector('.heard');if(heard&&a.line){heard.textContent=a.line;var n=heard.parentNode.querySelector('.note');if(n)n.textContent="Written by the Hub's helper from the cards below. It can only point to what is on the Hub."}
   if(ids.length){var old=document.getElementById('ai-best');if(old)old.remove();var d=document.createElement('div');d.id='ai-best';d.className='brhg-glass card';
    d.innerHTML='<h2>'+(lang==='es'?'Lo que mejor encaja':'Best fit')+'</h2>'+ids.map(function(i){return sitBlock(ALL[+i.slice(1)])}).join('');
    var first=out.querySelector('.card:not(.crisis)');if(first&&first.nextSibling)out.insertBefore(d,first.nextSibling);else out.appendChild(d)}
  }finally{setTimeout(function(){busy=false},0)}}).catch(function(){})}
})();
