var brhTel=window.brhTel=window.brhTel||function(s){/*r88: dial the first real number in the text*/s=String(s==null?'':s);var m=/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(s);return m?'+1'+m[1]+m[2]+m[3]:s.replace(/[^\d+]/g,'')};
var BRH_TPM={"addiction-and-recovery":"cat/addiction-and-recovery.html","automotive-and-vehicles":"cat/automotive-and-vehicles.html","banking-and-personal-finance":"cat/banking-and-personal-finance.html","child-care-children-and-youth":"cat/child-care-children-and-youth.html","clubs-and-shared-interests":"cat/clubs-and-shared-interests.html","community-meals":"cat/community-meals.html","community-organizations-leaders-and-groups":"conn/community-organizations-leaders-and-groups.html","dental-vision-and-hearing":"cat/dental-vision-and-hearing.html","disability-and-accessibility":"cat/disability-and-accessibility.html","education-and-learning":"cat/education-and-learning.html","emergency-shelter":"cat/emergency-shelter.html","employment-and-careers":"cat/employment-and-careers.html","end-of-life-and-remembrance":"cat/end-of-life-and-remembrance.html","everyday-essentials":"cat/everyday-essentials.html","food-assistance":"cat/food-assistance.html","government-and-public-services":"cat/government-and-public-services.html","groceries-and-food-stores":"cat/groceries-and-food-stores.html","healthcare":"cat/healthcare.html","home-property-and-trades":"cat/home-property-and-trades.html","housing":"cat/housing.html","housing-vouchers-and-application-help":"conn/housing-vouchers-and-application-help.html","legal-help-and-rights":"cat/legal-help-and-rights.html","medication-and-coverage":"cat/medication-and-coverage.html","meetings-and-support-groups":"cat/meetings-and-support-groups.html","mental-health":"cat/mental-health.html","money-bills-and-benefits":"cat/money-bills-and-benefits.html","parks-and-outdoor-places":"cat/parks-and-outdoor-places.html","personal-care":"cat/personal-care.html","pets-and-animals":"cat/pets-and-animals.html","pregnancy-and-new-parents":"cat/pregnancy-and-new-parents.html","public-facilities-and-utilities":"cat/public-facilities-and-utilities.html","rehabilitation-and-daily-care":"cat/rehabilitation-and-daily-care.html","safety-and-crisis-help":"cat/safety-and-crisis-help.html","seniors":"cat/seniors.html","seniors-and-veterans-discounts":"conn/seniors-and-veterans-discounts.html","shopping-and-retail":"cat/shopping-and-retail.html","technology-and-communications":"cat/technology-and-communications.html","transportation-and-getting-around":"cat/transportation-and-getting-around.html","veterans":"cat/veterans.html"};function BRH_TP(s){return BRH_TPM[s]?"/"+BRH_TPM[s]:"/cat/"+s+".html"}
/* plan.js: one combined plan from every picked situation (Dan, Dec 7). Ready situations bring their graded places;
   ledger situations bring the topics that hold places. Places merge by listing id, no repeats.
   "Save my whole plan" -> places through BRHMyList only; one step per situation in brh_workspace_tasks_v1;
   one brh_mylist_plans_v1 entry per situation (My List shows them together). */
(function(){'use strict';
var R=document.documentElement.dataset.root,$=function(s){return document.querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var D,RD,C,BYT={},BYID={};
function note(m){if(window.BRH_SHELL&&BRH_SHELL.note)BRH_SHELL.note(m)}
function topicName(slug){var c=C&&C.categories.filter(function(x){return x.slug===slug})[0];return c?c.name:slug.replace(/-/g,' ')}
function resolve(p){if(p.k.indexOf('r:')===0){var s=BYT[p.k.slice(2).toLowerCase()];return s?{p:p,ready:s,t:s.t}:{p:p,t:p.t}}
 var it=BYID[p.k.slice(2)];return it?{p:p,lead:it,t:it[1]}:{p:p,t:p.t}}
function render(){var picks=BRHPicks.list().map(resolve);
 $('#picked').innerHTML=picks.length?picks.map(function(x){return '<span>'+esc(x.t)+' <button type="button" class="brhg-pill" data-rm="'+esc(x.p.k)+'" aria-label="Take out '+esc(x.t)+'">✕</button></span>'}).join(''):'<p>Nothing picked yet. Find what fits below, or <a href="'+R+'/situations/index.html#find" style="color:var(--brhg-gold)">browse Find My Situation</a>.</p>';
 if(!picks.length){$('#out').innerHTML='';return}
 var places={},order=[],topics={},torder=[];
 picks.forEach(function(x){
  if(x.ready)x.ready.options.forEach(function(o){var id=o.id||o.n;if(!places[id]){places[id]={o:o,for:[]};order.push(id)}if(places[id].for.indexOf(x.t)<0)places[id].for.push(x.t)});
  var f=x.lead?D.folders[x.lead[2]]:x.ready&&x.ready.fi>=0?D.folders[x.ready.fi]:null;
  (f?f.topics:[]).forEach(function(t){if(!topics[t]){topics[t]=[];torder.push(t)}if(topics[t].indexOf(x.t)<0)topics[t].push(x.t)})});
 order.sort(function(a,b){return places[b].for.length-places[a].for.length});
 /* Sort into four tiers (Dan, Dec 7): Must = a place to start for each situation (and urgent needs first when it's
    happening today); Need = the other places; Should = where to look for the rest; Want = extras if they help.
    Only Must is open at first, so the page never shows everything at once. */
 var today=(function(){try{return sessionStorage.getItem('brh_fms_today')==='yes'}catch(e){return false}})();
 var must=[],mseen={};picks.forEach(function(x){if(x.ready&&x.ready.options[0]){var o=x.ready.options[0],id=o.id||o.n;if(!mseen[id]){mseen[id]=1;must.push(id)}}});
 var need=order.filter(function(id){return !mseen[id]});MUSTP=must.slice();NEEDP=need.slice();
 function card(id){var p=places[id],o=p.o;
   return '<div class="place"><b>'+esc(o.n)+'</b><div class="tags">'+p.for.map(function(t){return '<i>'+esc(t)+'</i>'}).join('')+'</div>'+(o.d?'<p>'+esc(o.d)+'</p>':'')+(o.a?'<p>'+esc(o.a)+'</p>':'')+(o.h?'<p>'+esc(o.h)+'</p>':'')+
   '<div class="row">'+(o.p?'<a class="brhg-pill" href="tel:'+esc(brhTel(o.p))+'">Call '+esc(o.p)+'</a>':'')+(o.w?'<a class="brhg-pill" href="'+esc(o.w)+'" target="_blank" rel="noopener">Website</a>':'')+(o.id?'<button type="button" class="brhg-pill" data-save="'+esc(o.id)+'">'+(window.BRHMyList&&BRHMyList.isSaved(o.id)?'★ Saved':'☆ Save')+'</button>':'')+'</div></div>'}
 function tier(id,tag,title,sub,body,open){return '<details class="card brhg-glass tier-box" id="tier-'+id+'"'+(open?' open':'')+'><summary><span class="tag '+id+'">'+tag+'</span> <b>'+title+'</b><small>'+sub+'</small></summary><div class="body">'+body+'</div></details>'}
 var h='<h2 class="brhg-h sorth" id="sort">Sorted for you</h2>';
 var mb=(today?'<p class="urg"><a href="'+R+'/situations/index.html#urgent-needs">Urgent needs: where to turn</a> comes first, because you said this is happening today. If you\'re in danger, <a href="'+R+'/index.html#crisis-help">talk to someone now (crisis lines on the homepage)</a>.</p>':'')+
  (must.length?must.map(card).join(''):'')+
  picks.filter(function(x){return !x.ready}).map(function(x){var f=x.lead?D.folders[x.lead[2]]:null;return '<p class="step">'+esc(x.t)+': start in '+(f?f.topics.slice(0,2).map(function(s){return '<a href="'+BRH_TP(s)+'">'+esc(topicName(s))+'</a>'}).join(' or '):'the Hub')+'.</p>'}).join('');
 h+=tier('must','Must','Start here','A place to start for each thing you picked. Call first to check.',mb||'<p>Nothing here yet.</p>',true);
 h+=tier('need','Need','More places that can help','If the first one doesn\'t work out. Places that help with more than one thing are listed first.',need.length?need.map(card).join(''):'<p class="none">No other hand-checked places yet for what you picked.</p>',false);
 h+=tier('should','Should','Where to look for the rest','Topics on the Hub that hold more places for what you picked.',torder.length?'<div class="row">'+torder.map(function(t){return '<a class="brhg-pill" href="'+BRH_TP(t)+'" title="For: '+esc(topics[t].join(', '))+'">'+esc(topicName(t))+'</a>'}).join('')+'</div>':'<p class="none">Nothing more to look at.</p>',false);
 h+=tier('want','Want','If it helps','Extras some people find useful.','<div class="row"><a class="brhg-pill" href="'+'/conn/peer-advocates-care-managers-and-navigators.html">Find someone to walk through it with me</a><a class="brhg-pill" href="'+R+'/tools/read-my-letter/index.html">Read a letter I got</a><a class="brhg-pill" href="'+R+'/situations/tell-us.html">Something\'s missing: tell us</a></div>',false);
 h+='<section class="card brhg-glass" id="plan"><h2>3 · My plan</h2><p>Save it all to My List. Each tier becomes a priority there (Must, Need, Should, Want), and you can add dates and notes.</p><div class="row"><button type="button" class="brhg-pill brhg-pill--gold" id="saveall">Save my plan to My List</button><button type="button" class="brhg-pill" onclick="window.print()">Print</button><a class="brhg-pill" href="'+R+'/situations/index.html#find">‹ Back to Find (your picks stay)</a></div></section>';
 $('#out').innerHTML=h;LEADP=[];
 var leads=picks.filter(function(x){return x.lead});if(!leads.length||!window.BRHPlaces)return;
 var tOf={};leads.forEach(function(x){tOf[x.lead[0]]=x.t});var seen={};order.forEach(function(id){seen[id]=1});
 BRHPlaces.forSits(leads.map(function(x){return x.lead[0]})).then(function(L){L=L.filter(function(x){return !seen[x.id]}).slice(0,12);if(!L.length)return;LEADP=L.slice(0,6).map(function(x){return x.id});
  return BRHPlaces.details().then(function(M){var sec=document.createElement('section');sec.className='card brhg-glass';sec.id='leadplaces';
   sec.innerHTML='<h2>More places for what you picked</h2>'+L.map(function(x){return BRHPlaces.card(x.id,M&&M.get(x.id),x.sits.map(function(s){return tOf[s]}))}).join('')+'<p style="font-size:14px">'+BRHPlaces.note+'</p>';
   var nb=document.querySelector('#tier-need .body');if(nb){var no=nb.querySelector('.none');if(no)no.remove();nb.appendChild(sec)}else $('#out').appendChild(sec)})})}
var LEADP=[],MUSTP=[],NEEDP=[];
function saveAll(){var picks=BRHPicks.list().map(resolve);if(!window.BRHMyList){note('Saving works on the Hub itself. This preview cannot save.');return}
 var n=0;picks.forEach(function(x){if(x.ready)x.ready.options.forEach(function(o){if(o.id&&!BRHMyList.isSaved(o.id)){BRHMyList.add(o.id);n++}})});
 LEADP.forEach(function(id){if(!BRHMyList.isSaved(id)){BRHMyList.add(id);n++}});
 try{var T=JSON.parse(localStorage.getItem('brh_workspace_tasks_v1')||'[]');if(!Array.isArray(T))T=[];var have={};T.forEach(function(t){have[t.planId+'|'+t.text]=1});
  var P=JSON.parse(localStorage.getItem('brh_mylist_plans_v1')||'{}')||{},today=new Date().toISOString().slice(0,10);
  picks.forEach(function(x,i){var pid='jefferson:'+(x.lead?x.lead[0]:'r-'+x.t.toLowerCase().replace(/\W+/g,'-').slice(0,60));
   var o0=x.ready&&x.ready.options[0],add=function(text,pr,rid,step){if(!have[pid+'|'+text]){have[pid+'|'+text]=1;T.push({id:'plan-'+Date.now().toString(36)+'-'+i+'-'+step,text:text,done:false,due:'',priority:pr,resourceId:rid||'',planId:pid,stepId:step})}};
   if(o0)add('Call '+o0.n+' (a place to start)',i===0?'must':'need',o0.id,'start');
   add('Work on: '+x.t,o0||i?'need':'must',o0&&o0.id,'work');
   var f=x.lead?D.folders[x.lead[2]]:x.ready&&x.ready.fi>=0?D.folders[x.ready.fi]:null;
   if(f&&f.topics.length)add('Look in '+f.topics.slice(0,2).map(topicName).join(' or ')+' for more places','should','','look');
   if(!P[pid])P[pid]={situationId:pid.split(':')[1],county:'jefferson',mode:'help',title:x.t,started:today,walls:{}}});
  if(picks.length>1&&!have['mylist-fms|If it helps: find someone to walk through my plan with me'])T.push({id:'plan-'+Date.now().toString(36)+'-w',text:'If it helps: find someone to walk through my plan with me',done:false,due:'',priority:'want',resourceId:'',planId:'mylist-fms',stepId:'want'});
  localStorage.setItem('brh_workspace_tasks_v1',JSON.stringify(T));localStorage.setItem('brh_mylist_plans_v1',JSON.stringify(P))}catch(_){}
 note('Saved to My List: '+picks.length+' situation'+(picks.length===1?'':'s')+(n?' and '+n+' places':'')+'.');render()}
var QT;function suggest(q){q=q.toLowerCase().trim();if(q.length<3){$('#sugg').innerHTML='';return}
 var ws=q.split(/\s+/).filter(function(w){return w.length>2});var hits=[];
 RD.forEach(function(s){var t=(s.t+' '+s.k).toLowerCase(),sc=ws.filter(function(w){return t.indexOf(w)>=0}).length;if(sc)hits.push([sc+1,'r:'+s.t,s.t])});
 D.items.forEach(function(it){var t=it[1].toLowerCase(),sc=ws.filter(function(w){return t.indexOf(w)>=0}).length;if(sc)hits.push([sc,'l:'+it[0],it[1]])});
 hits.sort(function(a,b){return b[0]-a[0]});
 $('#sugg').innerHTML=hits.slice(0,10).map(function(h){return '<button type="button" class="brhg-pill" data-pick-named data-pick="'+esc(h[1])+'" data-pick-t="'+esc(h[2])+'">＋ '+esc(h[2])+'</button>'}).join('')||'<p>No match yet. Try other words, or <a style="color:var(--brhg-gold)" href="'+R+'/ask/index.html?q='+encodeURIComponent(q)+'">ask the Hub</a>, or <a style="color:var(--brhg-gold)" href="'+R+'/situations/tell-us.html">tell us your situation</a>.</p>';BRHPicks.paint()}
Promise.all([fetch(R+'/data/situations-all.json').then(function(r){return r.json()}),fetch(R+'/data/situations-jefferson.json').then(function(r){return r.json()}).catch(function(){return {situations:[]}}),fetch(R+'/data/catalog.json').then(function(r){return r.json()}).catch(function(){return null})])
.then(function(a){D=a[0];C=a[2];var LIVEF={};D.folders.forEach(function(f,i){LIVEF[f.name.toLowerCase()]=i});
 RD=a[1].situations;RD.forEach(function(s){s.fi=-1;var tn=(s.topic||'').toLowerCase();D.folders.forEach(function(f,i){if(s.fi<0&&f.name.toLowerCase().split(/[ ,&]+/)[0]===tn.split(/[ ,&]+/)[0])s.fi=i});BYT[s.t.toLowerCase()]=s});
 D.items.forEach(function(it){BYID[it[0]]=it});render();BRHPicks.on(render)})
.catch(function(){$('#out').innerHTML='<p>Your plan could not load. Try again in a moment.</p>'});
document.addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(b){BRHPicks.remove(b.dataset.rm);return}
 if(e.target.id==='saveall')saveAll();
 var s=e.target.closest('[data-save]');if(s){if(window.BRHMyList){if(BRHMyList.add(s.dataset.save))s.textContent='★ Saved'}else note('Saving works on the Hub itself. This preview cannot save.')}});
$('#more').addEventListener('submit',function(){suggest($('#moreq').value)});
$('#moreq').addEventListener('input',function(e){clearTimeout(QT);QT=setTimeout(function(){suggest(e.target.value)},250)});
})();
