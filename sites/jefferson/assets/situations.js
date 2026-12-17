/*r67*/var brhTel67=(s)=>{const m=String(s||'').match(/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/);if(m)return '+1'+m[1]+m[2]+m[3];const d=String(s||'').replace(/\D/g,'');return /^[2-9]11$/.test(d)?d:''};
var BRH_TPM={"addiction-and-recovery":"cat/addiction-and-recovery.html","automotive-and-vehicles":"cat/automotive-and-vehicles.html","banking-and-personal-finance":"cat/banking-and-personal-finance.html","child-care-children-and-youth":"cat/child-care-children-and-youth.html","clubs-and-shared-interests":"cat/clubs-and-shared-interests.html","community-meals":"cat/community-meals.html","community-organizations-leaders-and-groups":"conn/community-organizations-leaders-and-groups.html","dental-vision-and-hearing":"cat/dental-vision-and-hearing.html","disability-and-accessibility":"cat/disability-and-accessibility.html","education-and-learning":"cat/education-and-learning.html","emergency-shelter":"cat/emergency-shelter.html","employment-and-careers":"cat/employment-and-careers.html","end-of-life-and-remembrance":"cat/end-of-life-and-remembrance.html","everyday-essentials":"cat/everyday-essentials.html","food-assistance":"cat/food-assistance.html","government-and-public-services":"cat/government-and-public-services.html","groceries-and-food-stores":"cat/groceries-and-food-stores.html","healthcare":"cat/healthcare.html","home-property-and-trades":"cat/home-property-and-trades.html","housing":"cat/housing.html","housing-vouchers-and-application-help":"conn/housing-vouchers-and-application-help.html","legal-help-and-rights":"cat/legal-help-and-rights.html","medication-and-coverage":"cat/medication-and-coverage.html","meetings-and-support-groups":"cat/meetings-and-support-groups.html","mental-health":"cat/mental-health.html","money-bills-and-benefits":"cat/money-bills-and-benefits.html","parks-and-outdoor-places":"cat/parks-and-outdoor-places.html","personal-care":"cat/personal-care.html","pets-and-animals":"cat/pets-and-animals.html","pregnancy-and-new-parents":"cat/pregnancy-and-new-parents.html","public-facilities-and-utilities":"cat/public-facilities-and-utilities.html","rehabilitation-and-daily-care":"cat/rehabilitation-and-daily-care.html","safety-and-crisis-help":"cat/safety-and-crisis-help.html","seniors":"cat/seniors.html","seniors-and-veterans-discounts":"conn/seniors-and-veterans-discounts.html","shopping-and-retail":"cat/shopping-and-retail.html","technology-and-communications":"cat/technology-and-communications.html","transportation-and-getting-around":"cat/transportation-and-getting-around.html","veterans":"cat/veterans.html"};function BRH_TP(s){return BRH_TPM[s]?"/"+BRH_TPM[s]:"/cat/"+s+".html"}
/* situations.js: Find My Situation page. Data: data/situations-all.json (desk ledger v11, Broome)
   + data/situations-jefferson.json (the 138 hand-checked live situations with their places).
   Saving goes only through window.BRHMyList. Crisis words in the search box go to the homepage block. */
(function(){'use strict';
var R=document.documentElement.dataset.root,$=function(s){return document.querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var LIVEF={'food-nutrition':0,'housing-shelter':1,'safety-crisis-survivor-support':2,'health-care-medical-costs':3,'recovery-mental-health':4,
 'money-benefits-documents':5,'legal-help-family-court-rights':6,'children-teens-education':7,'pregnancy-babies-parenting':8,
 'work-training-small-business':9,'disability-equipment-caregiving':10,'older-adults':11,'veterans-military-families':12,'transportation':13,
 'home-personal-essentials':15,'technology-language-access':16,'community-recreation-connection':17,'grief-end-of-life-remembrance':18,'pets-animals':19};
/* Urgent first-step lane: Dan-approved 8 tiles + "Something else urgent" (Frank's structure, Dec 4). The old name is retired
   (Dan Dec 7: it promised help the Hub can't deliver); links point at the live urgent pages, pointing to where to turn. */
var TILE_LINKS={
 medical:[['Emergency rides, medical help, poison control','/door/help-right-now--emergency-transportation-medical-services-and-poison-control.html']],
 safe:[['Domestic violence and victim support','/door/help-right-now--domestic-violence-sexual-assault-and-victim-support.html']],
 sleep:[['Shelter tonight and warming centers','/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html']],
 heat:[['Extreme weather shelter','/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html'],['Heating and utility help','/search.html?q=heating+emergency']],
 money:[['Emergency cash and vouchers','/door/help-right-now--emergency-cash-and-vouchers.html'],['Replace an ID','/search.html?q=replace+ID']],
 food:[['Emergency food','/sub/food-assistance--emergency-food.html']],
 somewhere:[['Warming and cooling places','/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html'],['Libraries and drop-in places','/search.html?q=library']],
 mind:[['Talk to someone now','#CRISIS'],['Recovery help today','{R}/cat/addiction-and-recovery.html']]};
var D,C,view={f:-1,door:'',tile:'',q:''},shown=12,ready=[];
function crisisLink(u){return u==='#CRISIS'?R+'/index.html#crisis-help':u.replace('{R}',R)}
function save(id,btn){if(window.BRHMyList){if(BRHMyList.add(id))btn.textContent='★ Saved'}else if(window.BRH_SHELL)BRH_SHELL.note('Saving works on the Hub itself. This preview cannot save.')}
function opt(o){var tel=o.p?'<a class="brhg-pill" href="tel:'+esc(brhTel67(o.p))+'">Call '+esc(o.p)+'</a>':'';
 return (o.first?'<div class="opt first"><span class="fs">A place to start</span><b>':'<div class="opt"><b>')+esc(o.n)+'</b>'+(o.d?'<p>'+esc(o.d)+'</p>':'')+(o.a?'<p>'+esc(o.a)+'</p>':'')+(o.h?'<p>'+esc(o.h)+'</p>':'')+
 '<div class="row">'+tel+(o.w?'<a class="brhg-pill" href="'+esc(o.w)+'" target="_blank" rel="noopener">Website</a>':'')+(o.id?'<button type="button" class="brhg-pill" data-save="'+esc(o.id)+'">'+(window.BRHMyList&&BRHMyList.isSaved(o.id)?'★ Saved':'☆ Save to My List')+'</button>':'')+'</div></div>'}
function wall(){return '<div class="wall"><b>If this doesn\'t work:</b> <a href="'+R+'/ask/index.html">ask in your own words</a>, <a href="'+'/conn/peer-advocates-care-managers-and-navigators.html">find a person who can help</a>, or <a href="'+R+'/situations/plan.html">see your plan</a>.</div>'}
function pickBtn(k,t){return '<button type="button" class="brhg-pill pickb" data-pick="'+esc(k)+'" data-pick-t="'+esc(t)+'" aria-pressed="false">＋ Add to my plan</button>'}
function gsum(g){return g?'<a class="sit-guide" href="/'+esc(g)+'" onclick="event.stopPropagation()">Read the guide ›</a>':''}
function readyCard(s){s.guide=s.guide||(typeof G!=='undefined'&&typeof TID!=='undefined'?G[TID[s.t.toLowerCase()]]:'');return '<details class="sit brhg-glass"><summary><b>'+esc(s.t)+'</b>'+gsum(s.guide)+pickBtn('r:'+s.t,s.t)+'<small>'+esc(D.folders[s.fi]?D.folders[s.fi].name:s.topic)+' · Ready with local places</small></summary><div class="body">'+
 (s.help?'<p>'+esc(s.help)+'</p>':'')+s.options.map(function(o,k){return opt(k?o:Object.assign({first:1},o))}).join('')+(s.guide?'<p><a class="brhg-pill brhg-pill--gold" href="/'+esc(s.guide)+'">Open the full guide</a></p>':'')+wall()+'</div></details>'}
function topicName(slug){var c=C&&C.categories.filter(function(x){return x.slug===slug})[0];return c?c.name:slug.replace(/-/g,' ')}
function leadCard(it){var f=D.folders[it[2]],gap=it[5];
 return '<details class="sit brhg-glass lead-only"><summary><b>'+esc(it[1])+'</b>'+gsum(typeof G!=='undefined'?G[it[0]]:'')+pickBtn('l:'+it[0],it[1])+'<small>'+esc(f.name)+(gap?' · No place found yet':'')+'</small></summary><div class="body">'+
 (it[6]?'<p>Places for this are on the Hub:</p><p><a class="brhg-pill brhg-pill--gold" href="'+esc(it[6])+'">See '+esc(it[7]||'places')+' ›</a></p>':gap?'<p>We looked and have not found a place for this in Jefferson County yet. If you know one, <a style="color:var(--brhg-gold)" href="'+R+'/situations/tell-us.html">tell us</a>.</p>':'<div class="places" data-sid="'+esc(it[0])+'"></div><p>More places for this are in these topics:</p>')+
 '<div class="where">'+f.topics.map(function(t){return '<a class="brhg-pill" href="'+BRH_TP(t)+'">'+esc(topicName(t))+'</a>'}).join('')+
 '<a class="brhg-pill" href="/search.html?q='+encodeURIComponent(it[1])+'">Search the Hub for this</a><a class="brhg-pill brhg-pill--gold" href="'+R+'/ask/index.html?q='+encodeURIComponent(it[1])+'">Ask the Hub</a></div>'+wall()+'</div></details>'}
/* Own-words search (Dan, Dec 7): people type how they talk. Any word counts, common ways of saying things are
   widened (kids -> child, rent -> housing...), and the best matches come first. */
var STOP={i:1,im:1,a:1,an:1,the:1,and:1,or:1,to:1,of:1,in:1,on:1,for:1,my:1,me:1,is:1,are:1,it:1,with:1,at:1,from:1,need:1,want:1,help:1,get:1,got:1,have:1,has:1,cant:1,dont:1,can:1,do:1,so:1,but:1,just:1,some:1,how:1,what:1,where:1,who:1,we:1,our:1,us:1,be:1,am:1,was:1,will:1,not:1,no:1,please:1,going:1,gonna:1,about:1,this:1,that:1,they:1,them:1,he:1,she:1,her:1,his:1,you:1,your:1};
var SYN={kid:'child children youth',kids:'child children youth',baby:'infant newborn pregnancy',rent:'housing rent evict landlord',evicted:'evict eviction landlord housing',kicked:'evict housing',homeless:'shelter housing sleep',sleep:'shelter',job:'work employment job',fired:'work job employment',laid:'work job',money:'money cash bills benefits',broke:'money cash bills',bills:'bills utility money',heat:'heat heating utility shutoff',lights:'electricity utility shutoff',power:'electricity utility shutoff',food:'food meals pantry groceries',hungry:'food meals pantry',eat:'food meals',doctor:'health clinic medical care',sick:'health clinic medical care',meds:'prescriptions medication',pills:'prescriptions medication',ride:'ride transportation bus',car:'car vehicle transportation',bus:'bus transportation',sad:'mental health support',depressed:'mental health crisis support',anxiety:'mental health',drinking:'alcohol recovery',drugs:'substance recovery',lawyer:'legal court',court:'court legal',teeth:'dental',glasses:'vision',scared:'safety safe',unsafe:'safety safe abuse',hit:'abuse safety violence',old:'older senior',elderly:'older senior',vet:'veteran military',dog:'pet animal',cat:'pet animal',phone:'phone internet',lonely:'connection community groups',funeral:'funeral burial',died:'death grief after someone dies',school:'school education',english:'english language',spanish:'language interpretation',paper:'paperwork documents',letter:'paperwork documents notice'};
function stem(w){return w.replace(/'s$/,'').replace(/(ing|ies|es|ed|s)$/,'')}
var QW=[];function setQ(q){QW=q.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(function(w){return w&&!STOP[w]}).map(function(w){var set=[stem(w)];(SYN[w]||'').split(' ').forEach(function(x){if(x)set.push(stem(x))});return set})}
function has(t,w){return w.length>2&&(' '+t).indexOf(' '+w)>=0}
/* Dec 8 (Dan's test: "I need help with rent" matched 1,228): a typed word counts 2, a related word 1, words must
   start a word ("rent" no longer matches "parent"), and only the closest matches are kept. */
function score(t){t=t.replace(/[^a-z0-9 ]+/g,' ');var n=0;QW.forEach(function(set){if(has(t,set[0]))n+=2;else if(set.slice(1).some(function(w){return has(t,w)}))n+=1});return n}
function need(){return QW.length<=1?1:QW.length}
function words(t){return score(t)>=need()}
function render(){
 var R_=view.rf||{ex:[],boost:[],exf:[]};/* FMS_REFINE (Dan, Dec 17): narrow-it-down answers */
 var r1=ready.filter(function(s){if(view.f>=0&&s.fi!==view.f)return false;if(view.door||view.tile)return false;if(R_.exf.indexOf(s.fi)>=0)return false;return !view.q||words((s.t+' '+s.k+' '+s.options.map(function(o){return o.n}).join(' ')).toLowerCase())});
 var titles={};r1.forEach(function(s){titles[s.t.toLowerCase()]=1});
 var r2=D.items.filter(function(it){if(titles[it[1].toLowerCase()])return false;if(view.f>=0&&it[2]!==view.f)return false;
  if(view.door&&(it[3]||[]).indexOf(view.door)<0)return false;var tg=it[3]||[];var SAFE_=(window.FMS_LAB||{})._safe||[];if(SAFE_.indexOf(it[0])<0&&tg.length&&tg.every(function(x){return R_.ex.indexOf(x)>=0}))return false;if(R_.exf.indexOf(it[2])>=0)return false;if(view.tile&&(it[4]||[]).indexOf(view.tile)<0)return false;
  return !view.q||words(it[1].toLowerCase())});
 var KW_=R_.kw||[],LB_=R_.lab||[],LM_=window.FMS_LAB||{};if(R_.boost.length||KW_.length||LB_.length){var bo=function(it){var t=" "+it[1].toLowerCase(),lt=LM_[it[0]]||[],n=KW_.filter(function(w){return t.indexOf(w)>=0}).length+((it[3]||[]).some(function(x){return R_.boost.indexOf(x)>=0})?1:0)+2*LB_.filter(function(x){return lt.indexOf(x)>=0}).length;return -n};r2=r2.map(function(it,i){return [bo(it),i,it]}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1]}).map(function(x){return x[2]})}
 if(view.q){var sc=function(t){return score(t.toLowerCase())};
  var s1=r1.map(function(s){return [sc(s.t+' '+s.k),s]}),s2=r2.map(function(it){return [sc(it[1]),it]});
  var best=Math.max.apply(null,[0].concat(s1.map(function(x){return x[0]}),s2.map(function(x){return x[0]}))),cut=Math.max(need(),Math.ceil(best*0.75));
  var by=function(a,b){return b[0]-a[0]};r1=s1.filter(function(x){return x[0]>=cut}).sort(by).map(function(x){return x[1]});r2=s2.filter(function(x){return x[0]>=cut}).sort(by).map(function(x){return x[1]})}
 var n=r1.length+r2.length,filt=view.q||view.f>=0||view.door||view.tile;
 $('#count').textContent=n.toLocaleString()+' situation'+(n===1?'':'s')+(filt?' match':'')+(r1.length?' · '+r1.length+' ready with local places':'')+(n>shown?' · showing the first '+shown:'');
 var html;if(R_.boost.length||(R_.kw||[]).length||(R_.lab||[]).length){var bx=function(it){var t=" "+it[1].toLowerCase();return ((window.FMS_LAB||{})[it[0]]||[]).some(function(x){return (R_.lab||[]).indexOf(x)>=0})||(R_.kw||[]).some(function(w){return t.indexOf(w)>=0})||(it[3]||[]).some(function(x){return R_.boost.indexOf(x)>=0})},r2b=r2.filter(bx),r2r=r2.filter(function(it){return !bx(it)});var all=r2b.map(function(it){return [0,it]}).concat(r1.map(function(x){return [1,x]}),r2r.map(function(it){return [0,it]})).slice(0,shown);html=all.map(function(x){return x[0]?readyCard(x[1]):leadCard(x[1])}).join('')}else html=r1.slice(0,shown).map(readyCard).concat(r2.slice(0,Math.max(0,shown-r1.length)).map(leadCard)).join('');
 $('#list').innerHTML=n?html:'<p class="brhg-on-backdrop">No situation matches yet. Try fewer words, <a href="'+R+'/ask/index.html" style="color:var(--brhg-gold)">ask the Hub in your own words</a>, or <a href="'+R+'/situations/tell-us.html" style="color:var(--brhg-gold)">tell us your situation</a>, so we can add it.</p>';
 $('#more').hidden=n<=shown;
 if(window.BRHPicks)BRHPicks.paint();
}
function press(sel,el){document.querySelectorAll(sel).forEach(function(x){x.setAttribute('aria-pressed',String(x===el))})}
function tiles(){var h=D.tiles.map(function(t){return '<div class="tile"><b>'+esc(t.name)+'</b><small>'+esc(t.sub)+'</small><div class="row">'+
  (TILE_LINKS[t.slug]||[]).map(function(l){return '<a href="'+esc(crisisLink(l[1]))+'">'+esc(l[0])+'</a>'}).join('')+'<button type="button" data-tile="'+t.slug+'">Matching situations</button></div></div>'}).join('');
 h+='<div class="tile"><b>Something else urgent</b><small>Not listed here? Say it in your own words.</small><div class="row"><a href="'+R+'/ask/index.html">Ask the Hub</a><a href="'+R+'/index.html#crisis-help">Talk to someone now</a></div></div>';
 $('#hrn-tiles').innerHTML=h}
window.FMS={data:function(){return D},refine:function(o){var exf=(o.exfNames||[]).map(function(n){return D.folders.map(function(f){return f.name}).indexOf(n)}).filter(function(i){return i>=0});view.rf={ex:o.ex||[],boost:o.boost||[],exf:exf,kw:o.kw||[],lab:o.lab||[]};apply()},view:function(){return view},folders:function(){return D?D.folders.map(function(f){return f.name}):[]}};
function apply(){shown=(view.q||view.f>=0||view.door||view.tile)?24:12;render()}
Promise.all([fetch(R+'/data/situations-all.json').then(function(r){return r.json()}),fetch(R+'/data/situations-jefferson.json').then(function(r){return r.json()}).catch(function(){return {situations:[]}}),fetch(R+'/data/catalog.json').then(function(r){return r.json()}).catch(function(){return null}),fetch(R+'/data/everyday-situations.json?v=20261217w').then(function(r){return r.ok?r.json():null}).catch(function(){return null})])
.then(function(a){D=a[0];C=a[2];
 /* Dec 17 (Dan): every listing is a situation. Maxine + Annabelle's everyday situations go into Everyday Life, each linked to its shelf of places */
 (function(EV){if(EV&&EV.items){var efi=-1;D.folders.forEach(function(f,i){if(f.name===EV.f)efi=i});if(efi>=0){EV.items.forEach(function(x){D.items.push([x[0],x[1],efi,[],[],0,x[2],x[3]])});D.folders[efi].count=(D.folders[efi].count||0)+EV.items.length}}})(a[a.length-1]);ready=a[1].situations.map(function(s){s.fi=LIVEF[s.folder]!=null?LIVEF[s.folder]:-1;return s});
 tiles();
 $('#doors').innerHTML=D.doors.map(function(d){return '<button type="button" class="brhg-pill" data-door="'+d.slug+'" aria-pressed="false">'+esc(d.name)+'</button>'}).join('');
 $('#folders').innerHTML='<button type="button" class="brhg-pill" data-f="-1" aria-pressed="true">All</button>'+D.folders.map(function(f,i){return '<button type="button" class="brhg-pill" data-f="'+i+'" aria-pressed="false">'+esc(f.name)+'</button>'}).join('');
 var p=new URLSearchParams(location.search);
 if(p.get('door')){view.door=p.get('door');var b=document.querySelector('[data-door="'+CSS.escape(view.door)+'"]');b&&b.setAttribute('aria-pressed','true')}
 if(p.get('tile'))view.tile=p.get('tile');
 if(p.get('q')){view.q=p.get('q').toLowerCase();setQ(view.q);$('#sit-search-input').value=p.get('q')}
 if(p.get('area')){var i=D.folders.map(function(f){return f.name}).indexOf(p.get('area'));if(i>=0){view.f=i;press('#folders [data-f]',document.querySelector('[data-f="'+i+'"]'))}}
 render();
 if(location.hash){var el=document.querySelector(location.hash);el&&setTimeout(function(){el.focus();el.scrollIntoView()},120)}
}).catch(function(){$('#list').innerHTML='<p>Situations could not load. <a href="/door/101-situations.html">Open them on the current Hub</a>.</p>'});
$('#folders').addEventListener('click',function(e){var b=e.target.closest('[data-f]');if(!b)return;view.f=+b.dataset.f;press('#folders [data-f]',b);apply()});
$('#doors').addEventListener('click',function(e){var b=e.target.closest('[data-door]');if(!b)return;view.door=view.door===b.dataset.door?'':b.dataset.door;press('#doors [data-door]',view.door?b:null);apply()});
$('#hrn-tiles').addEventListener('click',function(e){var b=e.target.closest('[data-tile]');if(!b)return;view.tile=b.dataset.tile;view.f=-1;view.door='';view.q='';$('#sit-search-input').value='';press('#folders [data-f]',document.querySelector('[data-f="-1"]'));press('#doors [data-door]',null);apply();
 $('#count').textContent+=' · showing: '+b.closest('.tile').querySelector('b').textContent;$('#count').scrollIntoView({behavior:'smooth'})});
var t;$('#sit-search-input').addEventListener('input',function(e){clearTimeout(t);t=setTimeout(function(){view.q=e.target.value.trim().toLowerCase();setQ(view.q);view.tile='';
 var c=window.BRH_SHELL&&BRH_SHELL.classify&&BRH_SHELL.classify(view.q);apply();if(c==='crisis'||c==='emergency'){$('#list').insertAdjacentHTML('afterbegin','<a class="brhg-pill brhg-pill--crimson" style="grid-column:1/-1;justify-self:start;text-decoration:none" href="'+R+'/index.html#crisis-help">Talk to someone now (crisis lines on the homepage): people to call or text, any time</a>')}},200)});
$('#more').addEventListener('click',function(){var k=shown;shown+=24;render();var c=$('#list').children[k];if(c){c.scrollIntoView({block:'start'});var s=c.querySelector('summary');if(s)s.focus()}});
$('#list').addEventListener('click',function(e){var b=e.target.closest('[data-save]');if(b)save(b.dataset.save,b)});
/* places for a situation, loaded when its card is opened (data/sit-places, strong matches only) */
document.addEventListener('toggle',function(e){var d=e.target;if(!d.open||!window.BRHPlaces)return;var box=d.querySelector('.places[data-sid]');if(!box||box.dataset.done)return;box.dataset.done=1;
 BRHPlaces.forSits([box.dataset.sid]).then(function(L){if(!L.length){box.remove();return}box.innerHTML='<p>Loading places…</p>';
  return BRHPlaces.details().then(function(M){box.innerHTML='<span class="fs">A place to start</span>'+L.slice(0,5).map(function(x,i){return (i===1?'<p class="lbl" style="margin:8px 0 0"><b>If that doesn\'t work</b></p>':'')+BRHPlaces.card(x.id,M&&M.get(x.id))}).join('')+'<p style="font-size:14px;margin:6px 0 10px">'+BRHPlaces.note+'</p>'})})},true);
})();