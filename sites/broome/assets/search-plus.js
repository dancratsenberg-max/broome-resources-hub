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
 {re:/\b(groceries|grocery|supermarket|food store|produce|farmers? market)\b/,say:'grocery stores and markets',t:['grocery','supermarket','market','farmers market','produce'],shelf:/grocer|food|market/},
 {re:/\b(hungry|no food|free food|free meals?|soup kitchen|food pantry|pantry|food bank|cupboard)\b/,say:'free food: pantries and free meals',t:['food pantry','pantry','community meal','soup kitchen','free meal','food bank','food cupboard'],shelf:/food assistance|community meals|meal/},
 {re:/\b(thanksgiving|christmas|holiday) (dinner|meal|basket)/,say:'holiday meals and baskets',t:['thanksgiving','christmas','holiday meal','holiday basket','community meal'],shelf:/holiday|meal|food/},
 {re:/\b(tooth|teeth|toothache|dentures?|cavity)\b/,say:'dentists and dental help',t:['dental','dentist','dentures','oral health'],shelf:/dental/},
 {re:/\b(glasses|eye ?glasses|eye exam|eyes|vision)\b/,say:'eye care and glasses',t:['vision','eye care','optometrist','eyeglasses','glasses'],shelf:/vision|dental|health/},
 {re:/\b(sick|fever|flu|cough|doctor|clinic|urgent care|checkup|physical)\b/,say:'doctors and clinics',t:['urgent care','clinic','primary care','health center','doctor'],shelf:/health/},
 {re:/\b(pills?|prescriptions?|meds|medicine|pharmacy|insulin)\b/,say:'pharmacies and help paying for medicine',t:['pharmacy','prescription','prescriptions','medication'],shelf:/medication|pharmac|health/},
 {re:/\b(no heat|heat (is |was |got )?(already |just )?(off|out|shut off|cut off)|furnace|boiler|heating|cold house|heat bill|oil|propane|kerosene)\b/,say:'staying warm and getting the heat back on',t:['warming center','warming','heating assistance','heating','energy assistance','fuel','heap'],shelf:/warming|utility|heating|energy/},
 {re:/\b(lights|electric|power) (off|bill|shut)|shut ?off notice|nyseg\b/,say:'help with utility bills',t:['utility assistance','heap','energy assistance','shutoff','utility'],shelf:/utility|heating|bills/},
 {re:/\b(evict(ed|ion)?|kicked out|landlord|rent)\b/,say:'rent help and tenant rights',t:['rental assistance','rent assistance','rent help','eviction','tenant','housing assistance'],shelf:/^housing|eviction|tenant|rental assist|legal/i},
 {re:/\b(homeless|sleep tonight|nowhere to (sleep|stay|go)|shelter|place to stay)\b/,say:'shelters and housing help',t:['shelter','emergency shelter','housing','code blue','warming center'],shelf:/shelter|housing/},
 {re:/\b(car (broke|repair|trouble)|flat tire|tires?|mechanic|oil change|tow)\b/,say:'car repair and rides',t:['auto repair','tire','tires','mechanic','towing','car repair'],shelf:/automotive|transport/},
 {re:/\b(ride|bus|get to|transportation|taxi|uber|lyft)\b/,say:'rides and buses',t:['transit','bus','transportation','ride','rides','paratransit'],shelf:/transport/},
 {re:/\b(lawyer|attorney|court|legal|custody|divorce|ticket)\b/,say:'legal help',t:['legal aid','legal','attorney','lawyer','court'],shelf:/legal/},
 {re:/\b(job|jobs|work|hiring|resume|unemploy(ed|ment)|laid off)\b/,say:'jobs and job help',t:['employment','job','jobs','career','hiring','workforce'],shelf:/employment|career/},
 {re:/\b(daycare|day care|babysit(ter)?|child ?care|after ?school)\b/,say:'child care',t:['child care','childcare','daycare','after school'],shelf:/child/},
 {re:/\b(diapers?|formula|baby (stuff|clothes|items))\b/,say:'baby supplies',t:['diapers','formula','baby','infant','wic'],shelf:/pregnan|child|essentials|food/},
 {re:/\b(clothes|clothing|coat|coats|boots|shoes)\b/,say:'free and low-cost clothing',t:['clothing','clothes','coat','coats','thrift','closet'],shelf:/essentials|clothing|shopping|holiday/},
 {re:/\b(furniture|bed|mattress|couch|appliances?)\b/,say:'furniture and household items',t:['furniture','furniture bank','mattress','household items','appliance'],shelf:/essentials|home|shopping/},
 {re:/\b(phone|cell ?phone|internet|wifi|laptop|computer)\b/,say:'phones, internet and computers',t:['phone','lifeline','internet','wifi','computer','acp'],shelf:/technology|communication/},
 {re:/\b(wallet|lost (my )?id|birth certificate|social security card|license|id card)\b/,say:'replacing ID and documents',t:['identification','id card','dmv','birth certificate','social security'],shelf:/government|public|legal/},
 {re:/\b(drinking|alcohol|drugs?|opioids?|sober|recovery|aa|na|rehab)\b/,say:'recovery and support meetings',t:['recovery','addiction','substance use','alcoholics anonymous','support group','treatment'],shelf:/addiction|recovery|meetings/},
 {re:/\b(sad|depressed|anxious|anxiety|stress(ed)?|lonely|counsel(ing|or)|therap(y|ist))\b/,say:'counseling and mental health',t:['counseling','mental health','behavioral health','therapy','support group'],shelf:/mental|support/},
 {re:/\b(dog|cat|pets?|vet|veterinar(y|ian)|pet food|spay|neuter)\b/,say:'pet help',t:['pet','pets','animal','veterinary','pet food','spay'],shelf:/pet|animal/},
 {re:/\b(taxes|tax return|refund)\b/,say:'free tax help',t:['tax','taxes','vita','tax preparation'],shelf:/money|bank|finance|bills/},
 {re:/\b(snap|food stamps|ebt|wic|medicaid|benefits)\b/,say:'benefits help',t:['snap','food stamps','medicaid','wic','benefits','social services'],shelf:/benefit|money|food|medication/},
 {re:/\b(haircut|barber|salon|shower|laundry|laundromat)\b/,say:'personal care and laundry',t:['haircut','barber','salon','shower','laundry','laundromat'],shelf:/personal care|essentials/},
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
function isCrisis(v){try{var U=window.BRHUrgent;if(!U)return false;var k=(U.kind?U.kind(v):'')||(U.classify?U.classify(v):'');return k==='emergency'||k==='crisis'||k==='safety'||k==='poison'}catch(e){return false}}


/* Typo help (Dec 19, Desk Sarge for Dan): "Did you mean" built from this county's own listing words. Never rewrites what was typed;
   it only adds the corrected words to the meaning search and offers a one-tap fix. No outside calls. */
function dl(a,b){if(Math.abs(a.length-b.length)>2)return 9;var d=[],i,j;for(i=0;i<=a.length;i++){d[i]=[i];for(j=1;j<=b.length;j++)d[i][j]=i?0:j}for(i=1;i<=a.length;i++)for(j=1;j<=b.length;j++){var c=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
var VOC=null;function vocab(){if(VOC||!rows)return VOC;VOC=new Map();rows.forEach(function(x){(x.t+' '+x.s).split(' ').forEach(function(w){if(w.length>3&&!/\d/.test(w))VOC.set(w,(VOC.get(w)||0)+1)})});STOP.forEach(function(w){if(w.length>3)VOC.set(w,99)});return VOC}
var REAL={smell:1,smells:1,smelling:1,die:1,dying:1,dead:1,sick:1,hurt:1,hurts:1,hurting:1,scared:1,afraid:1,leak:1,leaking:1,burning:1,broke:1,broken:1,kicked:1,evicted:1,hungry:1,starving:1,freezing:1,cold:1,alone:1,lonely:1,crying:1,bleeding:1,pregnant:1,homeless:1,stuck:1,lost:1,stolen:1,robbed:1,drunk:1,high:1,withdrawal:1,dopesick:1,overdose:1,suicidal:1,abused:1,hit:1,hits:1,beat:1,beating:1,threatened:1,stalked:1,raped:1,locked:1,lockout:1,shutoff:1,mold:1,roaches:1,bedbugs:1,flooded:1,sparking:1};/*Dec 26 C-2/C-3: everyday words people really type are never 'fixed' ("i smell gas" was offered "i small gas")*/
function fixWords(text){try{if(window.BRHUrgent&&window.BRHUrgent.kind&&window.BRHUrgent.kind(text))return {changed:false}}catch(e){}if(/[\u00f1\u00bf\u00a1\u00e1\u00e9\u00ed\u00f3\u00fa]|\b(?:necesito|quiero|busco|tengo|ayuda|para|donde|por favor|comida|hambre|despensa|alimentos?|refugio|albergue|renta|alquiler|vivienda|casa|apartamento|calefaccion|trabajo|empleo|abogad[oa]|medico|clinica|dentista|farmacia|transporte|ropa|panales|salud|escuela|ninos?)\b/i.test(text))return {changed:false}; /* Spanish: the main search's word map handles it; no English 'fixes' */var V=vocab(),raw=norm(text).split(' '),fixed=[],changed=false;if(!V)return {changed:false};
 raw.forEach(function(w){if(w.length<4||REAL[w]||STOP.has(w)||/\d/.test(w)||V.has(w)||V.has(stem(w))){fixed.push(w);return}
  var RW=window.BRHRealWords;if(RW===undefined||(RW&&RW.has(w))){fixed.push(w);return} /* Dec 29 Sarge: real-words guard (list is loaded by phase20-search.js) */
  var best=null,bd=9,bc=0,lim=w.length<6?1:2;V.forEach(function(c,v){if(Math.abs(v.length-w.length)>lim||v[0]!==w[0]&&v[1]!==w[1])return;var d=dl(w,v);if(d<bd||(d===bd&&c>bc)){bd=d;best=v;bc=c}});
  if(best&&bd<=lim&&bc>=2){fixed.push(best);changed=true}else fixed.push(w)});
 return {changed:changed,text:fixed.join(' ')}}
var FX={changed:false};window.addEventListener('brh-realwords',function(){try{run()}catch(e){}});
var seq=0,timer=null;
function run(){var text=q.value.trim(),my=++seq;box.innerHTML='';out.classList.remove('sp-covered');if(!text||isCrisis(text)||words(text).length===0)return;
 Promise.all([load(),loadSits()]).then(function(){if(my!==seq)return;
  var kw=kwCount();var IT=(window.BRHIntl19?window.BRHIntl19(text):text);FX=(IT!==text||/[^\x00-\x7f]/.test(text))?{changed:false}:fixWords(text);var e=expand(IT!==text?IT:FX.changed?text+' '+FX.text:text);if(FX.changed)e.ws=e.ws.concat(words(FX.text).map(stem));var hits=score(e);
  var weak=kw===0||kw===1||(kw>0&&kw<3);
  if(!weak&&!e.terms.length){draw(my,text,e,[],[],null);return}
  if(hits.length>=4||!weak){draw(my,text,e,hits,[],null);return}
  aiWords(text).then(function(ws){if(my!==seq)return;var h2=ws.length?score({ws:e.ws,terms:e.terms.concat(ws),says:e.says,shelf:null},[]):hits;draw(my,text,e,h2.length?h2:hits,ws,kw)})
 }).catch(function(e){try{console.warn("search-plus",e)}catch(_){}})}

function ed(a,b){if(Math.abs(a.length-b.length)>2)return 9;var p=[],i,j;for(j=0;j<=b.length;j++)p[j]=j;for(i=1;i<=a.length;i++){var c=[i];for(j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]}
function docBox(text){var dr=/\b(doctors?|physicians?|specialists?|surgeons?|neurolog\w*|cardiolog\w*|dermatolog\w*|oncolog\w*|urolog\w*|gastro\w*|orthop\w*|endocrin\w*|rheumatolog\w*|pulmonolog\w*|psychiatr\w*|ophthalm\w*|otolaryng\w*|ob-?gyn|pediatricians?)\b/i.test(text)?'<style>.brh-r26-box{margin:14px 0;padding:12px 16px;border:1px solid rgba(0,0,0,.18);border-radius:12px}.brh-ext{font-size:.85em;opacity:.8}</style><div class="brh-r26-fd-sp"><section class="brh-r26-box brh-fd" id="brh-find-doctor" aria-label="Find a doctor"><h2>Find a doctor</h2><p>Looking for a specific kind of doctor, such as a neurologist? These official finders let you search by specialty or name. Call the office to check that they take your insurance and are taking new patients.</p><ul><li><a href="https://www.nyuhs.org/choose-a-provider" target="_blank" rel="noopener">United Health Services (UHS): choose a provider</a> <span class="brh-ext">(opens another website)</span></li><li><a href="https://providers.guthrie.org" target="_blank" rel="noopener">Guthrie, including Lourdes: find a physician or specialist</a> <span class="brh-ext">(opens another website)</span></li><li><a href="https://www.nydoctorprofile.com" target="_blank" rel="noopener">NYS Physician Profile: check any New York doctor\'s license and specialty</a> <span class="brh-ext">(opens another website)</span></li><li><a href="https://pndslookup.health.ny.gov" target="_blank" rel="noopener">NYS Provider &amp; Health Plan Look-Up: which plans include this doctor or hospital</a> <span class="brh-ext">(opens another website)</span></li></ul></section></div>':'';return dr}
function nodead(text){var dr=docBox(text);var ws=words(text).map(stem),seen={},list=[];if(rows&&ws.length){for(var i=0;i<rows.length&&list.length<200;i++){var r=rows[i].r;if(!r||!r.shelf||!/^(?:sub|cat|conn)\//.test(r.href)||seen[r.href])continue;var sw=words(r.shelf).map(stem),best=9;ws.forEach(function(w){if(w.length<4)return;sw.forEach(function(v){var d=(v.indexOf(w.slice(0,4))===0||w.indexOf(v.slice(0,4))===0)&&v.length>=4?1:ed(w,v);if(d<best)best=d})});if(best<=2){seen[r.href]=1;list.push([best,r])}}}
 list.sort(function(a,b){return a[0]-b[0]});list=list.slice(0,5);
 var close=list.length?list.map(function(a){return '<a href="/'+esc(a[1].href)+'">'+esc(a[1].shelf)+'</a>'}).join(' · '):'<a href="/index.html">Browse all categories</a> · <a href="/situations/">Find My Situation</a>';
 return dr+'<div class="brh-r26-nodead-sp" id="brh-r26-nodead-sp"><p class="sp-say">Close matches: '+close+'</p><p class="sp-say">Call or text <a href="tel:211">211</a> for help finding a local service.</p><p class="sp-say"><a href="/tools/contact.html">Tell us what you were looking for</a> (Contact &amp; Corrections).</p></div>'}
function draw(my,text,e,hits,ai,kw){if(my!==seq)return;var html='';var kwc=kw==null?kwCount():kw,weak=kwc>=0&&kwc<3;
 var sm=matchSits(e,ai);
 if(hits.length&&(weak||e.terms.length)){
  var say=e.says.length?e.says.join('; '):(ai.length?ai.join(', '):'');
  html+='<p class="sp-head">'+(weak?'Places that may fit what you meant':'More places that may fit')+'</p>';
  if(say)html+='<p class="sp-say">We also looked for: '+esc(say)+'. Call to check hours and what they offer.</p>';
  hits.slice(0,weak?12:6).forEach(function(a){var r=a[1];html+='<div class="sp-card" data-resource-card data-resource-id="'+esc(r.id)+'"><b>'+esc(r.title)+'</b><p>'+esc(r.shelf)+'</p><a href="/'+esc(r.href)+(/^(?:sub|cat|conn)\//.test(r.href)&&r.href.indexOf('#')<0&&/^[A-Za-z]{1,3}-[0-9A-Za-z]+$/.test(String(r.id))?'#r-'+esc(r.id):'')+'">'+(/^org\//.test(r.href)?'Open organization page':'Browse related listings')+'</a>'+(r.canSave?' · <button type="button" class="sp-pill" data-sp-save="'+esc(r.id)+'">Save to My List</button>':'')+'</div>'});
 }
 if(sm.length){html+='<div class="sp-sits"><p class="sp-head">Situations that may fit</p>'+sm.map(function(a){return '<a class="brhg-pill" href="/situations/index.html?q='+encodeURIComponent(a[1].t)+'">'+esc(a[1].t)+'</a>'}).join('')+'</div>'}
 if(weak&&!hits.length&&!sm.length)html+='<p class="sp-head">Try saying it another way</p><p class="sp-say"><a href="/ask/index.html?q='+encodeURIComponent(text)+'">Ask in your own words</a> · <a href="/situations/index.html?q='+encodeURIComponent(text)+'">Find My Situation</a></p>'+nodead(text);
 if(html.indexOf('brh-r26-fd-sp')<0)html+=docBox(text);if(FX.changed&&norm(text)!==FX.text)html='<p class="sp-say sp-dym">Did you mean: <button type="button" class="sp-pill" data-sp-fix="'+esc(FX.text)+'">'+esc(FX.text)+'</button>?</p>'+html;box.innerHTML=html;out.classList.toggle('sp-covered',kwc===0&&!!html);syncSaves()}

function savedIds(){try{return new Set(window.BRHMyList.getSavedIds().map(function(x){return typeof x==='string'?x:x&&x.id}))}catch(e){return null}}
function syncSaves(){var s=savedIds();box.querySelectorAll('[data-sp-save]').forEach(function(b){if(!s){b.disabled=true;b.textContent='Saved list unavailable';return}var y=s.has(b.dataset.spSave);b.disabled=y;b.textContent=y?'Saved to My List':'Save to My List'})}
box.addEventListener('click',function(ev){var fx=ev.target.closest('[data-sp-fix]');if(fx){q.value=fx.dataset.spFix;q.dispatchEvent(new Event('input',{bubbles:true}));try{q.form&&q.form.requestSubmit?q.form.requestSubmit():0}catch(_){}return}var b=ev.target.closest('[data-sp-save]');if(!b)return;try{window.BRHMyList.add(b.dataset.spSave)}catch(e){}syncSaves()});
window.addEventListener('brh-mylist-updated',syncSaves);

function later(){clearTimeout(timer);timer=setTimeout(run,450)}
q.addEventListener('input',later);
new MutationObserver(later).observe(out,{childList:true});
later();
window.BRHSearchPlus={expand:expand,score:function(t){return load().then(function(){return score(expand(t))})}};
})();
