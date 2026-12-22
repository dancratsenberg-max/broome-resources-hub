/* fms-places.js (Dan, Dec 17): "Search with my picks" ends at real places.
   A refined search over every listing in the county (data/match-index.json):
   - Life area narrows to that area's topics. "Help for" requires that group. Typed words must appear.
   - About-you picks rank places that serve them (veterans, Medicaid, SNAP, recovery, seniors...) first.
   Shows the best places with why they matched, a link to each place's page and a call button. */
(function(){'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var IDX=null,loading=null,shown=30,last=null;
var LABEL={vet:'Veterans',senior:'Older adults',youth:'Kids and youth',disab:'Disability',deaf:'Deaf / hard of hearing',blind:'Blind / low vision',recov:'Recovery',mh:'Mental health',preg:'Pregnancy',baby:'Babies',family:'Families',medicaid:'Medicaid / no insurance',medicare:'Medicare',snap:'Food help',ssi:'SSI / SSDI',heap:'Heat and utilities',housing:'Housing',work:'Jobs',cash:'DSS / cash help',immig:'New to the U.S.',lgbtq:'LGBTQ+',reentry:'Coming home',free:'Free or low cost',legal:'Legal help',ride:'Rides and transportation',lang:'Language help'};
var DOOR={'veterans':'vet','older-adults':'senior','disabilities':'disab','new-to-the-us':'immig','lgbtq':'lgbtq','young-people':'youth','coming-home':'reentry'};
/* about-you pick -> tags it should pull toward (weights) */
var PICK={
 age:{u13:{youth:2},'13-17':{youth:2},'18-24':{youth:1,work:1},'60':{senior:2}},
 inc:{none:{free:1,cash:1,snap:1},pov:{free:1,snap:1,cash:1}},
 ben:{ssi:{ssi:2,disab:1},ssdi:{ssi:2,disab:1},snap:{snap:2},cash:{cash:2},heap:{heap:2},hous:{housing:2},ui:{work:2}},
 ins:{none:{medicaid:2,free:1},mcaid:{medicaid:2},mcare:{medicare:2,senior:1},oth:{}},
 cit:{gc:{immig:2},ref:{immig:2},oth:{immig:2},any:{immig:1,free:1}},
 hh:{par:{family:2,youth:1},care:{senior:1,disab:1}},
 vet:{vet:{vet:3},srv:{vet:3},fam:{vet:2,family:1}},
 dis:{phys:{disab:2},blind:{blind:3,disab:1},deaf:{deaf:3,disab:1},idd:{disab:2},mh:{mh:2},recov:{recov:3},chron:{disab:1},gen:{disab:2}},
 rec:{use:{recov:3},tx:{recov:3},peer:{recov:3,mh:1},od:{recov:3},fam:{recov:2,family:1}},
 preg:{preg:{preg:3},baby:{baby:3},tod:{baby:2,family:1}},
 ride:{bus:{ride:2},need:{ride:3},acc:{ride:3,disab:1},med:{ride:3,medicaid:1}},
 lang:{es:{lang:3},oth:{lang:2,immig:1},interp:{lang:3},asl:{lang:2,deaf:3}}
};
var STOP={i:1,a:1,an:1,the:1,and:1,or:1,to:1,of:1,in:1,on:1,for:1,my:1,me:1,is:1,it:1,need:1,want:1,help:1,get:1,with:1,at:1,from:1,some:1,im:1,can:1,cant:1,dont:1,where:1,how:1,find:1};
function load(){ if(IDX) return Promise.resolve(IDX); if(loading) return loading;
  loading=fetch('/data/match-index.json?v=20261217ac').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){IDX=j;IDX.ti={};j.tags.forEach(function(t,i){IDX.ti[t]=i});
   /* rarer tags count more (an interpreter match means more than a 'free' match) */
   var N=j.items.length,df=j.tags.map(function(){return 0});j.items.forEach(function(it){for(var i=0;i<df.length;i++)if(it[6]&(1<<i))df[i]++});
   IDX.idf=df.map(function(d){return Math.max(0.6,Math.min(2.2,Math.log((N+1)/(d+1))/2))});
   /* leisure and business topics rank below services unless you chose a life area or typed something */
   var LZ=/arts|restaurant|dining|shopping|retail|entertainment|fun|sport|outdoor|adventure|travel|attraction|club|worship|faith|manufactur|professional|business|automotive|agricultur|farm|trades|property|media|park|grocer/;
   IDX.leis=j.lanes.map(function(l){return LZ.test(l)});return j}).catch(function(){loading=null;return null}); return loading; }
function box(){ var b=$('#fms-places'); if(b) return b; var f=$('#find'); if(!f) return null;
  b=document.createElement('section'); b.id='fms-places'; b.className='brhg-glass'; b.hidden=true; f.parentNode.insertBefore(b,f.nextSibling); return b; }
function words(q){return String(q||'').toLowerCase().replace(/[^a-z0-9\s'-]/g,' ').split(/\s+/).filter(function(w){return w.length>2&&!STOP[w]}).map(function(w){return w.replace(/(ies)$/,'y').replace(/(s)$/,'')})}
function fromPage(p){
  var sels=document.querySelectorAll('.fms-pick select'), area=sels[0], door=sels[1];
  var D=window.FMS&&FMS.data&&FMS.data(), lanes=null, areaName='';
  if(area&&area.value!==''&&area.value!=='-1'&&D&&D.folders[+area.value]){var f=D.folders[+area.value];areaName=f.name;lanes=f.topics||[];}
  var need=door&&door.value&&door.value!=='-1'&&DOOR[door.value]?DOOR[door.value]:null;
  var inp=$('#sit-search-input');
  return {A:p.A||{},lanes:lanes,areaName:areaName,need:need,q:inp&&inp.value};
}
function compute(o){
  var A=o.A||{}, areaName=o.areaName||'', lanes=null;
  if(o.lanes){lanes={};o.lanes.forEach(function(s){var i=IDX.lanes.indexOf(s);if(i>=0)lanes[i]=1});}
  var need=o.need||null, qw=words(o.q); var sw=words(o.soft);
  var W={}; Object.keys(A).forEach(function(k){(A[k]||[]).forEach(function(v){var m=(PICK[k]||{})[v]||{};Object.keys(m).forEach(function(t){W[t]=Math.max(W[t]||0,m[t])})})});
  var wt=Object.keys(W).map(function(t){return [IDX.ti[t],W[t],t]}).filter(function(x){return x[0]!=null});
  var needBit=need!=null?(1<<IDX.ti[need]):0;
  if(!lanes&&!needBit&&!qw.length&&!wt.length) return {none:true};
  var out=[];
  IDX.items.forEach(function(it){
    if(lanes&&!lanes[it[4]]) return;
    if(needBit&&!(it[6]&needBit)) return;
    var s=0,why=[];
    if(qw.length){var t=(it[1]+' '+it[5]+' '+it[7]).toLowerCase(),h=0;qw.forEach(function(w){if(t.indexOf(w)>=0)h++});if(!h)return;s+=h*3;}
    if(sw.length){var t2=(it[1]+' '+it[5]+' '+it[7]).toLowerCase();sw.forEach(function(w){if(t2.indexOf(w)>=0)s+=2});}
    var nt=0,bb=it[6];while(bb){nt+=bb&1;bb>>>=1}var spread=nt>6?Math.sqrt(6/nt):1; /* places that mention everything count less */
    var hitT=0;wt.forEach(function(x){if(it[6]&(1<<x[0])){s+=x[1]*IDX.idf[x[0]]*spread;why.push(x[2]);hitT++}});
    if(hitT>1) s+=hitT*0.8;
    if(!lanes&&!qw.length&&IDX.leis[it[4]]) s-=4;
    if(!qw.length&&!lanes&&!needBit&&!why.length) return;
    if(wt.length&&!why.length&&!qw.length) s-=0.5;
    if(it[3]) s+=0.3;
    if(needBit) why.unshift(need);
    out.push([s,it,why]);
  });
  out.sort(function(a,b){return b[0]-a[0]||a[1][1].localeCompare(b[1][1])});
  return {list:out,areaName:areaName,need:need,qw:qw,wt:wt};
}
var FROM=/\/situations\/guide\//.test(location.pathname)?'guide':'fms';
function plink(it,why){return '/place/'+encodeURIComponent(it[0])+'?from='+FROM+(why.length?'&why='+why.slice(0,4).join(','):'')}
function card(r){var it=r[1],why=r[2].filter(function(x,i,a){return a.indexOf(x)===i});
  return '<article class="fp-card"><h3><a href="'+plink(it,why)+'">'+esc(it[1])+'</a></h3>'+
   '<p class="fp-meta">'+esc([it[5],it[2]].filter(Boolean).join(' · '))+'</p>'+
   (it[7]?'<p class="fp-what">'+esc(it[7])+'</p>':'')+
   (why.length?'<p class="fp-why">'+why.slice(0,4).map(function(t){return '<span>'+esc(LABEL[t]||t)+'</span>'}).join('')+'</p>':'')+
   '<p class="fp-act">'+(it[3]?'<a class="brhg-pill" href="tel:'+it[3].replace(/-/g,'')+'">Call '+esc(it[3])+'</a>':'')+'<a class="brhg-pill brhg-pill--gold" href="'+plink(it,why)+'">Open ›</a></p></article>'}
function render(){var b=box();if(!b||!last)return;var R=last;
  if(R.none){b.hidden=true;return}
  var n=R.list.length;
  var head='<div class="fp-head"><h2>Places that fit</h2><p class="fp-small">'+(n?n.toLocaleString()+' place'+(n>1?'s':'')+' match'+(n>1?'':'es')+' what you picked'+(R.areaName?' in '+esc(R.areaName):'')+'. The closest matches are first. Call to check hours and who qualifies.':'No places match all of that yet. Try fewer picks or a different life area.')+'</p></div>';
  b.innerHTML=head+(n?'<div class="fp-grid">'+R.list.slice(0,shown).map(card).join('')+'</div>'+(n>shown?'<p><button type="button" class="brhg-pill fp-more">Show more places</button></p>':''):'')+
   '<p class="fp-small fp-sit">Situations like yours are below, with step-by-step guides. <a href="#" class="fp-jump">Jump to situations ›</a></p>';
  b.hidden=false;
}
document.addEventListener('click',function(e){
  if(e.target.closest&&e.target.closest('.fp-more')){shown+=30;render();return}
  if(e.target.closest&&e.target.closest('.fp-jump')){e.preventDefault();var t=$('#count')||$('#list');if(t)t.scrollIntoView({behavior:'smooth',block:'start'});return}
  if(e.target.closest&&e.target.closest('.fms-clear')){last=null;var b=$('#fms-places');if(b)b.hidden=true}
});
window.HubMatch={load:load,rank:function(o){return IDX?compute(o):null},card:card,LABEL:LABEL};
function state(){var sels=document.querySelectorAll('.fms-pick select'),inp=$('#sit-search-input');return {area:sels[0]?sels[0].value:'',door:sels[1]?sels[1].value:'',q:inp?inp.value:'',t:Date.now(),y:0}}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('#fms-places .fp-card a');if(!a)return;try{var st=state();st.y=window.scrollY;sessionStorage.setItem('fms-back',JSON.stringify(st))}catch(_){}} ,true);
function restore(n){var st=null;try{st=JSON.parse(sessionStorage.getItem('fms-back')||'null')}catch(_){}
  if(!st&&location.hash!=='#results')return; if(st&&Date.now()-st.t>2*3600*1000){sessionStorage.removeItem('fms-back');return}
  var sels=document.querySelectorAll('.fms-pick select'),go=$('.fms-go-btn');
  if(!go||sels.length<2||!(window.FMS&&FMS.data&&FMS.data())){if((n||0)<60)setTimeout(function(){restore((n||0)+1)},200);return}
  sessionStorage.removeItem('fms-back');
  if(st){if(st.area!=null&&sels[0].value!==st.area){sels[0].value=st.area;sels[0].dispatchEvent(new Event('change',{bubbles:true}))}
    if(st.door!=null&&sels[1].value!==st.door){sels[1].value=st.door;sels[1].dispatchEvent(new Event('change',{bubbles:true}))}
    var inp=$('#sit-search-input');if(inp&&st.q){inp.value=st.q;inp.dispatchEvent(new Event('input',{bubbles:true}))}}
  setTimeout(function(){go.click()},250);
}
if(!/\/situations\/guide\//.test(location.pathname)){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){restore(0)});else restore(0);
  window.addEventListener('pageshow',function(e){if(e.persisted){try{sessionStorage.removeItem('fms-back')}catch(_){}}});}
// Crisis panel first (Vinny, Dec 22): when urgent words have put the help panel on screen, a search must never scroll it away.
function helpFirst(t){var p=[].filter.call(document.querySelectorAll('.brh-urgent-search'),function(e){return !e.hidden&&e.offsetParent})[0];
  if(p&&t&&(p.compareDocumentPosition(t)&4)){p.style.scrollMarginTop='12px';return p}return t}
window.FMS_PLACES=function(p){ var b=box(); if(b){b.hidden=false;b.innerHTML='<p class="fp-small">Finding places that fit…</p>'}
  return load().then(function(){ if(!IDX){if(b)b.hidden=true;return} shown=30; last=compute(fromPage(p)); render(); var t=$('#fms-places'); if(t&&!t.hidden) helpFirst(t).scrollIntoView({behavior:'smooth',block:'start'}); }); };
})();
