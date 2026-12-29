/* place-from.js (Dan, Dec 17)
   Every place page: "How this place can help" — each need this place serves, with the line from its own
   description that shows it (/place/h/<shard>.json, built by tools/match/build_match.py).
   Opened from "Places that fit": the needs you picked are highlighted first, plus "‹ Back to your results"
   (or "‹ Back to the guide"). */
(function(){'use strict';
var q=new URLSearchParams(location.search), from=q.get('from'), why=(q.get('why')||'').split(',').filter(Boolean);
var LABEL={vet:'Veterans',senior:'Older adults',youth:'Kids and youth',disab:'Disability',deaf:'Deaf / hard of hearing',blind:'Blind / low vision',recov:'Recovery',mh:'Mental health',preg:'Pregnancy',baby:'Babies',family:'Families',medicaid:'Medicaid / no insurance',medicare:'Medicare',snap:'Food help',ssi:'SSI / SSDI',heap:'Heat and utilities',housing:'Housing',work:'Jobs',cash:'DSS / cash help',immig:'New to the U.S.',lgbtq:'LGBTQ+',reentry:'Coming home',legal:'Legal help',ride:'Rides and transportation',lang:'Language help'};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function placeId(){var m=/\/place\/([A-Za-z]+-\d+|[^\/?#]+)/.exec(location.pathname);return m?decodeURIComponent(m[1]):(q.get('id')||'')}
function shard(id){var d=String(id).replace(/\D/g,'');return d?String(Math.floor(parseInt(d,10)/100)):'x'}
function go(tries){
  var h1=document.querySelector('.wk h1');
  if(!h1||!h1.textContent.trim()){ if((tries||0)<40) setTimeout(function(){go((tries||0)+1)},150); return; }
  if(document.getElementById('pf-box')) return;
  var box=document.createElement('div'); box.id='pf-box';
  if(from==='fms') box.innerHTML='<p class="pf-back"><a class="pf-btn" href="/situations/index.html#results" onclick="if(document.referrer.indexOf(location.host+\'/situations/\')>=0){history.back();return false}">‹ Back to your results</a></p>';
  else if(from==='guide'&&document.referrer) box.innerHTML='<p class="pf-back"><a class="pf-btn" href="'+esc(document.referrer)+'" onclick="history.back();return false">‹ Back to the guide</a></p>';
  /* Dec 28 Sarge (Tally U29): name and contact first; the back link stays above the name, the matched needs go below the quick facts */
  var back=box.querySelector('.pf-back');if(back){h1.parentNode.insertBefore(back,h1)}
  var facts=h1.parentNode.querySelector('.wk-box')||h1.parentNode.querySelector('dl.basic');
  if(facts&&facts.parentNode)facts.parentNode.insertBefore(box,facts.nextSibling);else h1.parentNode.insertBefore(box,h1.nextSibling);
  var id=placeId(); if(!id) return;
  Promise.all([fetch('/place/h/'+shard(id)+'.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return {}}),
               fetch('/data/match-tags.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})]).then(function(v){
    var H=v[0][id]||{}, P=v[1], keys=Object.keys(H);
    var rk=function(t){var i=why.indexOf(t);return i<0?99:i};keys.sort(function(a,b){return rk(a)-rk(b)});
    var missing=why.filter(function(t){return !H[t]});
    if(!keys.length&&!missing.length) return;
    function line(t){var s=H[t],html=esc(s);try{var m=new RegExp(P[t],'i').exec(s);if(m){html=esc(s.slice(0,m.index))+'<mark>'+esc(m[0])+'</mark>'+esc(s.slice(m.index+m[0].length))}}catch(e){}
      return '<li'+(why.indexOf(t)>=0?' class="pf-hit"':'')+'><b>'+esc(LABEL[t]||t)+'</b> <span>“'+html+'”</span></li>'}
    var w=document.createElement('section'); w.className='pf-why'; w.setAttribute('aria-label','How this place can help');
    w.innerHTML='<p><b>How this place can help</b>'+(why.length?' <span class="pf-sub">· what you picked is first</span>':'')+'</p><ul>'+keys.slice(0,8).map(line).join('')+
      missing.map(function(t){return '<li class="pf-hit"><b>'+esc(LABEL[t]||t)+'</b> <span>This came from the listing\'s name or category. Call to check it fits.</span></li>'}).join('')+'</ul>'+
      '<p class="pf-note">In this place\'s own words. Call to check hours and who qualifies.</p>';
    box.appendChild(w);
  });
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){go(0)}); else go(0);
})();
