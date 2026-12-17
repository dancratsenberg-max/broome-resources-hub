/* guide-places.js (Dan, Dec 17): step-by-step guides show "Places that fit you" from the same refined search as
   Find My Situation: this guide's topics, its own words, and the Narrow it down picks saved on this device. */
(function(){'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function start(){
  if(!window.HubMatch) return setTimeout(start,150);
  var slug=(location.pathname.split('/').pop()||'').replace(/\.html$/,''); if(!slug||slug==='index') return;
  var A={},W=[]; try{A=JSON.parse(localStorage.getItem('fms-rf2')||'{}')||{};W=(JSON.parse(localStorage.getItem('fms-rf2-out')||'{}')||{}).w||[]}catch(e){}
  var h1=$('main h1'); var title=h1?h1.textContent:'';
  Promise.all([fetch('/data/guide-lanes.json?v=20261217ab').then(function(r){return r.ok?r.json():{}}).catch(function(){return {}}),HubMatch.load()]).then(function(v){
    var lanes=v[0][slug]; if(!lanes||!lanes.length) return;
    var R=HubMatch.rank({A:A,lanes:lanes,soft:title}); if(!R||!R.list||!R.list.length) return;
    var sec=document.createElement('section'); sec.id='places-for-you'; sec.className='gp';
    var picked=Object.keys(A).length;
    sec.innerHTML='<h2>'+(picked?'Places that fit you':'Places for this')+'</h2>'+
      '<p class="fp-small">'+(picked?'Ranked for what you told us'+(W.length?' ('+esc(W.slice(0,4).join(', '))+(W.length>4?'…':'')+')':'')+'. <a href="/situations/index.html#refine">Change ›</a>':'Tell us a little about you and these line up for you. <a href="/situations/index.html#refine">Narrow it down ›</a>')+' Call to check hours and who qualifies.</p>'+
      '<div class="fp-grid">'+R.list.slice(0,9).map(HubMatch.card).join('')+'</div>'+
      (R.list.length>9?'<p class="fp-small"><a href="/situations/index.html#refine">See all '+R.list.length.toLocaleString()+' places in Find My Situation ›</a></p>':'');
    var anchor=document.getElementById('related')||document.getElementById('sources');
    if(anchor) anchor.parentNode.insertBefore(sec,anchor); else (document.querySelector('main')||document.body).appendChild(sec);
    var toc=document.querySelector('nav.toc'); if(toc&&!toc.querySelector('a[href="#places-for-you"]')){var a=document.createElement('a');a.href='#places-for-you';a.textContent=picked?'Places that fit you':'Places for this';var rel=toc.querySelector('a[href="#related"]');toc.insertBefore(a,rel||null);}
  });
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
