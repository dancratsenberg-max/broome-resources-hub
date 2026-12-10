/* search-plus.js: "meaning search" for the Hub's main search page (Dan, Dec 7: "fish sandwich" found nothing).
   Sits on top of the live keyword search (phase20-search.js), which stays as it is. After each search it:
   1. turns everyday words into the words listings use (fish sandwich -> fish fry, seafood, deli, restaurant);
   2. ranks listings that match ANY of those words (the keyword search needs every word in one listing);
   3. when that still finds little, asks Ask the Hub (/api/ask, mode "words") for plain search words. The AI never
      picks listings or writes text here: it only suggests words, which are checked, then searched in the Hub's own list;
   4. shows situations from Find My Situation that fit the same words.
   Crisis words never get here: urgent66.js and the shell send them to the homepage's crisis block first.
   Uses the same index file (/phase20-search-index.json), so a cached copy is reused. No storage, nothing logged. */
(function(){
'use strict';
var q=document.getElementById('q'),out=document.getElementById('results');if(!q||!out)return;
var norm=function(s){return String(s||'').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim()};
var STOP=new Set('i me my a an the to for of in on at is am are can could need want find get got help with please where how do does some any near me today tonight now good cheap best place places somewhere around local something anything thing stuff'.split(' '));
function stem(w){if(w.length>4&&/ies$/.test(w))return w.slice(0,-3)+'y';if(w.length>4&&/(ches|shes|xes|ses)$/.test(w))return w.slice(0,-2);if(w.length>3&&/s$/.test(w)&&!/(ss|us|is)$/.test(w))return w.slice(0,-1);return w}
function words(s){return norm(s).split(' ').filter(function(w){return w&&!STOP.has(w)})}

/* Everyday words -> words the listings use. "say" is what the page tells the person it looked for.
   Food-to-eat concepts point at places to buy food; the free-food concept points at pantries and meals. */
var EAT=['restaurant','diner','deli','cafe','take out','takeout','grill','pub','tavern','bar and grill'];
var C=[
 {re:/\bfish (sandwich|fry|fries|dinner|friday)|fish and chips|fried fish|\bfish fry\b|\blent(en)?\b/,say:'fish fry, seafood and places to eat',nosit:1,t:['fish fry','fish','seafood','fried fish','fish and chips'].concat(EAT),shelf:/restaurant|dining|seafood|butcher|community meal|community dinner|event/},
 {re:/\b(seafood|shrimp|clams?|crab|lobster|wings?)\b/,say:'seafood and places to eat',nosit:1,t:['seafood','fish','wings','shrimp'].concat(EAT),shelf:/restaurant|dining|seafood/},
 {re:/\b(sandwich(es)?|subs?|hoagies?|deli|wraps?|panini)\b/,say:'sandwiches and delis',nosit:1,t:['sandwich','sandwiches','subs','sub shop','deli','hoagie','wraps'].concat(EAT),shelf:/restaurant|dining|deli|grocer/},
 {re:/\b(burgers?|hamburgers?|hot ?dogs?|fries)\b/,say:'burgers and places to eat',nosit:1,t:['burger','burgers','hot dogs','fries','drive in'].concat(EAT),shelf:/restaurant|dining/},
 {re:/\b(pizza|slice|wings)\b/,say:'pizza and wings',nosit:1,t:['pizza','pizzeria','wings','calzone'],shelf:/restaurant|dining/},
 {re:/\bspiedies?\b/,say:'spiedies',nosit:1,t:['spiedie','spiedies'],shelf:/restaurant|dining|food|event/},
 {re:/\b(breakfast|brunch|pancakes?|eggs|bagels?)\b/,say:'breakfast places',nosit:1,t:['breakfast','brunch','diner','bagel','bagels','pancake','cafe'],shelf:/restaurant|dining|meal|food/},
 {re:/\b(coffee|espresso|latte|donuts?|doughnuts?|bakery|pastr(y|ies))\b/,say:'coffee and bakeries',nosit:1,t:['coffee','cafe','bakery','donut','donuts','espresso'],shelf:/restaurant|dining|food/},
 {re:/\b(chinese|mexican|tacos?|burritos?|ramen|gyros?|curry|italian|thai|indian|sushi|japanese|korean|vietnamese|pho|greek|halal|kosher|vegan|vegetarian|gluten)\b/,say:'restaurants by kind of food',nosit:1,t:['$1','restaurant','cuisine'],shelf:/restaurant|dining|food|grocer/},
 {re:/\b(ice cream|frozen yogurt|custard|dessert)\b/,say:'ice cream and dessert',nosit:1,t:['ice cream','custard','frozen yogurt','dessert','creamery'],shelf:/restaurant|dining|food/},
 {re:/\b(eat out|dinner out|place to eat|restaurants?|takeout|take out|food truck)\b/,say:'places to eat',nosit:1,t:EAT.concat(['food truck']),shelf:/restaurant|dining/},
 {re:/^(?!.*\b(afford|free)\b).*\b(groceries|grocery|supermarket|food store|produce|farmers? market)\b/,say:'grocery stores and markets',t:['grocery','supermarket','market','farmers market','produce'],shelf:/grocer|food|market/},
 {re:/\b(meals? (delivered|on wheels)|delivered meals|home delivered)\b|\b(hungry|no food|free food|free meals?|soup kitchen|food pantry|pantry|food bank|cupboard)\b|(groceries|food).*\b(can ?t|cannot|cant) afford|(can ?t|cannot|cant) afford (food|groceries)/,say:'free food: pantries and free meals',t:['food pantry','pantry','community meal','soup kitchen','free meal','food bank','food cupboard'],shelf:/food assistance|community meals|meal/},
 {re:/\b(thanksgiving|christmas|holiday) (dinner|meal|basket)/,say:'holiday meals and baskets',t:['thanksgiving','christmas','holiday meal','holiday basket','community meal'],shelf:/holiday|meal|food/},
 {re:/\b(tooth|teeth|toothache|dentures?|cavity|dentist|dental|braces)\b/,say:'dentists and dental help',t:['dental','dentist','dentures','oral health'],shelf:/dental/},
 {re:/\b(glasses|eye ?glasses|eye exam|eyes|vision)\b/,say:'eye care and glasses',t:['vision','eye care','optometrist','eyeglasses','glasses'],shelf:/vision|dental|health/},
 {re:/\b(sick|fever|flu|cough|doctor|clinic|urgent care|checkup|physical|walk ?in|without an appointment)\b/,say:'doctors and clinics',t:['urgent care','clinic','primary care','health center','doctor'],shelf:/health/},
 {re:/\b(pills?|prescriptions?|meds|medicine|pharmacy|insulin)\b/,say:'pharmacies and help paying for medicine',t:['pharmacy','prescription','prescriptions','medication'],shelf:/medication|pharmac|health/},
 {re:/\b(no heat|furnace|heating|cold house|heat bill|oil|propane|kerosene)\b/,say:'heating help',t:['heap','heating assistance','heating','energy assistance','fuel'],shelf:/utility|heating|energy/},
 {re:/\b(lights|electric|power|utility|gas bill)\b.*\b(shut ?off|shut off|cut off|disconnect(ed)?|bill)\b|shut ?off notice|nyseg\b/,say:'help with utility bills',t:['utility assistance','heap','energy assistance','shutoff','utility'],shelf:/utility|heating|bills/},
 {re:/^(?!.*\b(rent|rental) (a|an|the|my) (car|truck|van|tool|tools|bike|u haul|equipment)\b).*\b(evict(ed|ion)?|kicked out|landlord|rent)\b/,say:'rent help and tenant rights',t:['rental assistance','rent','eviction','tenant','housing'],shelf:/housing|rent|legal/},
 {re:/^(?!.*\b(animal|pet|dog|cat|humane)\b).*\b(homeless|sleep tonight|nowhere to (sleep|stay|go)|shelter|place to stay)\b/,say:'shelters and housing help',t:['shelter','emergency shelter','housing','code blue','warming center'],shelf:/shelter|housing/},
 {re:/\b(car (broke|repair|trouble|fixed|wont start|won t start)|fix(ed|ing)? my car|flat tire|tires?|mechanic|oil change|tow)\b/,say:'car repair and rides',t:['auto repair','tire','tires','mechanic','towing','car repair'],shelf:/automotive|transport/},
 {re:/^(?!.*\b(rent|rental) a\b).*\b(ride|bus|get to|transportation|taxi|uber|lyft)\b/,say:'rides and buses',t:['transit','bus','transportation','ride','rides','paratransit'],shelf:/transport/},
 {re:/\b(lawyer|attorney|court|legal|custody|divorce|ticket)\b/,say:'legal help',t:['legal aid','legal','attorney','lawyer','court'],shelf:/legal/},
 {re:/\b(job|jobs|work|hiring|resume|unemploy(ed|ment)|laid off)\b/,say:'jobs and job help',t:['employment','job','jobs','career','hiring','workforce'],shelf:/employment|career/},
 {re:/\b(daycare|day care|babysit(ter)?|child ?care|after ?school)\b/,say:'child care',t:['child care','childcare','daycare','after school'],shelf:/child/},
 {re:/\b(diapers?|formula|baby (stuff|clothes|items))\b/,say:'baby supplies',t:['diapers','formula','baby','infant','wic'],shelf:/pregnan|child|essentials|food/},
 {re:/(?<!wash (?:my |our )?)\b(clothes|clothing|coat|coats|boots|shoes)\b/,say:'free and low-cost clothing',t:['clothing','clothes','coat','coats','thrift','closet'],shelf:/essentials|clothing|shopping|holiday/},
 {re:/\b(furniture|bed|mattress|couch|appliances?)\b/,say:'furniture and household items',t:['furniture','furniture bank','mattress','household items','appliance'],shelf:/essentials|home|shopping/},
 {re:/\b(phone|cell ?phone|internet|wifi|laptop|computer)\b/,say:'phones, internet and computers',t:['phone','lifeline','internet','wifi','computer','acp'],shelf:/technology|communication/},
 {re:/\b(wallet|lost (my )?id|birth certificate|social security card|license|id card)\b/,say:'replacing ID and documents',t:['identification','id card','dmv','birth certificate','social security'],shelf:/government|public|legal/},
 {re:/\b(drinking|alcohol|drugs?|opioids?|sober|recovery|aa|na|rehab)\b/,say:'recovery and support meetings',t:['recovery','addiction','substance use','alcoholics anonymous','support group','treatment'],shelf:/addiction|recovery|meetings/},
 {re:/\b(sad|depressed|anxious|anxiety|stress(ed)?|lonely|counsel(ing|or)|therap(y|ist))\b/,say:'counseling and mental health',t:['counseling','mental health','behavioral health','therapy','support group'],shelf:/mental|support/},
 {re:/^(?!.*\b(walk|park)\b).*\b(dog|cat|pets?|vet|veterinar(y|ian)|pet food|spay|neuter)\b/,say:'pet help',t:['pet','pets','animal','veterinary','pet food','spay'],shelf:/pet|animal/},
 {re:/\b(taxes|tax return|refund)\b/,say:'free tax help',t:['tax','taxes','vita','tax preparation'],shelf:/money|bank|finance|bills/},
 {re:/\b(snap|food stamps|ebt|wic|medicaid|benefits)\b/,say:'benefits help',t:['snap','food stamps','medicaid','wic','benefits','social services'],shelf:/benefit|money|food|medication/},
 {re:/\b(wash(ing)? (my |our )?(clothes|laundry)|laundromat|laundry|coin laundry|dry ?clean(ing|er)?)\b/,say:'laundromats and dry cleaning',nosit:1,t:['laundromat','laundry','coin laundry','dry cleaning'],shelf:/personal care|essentials|laundr/},
 {re:/\b(haircut|hair cut|barber|salon|shower|beard|trim(med)?|hair done)\b/,say:'haircuts, barbers and personal care',nosit:1,t:['haircut','barber','salon','barbershop','hair'],shelf:/personal care|essentials|salon|beauty/},
 {re:/\b(movies?|cinema|theat(er|re)s?|film)\b/,say:'movie theaters',nosit:1,t:['movie','theater','theatre','cinema'],shelf:/fun|arts|entertain|attractions|things/},
 {re:/\b(walk (my |the )?dog|dog (walk|park)|take my dog|parks?|trail|hike)\b/,say:'parks and outdoor places',nosit:1,t:['park','parks','trail','recreation'],shelf:/parks|recreation|outdoor|fun/},
 {re:/\b(hospital|medical|doctors?) bills?\b/,say:'help with hospital and medical bills',t:['hospital bill','financial assistance','medical bill','charity care'],shelf:/health|medical|bills|money/},
 {re:/\b(enroll|enrol|register|registration)\b.*\bschool\b|\bschool (enrollment|registration)\b/,say:'school enrollment',t:['school','enrollment','registration','school district'],shelf:/education|school|child/},
 {re:/\b(library|books?|free wifi|computer use)\b/,say:'libraries',t:['library','public library','books'],shelf:/education|community|technology/},
 {re:/\b(kids?|teens?|youth) (activities|things to do|programs?)|things to do|fun\b/,say:'things to do',t:['activities','recreation','museum','park','youth program','events'],shelf:/fun|recreation|arts|parks|sports|attractions/}
];

var ALIAS={taco:'mexican',tacos:'mexican',burrito:'mexican',sushi:'japanese',pho:'vietnamese',ramen:'japanese',gyro:'greek',curry:'indian',halal:'middle eastern'};
var rows=null,loading=null;
function load(){if(rows)return Promise.resolve(rows);if(loading)return loading;
 loading=fetch('/phase20-search-index.json').then(function(r){if(!r.ok)throw Error('index');return r.json()}).then(function(x){
  rows=(Array.isArray(x)?x:[]).filter(function(r){return r&&typeof r.id==='string'&&typeof r.title==='string'&&typeof r.href==='string'&&/^(?:sub|cat|conn|door|situation|apps\/[a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+\.html(?:#[a-zA-Z0-9_-]+)?$/.test(r.href)}).map(function(r){
   var t=norm(r.title),s=norm(r.shelf);return {r:r,t:' '+t+' ',s:s,h:' '+t+' '+s+' '+norm(r.text)+' ',ts:new Set(t.split(' ').map(stem))}});return rows});
 return loading}

/* Expand what was typed into weighted search terms. */
function expand(text){var n=norm(text),ws=words(text),terms=[],says=[],shelf=null,nosit=0,hit=0;
 C.forEach(function(c){var m=n.match(c.re);if(!m)return;hit++;if(c.nosit)nosit++;says.push(c.say);shelf=shelf?new RegExp(shelf.source+'|'+c.shelf.source):c.shelf;
  c.t.forEach(function(x){var xs=x==='$1'?[norm(m[1]||''),stem(norm(m[1]||'')),ALIAS[norm(m[1]||'')]||'']:[x];
   xs.forEach(function(y){if(y&&terms.indexOf(y)<0)terms.push(y)})})});
 return {ws:ws.map(stem),terms:terms,says:says,shelf:shelf,eatOnly:hit>0&&nosit===hit}}

function score(e,extra){if(!rows)return[];var out=[],all=e.terms.concat(extra||[]);
 for(var i=0;i<rows.length;i++){var x=rows[i],sc=0,hitW=0;
  e.ws.forEach(function(w){if(w.length<2)return;if(x.ts.has(w)){sc+=8;hitW++}else if(x.h.indexOf(' '+w)>=0){sc+=3;hitW++}});
  if(e.ws.length>1&&hitW===e.ws.length)sc+=12;               // every typed word in one listing
  all.forEach(function(term,k){var p=' '+term+' ';if(x.t.indexOf(p)>=0)sc+=k<3?9:5;else if(x.h.indexOf(p)>=0)sc+=k<3?4:2});
  if(!sc)continue;if(e.shelf&&e.shelf.test(x.s))sc+=6;else if(e.shelf&&!hitW)continue; // meaning-only hits must sit on a fitting topic
  out.push([sc,x.r])}
 out.sort(function(a,b){return b[0]-a[0]});
 var seen=new Set();return out.filter(function(a){var k=norm(a[1].title);if(seen.has(k))return false;seen.add(k);return true})}

/* Ask the Hub for plain search words when the meaning map knows nothing about the words. */
function aiWords(text){return fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'words',q:text})})
 .then(function(r){return r.ok?r.json():{}}).then(function(j){return (Array.isArray(j.words)?j.words:[]).map(norm).filter(function(w){return /^[a-z][a-z ]{1,28}$/.test(w)}).slice(0,8)}).catch(function(){return[]})}

var sits=null;
function loadSits(){if(sits)return Promise.resolve(sits);return fetch('/data/situations-all.json').then(function(r){return r.ok?r.json():{items:[]}}).then(function(d){sits=(d.items||[]).map(function(s){return {id:s[0],t:s[1],n:' '+norm(s[1])+' '}});return sits}).catch(function(){return sits=[]})}
function matchSits(e,extra){if(!sits||e.eatOnly)return[]; /* places to eat out are not life situations */var ws=e.ws.filter(function(w){return w.length>2}),ts=e.terms.concat(extra||[]).slice(0,6);
 return sits.map(function(s){var sc=0;ws.forEach(function(w){if(s.n.indexOf(' '+w)>=0)sc+=3});ts.forEach(function(t){if(s.n.indexOf(' '+t+' ')>=0)sc+=2});return [sc,s]}).filter(function(a){return a[0]>=3}).sort(function(a,b){return b[0]-a[0]}).slice(0,4)}

var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var box=document.createElement('section');box.id='sp-box';box.className='sp-box';box.setAttribute('aria-live','polite');
var css=document.createElement('style');css.textContent='.sp-box{margin:0 0 18px}.sp-box:empty{display:none}.sp-box .sp-head{font-weight:700;margin:0 0 6px}.sp-box .sp-say{margin:0 0 10px;opacity:.9}.sp-box .sp-card{padding:12px 14px;border-radius:16px;margin:0 0 10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18)}.sp-box .sp-card b{display:block}.sp-box .sp-card p{margin:4px 0}.sp-box .sp-sits a{display:inline-block;margin:0 8px 8px 0}.sp-box button,.sp-box .sp-pill{border-radius:9999px}#results.sp-covered{display:none}';
document.head.appendChild(css);out.parentNode.insertBefore(box,out);

function kwCount(){var st=out.querySelector('[role="status"]');if(!st)return -1;var m=st.textContent.match(/of (\d+) matches/);if(/No listings match/.test(st.textContent))return 0;if(/partial/i.test(st.textContent))return 1;return m?+m[1]:-1}
function isCrisis(v){try{return !!(window.BRHUrgent&&BRHUrgent.classify&&BRHUrgent.classify(v))}catch(e){return false}}

var seq=0,timer=null;
function run(){var text=q.value.trim(),my=++seq;box.innerHTML='';out.classList.remove('sp-covered');if(!text||isCrisis(text)||words(text).length===0)return;
 Promise.all([load(),loadSits()]).then(function(){if(my!==seq)return;
  var kw=kwCount(),e=expand(text),hits=score(e);
  var weak=kw===0||kw===1||(kw>0&&kw<3);
  if(!weak&&!e.terms.length){draw(my,text,e,[],[],null);return}
  if(hits.length>=4||!weak){draw(my,text,e,hits,[],null);return}
  aiWords(text).then(function(ws){if(my!==seq)return;var h2=ws.length?score({ws:e.ws,terms:e.terms.concat(ws),says:e.says,shelf:null},[]):hits;draw(my,text,e,h2.length?h2:hits,ws,kw)})
 }).catch(function(e){try{console.warn("search-plus",e)}catch(_){}})}

function draw(my,text,e,hits,ai,kw){if(my!==seq)return;var html='';var kwc=kw==null?kwCount():kw,weak=kwc>=0&&kwc<3;
 var sm=matchSits(e,ai);
 if(hits.length&&(weak||e.terms.length)){
  var say=e.says.length?e.says.join('; '):(ai.length?ai.join(', '):'');
  html+='<p class="sp-head">'+(weak?'Places that may fit what you meant':'More places that may fit')+'</p>';
  if(say)html+='<p class="sp-say">We also looked for: '+esc(say)+'. Call to check hours and what they offer.</p>';
  hits.slice(0,weak?12:6).forEach(function(a){var r=a[1];html+='<div class="sp-card" data-resource-card data-resource-id="'+esc(r.id)+'"><b>'+esc(r.title)+'</b><p>'+esc(r.shelf)+'</p><a href="/'+esc(r.href)+'">Browse related listings</a>'+(r.canSave?' · <button type="button" class="sp-pill" data-sp-save="'+esc(r.id)+'">Save to My List</button>':'')+'</div>'});
 }
 if(sm.length){html+='<div class="sp-sits"><p class="sp-head">Situations that may fit</p>'+sm.map(function(a){return '<a class="brhg-pill" href="/situations/index.html?q='+encodeURIComponent(a[1].t)+'">'+esc(a[1].t)+'</a>'}).join('')+'</div>'}
 if(weak&&!hits.length&&!sm.length)html+='<p class="sp-head">Try saying it another way</p><p class="sp-say"><a href="/ask/index.html?q='+encodeURIComponent(text)+'">Ask in your own words</a> · <a href="/situations/index.html?q='+encodeURIComponent(text)+'">Find My Situation</a></p>';
 box.innerHTML=html;out.classList.toggle('sp-covered',kwc===0&&!!html);syncSaves()}

function savedIds(){try{return new Set(window.BRHMyList.getSavedIds().map(function(x){return typeof x==='string'?x:x&&x.id}))}catch(e){return null}}
function syncSaves(){var s=savedIds();box.querySelectorAll('[data-sp-save]').forEach(function(b){if(!s){b.disabled=true;b.textContent='Saved list unavailable';return}var y=s.has(b.dataset.spSave);b.disabled=y;b.textContent=y?'Saved to My List':'Save to My List'})}
box.addEventListener('click',function(ev){var b=ev.target.closest('[data-sp-save]');if(!b)return;try{window.BRHMyList.add(b.dataset.spSave)}catch(e){}syncSaves()});
window.addEventListener('brh-mylist-updated',syncSaves);

function later(){clearTimeout(timer);timer=setTimeout(run,450)}
q.addEventListener('input',later);
new MutationObserver(later).observe(out,{childList:true});
later();
window.BRHSearchPlus={expand:expand,score:function(t){return load().then(function(){return score(expand(t))})}};
})();
