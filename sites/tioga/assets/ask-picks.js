/* ask-picks.js: Dan's multi-pick rule on Ask the Hub. Every situation card the search shows gets "Add to my plan";
   picks are shared with Real-Life Situations and the combined plan (window.BRHPicks). */
(function(){'use strict';var out=document.getElementById('out');if(!out||!window.BRHPicks)return;
function deck(){out.querySelectorAll('.sit .sithead').forEach(function(h){if(h.querySelector('[data-pick]'))return;var t=h.querySelector('h3');if(!t)return;
 var b=document.createElement('button');b.type='button';b.className='brhg-pill pickb';b.dataset.pick='r:'+t.textContent.trim();b.dataset.pickT=t.textContent.trim();h.appendChild(b)});BRHPicks.paint()}
new MutationObserver(function(){clearTimeout(deck.t);deck.t=setTimeout(deck,60)}).observe(out,{childList:true,subtree:true});deck()})();
