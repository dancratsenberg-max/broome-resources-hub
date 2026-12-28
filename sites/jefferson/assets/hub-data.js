/* hub-data.js — one data layer for the new Hub tree.
   Every listing still lives where it lives today: in the live /sub/ and /cat/ pages
   (details.lrow cards with their resource ids). Nothing here edits masters, ids or brh_mylist.
   loadCategory(slug):
     1. use data/categories/<slug>.json if the desk has baked one (fast path, same shape as the template), else
     2. read the live topic pages listed in data/catalog.json and parse their cards in the browser.
   Same parsing rules as category-template/tools/build_category_data.py. */
(function(){
'use strict';
var TOWNS=['Binghamton','Johnson City','Endicott','Vestal','Conklin','Kirkwood','Chenango Bridge','Chenango Forks','Port Dickinson','Port Crane','Whitney Point','Deposit','Windsor','Harpursville','Owego','Apalachin','Oneonta','Albany','Lisle','Maine','Castle Creek','Glen Aikin','Endwell'];
var ROOT=(document.documentElement.dataset.root||'..').replace(/\/$/,'');      // path from this page to the new tree's root
var LIVE=(document.documentElement.dataset.live||'');                        // '' on the Hub itself (same origin)
function txt(h){var d=document.createElement('div');d.innerHTML=h;return (d.textContent||'').trim();}
function town(t,a,d){t=(t||'').trim().replace(/\.$/,'');var T=t.replace(/\b\w/g,function(c){return c.toUpperCase()});if(TOWNS.indexOf(T)>=0)return T;if(T&&!/^(statewide|other|online|national|n\/a)/i.test(T))return T;/* Dec 18 Sarge (Maxine audit): keep the card's own town; the list above only knew Broome towns, so Nichols, Watertown and the rest fell into Statewide and vanished under the county-only filter */var s=((a||'')+' '+(d||'')).toLowerCase();for(var i=0;i<TOWNS.length;i++)if(s.indexOf(TOWNS[i].toLowerCase())>=0)return TOWNS[i];return 'Statewide / other';}
function cards(html){
  var doc=new DOMParser().parseFromString(html,'text/html'),out=[];
  doc.querySelectorAll('details.lrow').forEach(function(c){
    var it={id:c.id,n:txt((c.querySelector('summary b')||{}).innerHTML||'')},rest=[];
    try{it.sch=JSON.parse(c.getAttribute('data-schedule')||'[]')}catch(e){it.sch=[]}
    var st=c.querySelector('summary a[href^="tel:"]');if(st)it.p=txt(st.innerHTML);
    c.querySelectorAll('.lrowbody > p').forEach(function(p){
      var h=p.innerHTML,t=txt(h);
      if(/Save to My List/.test(t))return;
      if(/^<b>Served:<\/b>/.test(h)){it.s=t.replace('Served:','').trim();return}
      /* Dec 28 Sarge (Tally hotline item 4): the phone is the listing's own number line, never a description that mentions a number */
      if(/^\s*(<a [^>]*href="tel:[^"]*"[^>]*>[^<]*<\/a>[\s,;\/]*(or)?[\s,;\/]*)+$/i.test(h)){if(!it.p)it.p=t;return}
      var a=p.querySelector('a[href^="http"]');if(a&&!it.w){it.w=a.getAttribute('href');return}
      if(t.indexOf('@')>=0&&t.indexOf(' ')<0){it.e=t;return}
      rest.push(t);
    });
    if(rest.length)it.d=rest.shift();
    rest.forEach(function(t){if(!it.a&&/\d+ .*(NY|St|Ave|Rd|Street|Road)/.test(t))it.a=t;else if(!it.h)it.h=t;else if(!it.a)it.a=t;});
    it.t=town(c.getAttribute('data-town'),it.a,it.d);
    Object.keys(it).forEach(function(k){if(it[k]===''||it[k]==null||(Array.isArray(it[k])&&!it[k].length))delete it[k]});
    if(it.id&&it.n)out.push(it);
  });
  return out;
}
var catP=null;
function catalog(){return catP||(catP=fetch(ROOT+'/data/catalog.json').then(function(r){return r.json()}));}
function get(u){return fetch(u,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw Error(r.status);return r.text()});}
function fromLive(cat,cfg){
  var topics=cat.topics.slice(),seen={};
  return Promise.all(topics.map(function(t){return t.page?get(LIVE+'/'+t.page).then(cards).catch(function(){return null}):Promise.resolve([])})).then(function(lists){
    var shelves=topics.map(function(t,i){var items=lists[i]||[];items.forEach(function(x){seen[x.id]=1});
      return {no:t.no,slug:t.slug,label:t.label,name:t.label,glyph:'box',page:t.page,items:items,failed:lists[i]===null};});
    return get(LIVE+'/'+cat.page).then(cards).catch(function(){return []}).then(function(extra){
      extra=extra.filter(function(x){return !seen[x.id]});
      shelves.push({no:cat.no+'.--',slug:'unsorted',label:'More in this section',name:'More in this section',glyph:'box',items:extra});
      return {category:Object.assign({no:cat.no,name:cat.name,slug:cat.slug,title:cat.name,img_base:'/images/',topic_word:'topics',
        tools_heading:'Tools for this section',tools:DEFAULT_TOOLS,situations:[]},cfg||{}),shelves:shelves,source:'live pages'};
    });
  });
}
var DEFAULT_TOOLS=[
 {id:'call',t:'Call prep',d:'What to say when you call',glyph:'phone'},
 {id:'bus',t:'Plan a trip there',d:'Bus routes to any listing',glyph:'bus',link:'/bus-planner.html'},
 {id:'before',t:'Before you go',d:'What to bring, what to ask',glyph:'list',link:'/apps/tools/before-you-go.html'},
 {id:'compare',t:'Compare options',d:'Side by side, pick one',glyph:'doc',link:'/apps/tools/compare-options.html'},
 {id:'cal',t:'My calendar',d:'Add a visit or a reminder',glyph:'paper',link:'/apps/tools/personal-calendar.html'},
 {id:'write',t:'Help me write',d:'Letters and messages',glyph:'chat',link:'/apps/my-list/letter-helper.html'}];

/* Tools from the tools map (Dec 6: live picks per category, category-tool-spots.csv) then the shared set, max 6.
   Start-here situations from the desk ledger (Real-Life Situations), for sections without their own list. */
function j(u){return fetch(u).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){return null})}
/* Graded master rows the desk/backlog packages placed onto topics (data/placements-<county>.json, make_placements.py).
   Added to the matching topic, skipping ids already there. */
function placed(d,slug){var C=(location.hostname.match(/^(tioga|jefferson)/)||['broome'])[0];
  return Promise.all([j(ROOT+'/data/placements-'+C+'.json'),j(ROOT+'/data/seats-'+C+'.json')]).then(function(a){var m={},p1=(a[0]&&!Array.isArray(a[0]))?a[0][slug]:null,p2=(a[1]||{})[slug];[p1,p2].forEach(function(q){if(q)Object.keys(q).forEach(function(k){m[k]=(m[k]||[]).concat(q[k])})});if(!Object.keys(m).length)return d;
    (d.shelves||[]).forEach(function(s){var add=m[s.slug];if(!add)return;var have={};s.items.forEach(function(x){have[x.id]=1});
      add.forEach(function(x){if(!have[x.id]){var it={id:x.id,n:x.n,sh:s.no,shn:s.label};if(x.p)it.p=x.p;if(x.w)it.w=x.w;s.items.push(it)}})});
    return d}).catch(function(){return d})}
var TOOLPIC71={"/apps/my-list/broome-county-health-finder.html":"pages/apps--my-list--broome-county-health-finder.jpg","/apps/my-list/deadlines-tracker.html":"tiles-sub/community-information-and-media--public-calendars.jpg","/apps/my-list/focus-calm-timer.html":"tiles-sub/parks-and-outdoor-places--public-gardens.jpg","/apps/my-list/help-finder.html":"tiles/101-situations.jpg","/apps/my-list/help-right-now.html":"tiles/help-right-now.jpg","/apps/my-list/letter-helper.html":"tiles/community-information-and-media.jpg","/apps/my-list/my-day-my-path.html":"tools/media-generation-my-list-0-301f8a1e-03f0-443a-ae74-e3998c0b5d7b.webp","/apps/my-list/my-list-workspace.html":"tools/media-generation-my-list-0-301f8a1e-03f0-443a-ae74-e3998c0b5d7b.webp","/apps/my-list/notes.html":"tools/media-generation-my-list-0-301f8a1e-03f0-443a-ae74-e3998c0b5d7b.webp","/apps/my-list/paper-photo-autofill.html":"tiles/government-and-public-services.jpg","/apps/my-list/radio-player.html":"r18/community-information-and-media--radio-stations.webp","/apps/tools/before-you-go.html":"tiles/101-situations.jpg","/apps/tools/caregiver-benefit-navigator.html":"pages/apps--tools--caregiver-benefit-navigator.jpg","/apps/tools/community-calendar-gemini-nov26.html":"pages/apps--tools--community-calendar-gemini-nov26.jpg","/apps/tools/housing-application-tracker.html":"tiles/housing-vouchers-and-application-help.jpg","/apps/tools/job-application-tracker.html":"tiles/employment-and-careers.jpg","/apps/tools/mood-trigger-checkin.html":"pages/apps--tools--mood-trigger-checkin.jpg","/apps/tools/move-in-money-calculator.html":"tiles/money-bills-and-benefits.jpg","/apps/tools/needs-wants-musts-shoulds.html":"pages/apps--tools--needs-wants-musts-shoulds.jpg","/apps/tools/open-right-now-pantry-finder.html":"tiles/food-assistance.jpg","/apps/tools/personal-calendar.html":"pages/apps--tools--personal-calendar.jpg","/apps/tools/plan-my-trip.html":"pages/apps--tools--plan-my-trip.jpg","/apps/tools/resume-builder-paste-nov26.html":"tiles/employment-and-careers.jpg","/apps/tools/symptom-appointment-prep-pad.html":"pages/apps--tools--symptom-appointment-prep-pad.jpg","/apps/tools/tenant-rights-checklist.html":"pages/apps--tools--tenant-rights-checklist.jpg","/apps/tools/what-else-can-help.html":"tiles/directories-and-networks.jpg","/apps/tools/compare-options.html":"pages/apps--tools--compare-options.jpg","/bus-planner.html":"tools/media-generation-find-a-bus-0-914c45be-d38d-4064-ad1a-76856e801778.webp","/local-weather.html":"winter-frost-bench-v1.jpg","/tools/access.html":"tiles/disability-and-accessibility.jpg","/tools/ayuda.html":"tiles/directories-and-networks.jpg","/tools/contact.html":"tiles/community-information-and-media.jpg","/tools/county-info.html":"pages/my-town.jpg","/tools/explore.html":"tiles/outdoor-adventure.jpg","/tools/guides-index.html":"tiles/education-and-learning.jpg","/tools/my-list.html":"tools/media-generation-my-list-0-301f8a1e-03f0-443a-ae74-e3998c0b5d7b.webp","/tools/situations.html":"tiles/101-situations.jpg","/tools/upcoming.html":"tiles/tile-community-events-v2.jpg","/tools/volunteer.html":"tiles/volunteering-and-giving.jpg","/translator.html":"tiles/directories-and-networks.jpg","#call":"r18/technology-and-communications--phone-providers.webp"};/*r71*/
function enrich(d,slug){var C=d.category;
  return Promise.all([j(ROOT+'/data/tool-spots.json'),(C.situations&&C.situations.length)?null:j(ROOT+'/data/situations-all.json'),(C.situations&&C.situations.length)?null:j(ROOT+'/data/situations-jefferson.json')]).then(function(a){
    var spots=(a[0]||{})[slug]||[];
    if(!C.tools||C.tools===DEFAULT_TOOLS){var seen={},t=[];
      spots.forEach(function(x,i){if(!seen[x.link]){seen[x.link]=1;t.push({id:'map'+i,t:x.t,d:x.d,glyph:'doc',link:x.link})}});
      DEFAULT_TOOLS.forEach(function(x){if(t.length<6&&!seen[x.link||x.id]){seen[x.link||x.id]=1;t.push(x)}});C.tools=t}/*r71 pictures on the tools rail (existing Hub pictures only)*/(C.tools||[]).forEach(function(x){if(x&&!x.img){var k=x.link||('#'+x.id);if(TOOLPIC71[k])x.img=TOOLPIC71[k]}});
    if(a[1]&&(!C.situations||!C.situations.length)){var S=a[1],fi=[];S.folders.forEach(function(f,i){if(f.topics.indexOf(slug)>=0)fi.push(i)});
      var out=[],titles={};
      ((a[2]||{}).situations||[]).forEach(function(s){if(out.length<6&&fi.length&&S.folders[fi[0]]&&s.topic&&S.folders.some(function(f,i){return fi.indexOf(i)>=0&&f.name.split(/[ ,&]+/)[0]===s.topic.split(/[ ,&]+/)[0]})){titles[s.t.toLowerCase()]=1;out.push({t:s.t,d:'Ready with local places',topic:'',q:'',link:ROOT+'/situations/index.html?q='+encodeURIComponent(s.t)+'#find'})}});
      S.items.forEach(function(it){if(out.length<12&&fi.indexOf(it[2])>=0&&!titles[it[1].toLowerCase()])out.push({t:it[1],d:S.folders[it[2]].name,topic:'',q:'',link:ROOT+'/situations/index.html?q='+encodeURIComponent(it[1])+'#find'})});
      if(out.length){out.push({t:'More situations like these',d:'All of '+fi.map(function(i){return S.folders[i].name}).join(', '),topic:'',q:'',link:ROOT+'/situations/index.html?area='+encodeURIComponent(S.folders[fi[0]].name)+'#find'})}
      C.situations=out}
    return d})}
function loadCategory(slug){
  return catalog().then(function(c){
    var cat=c.categories.filter(function(x){return x.slug===slug})[0];
    if(!cat)throw Error('No such section: '+slug);
    return fetch(ROOT+'/data/categories/'+slug+'.json').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){
      d.source='baked file';(d.shelves||[]).forEach(function(s){s.items=(s.items||[]).filter(function(i){return !i.trap})});return d;  // trap records in data files stay out of the UI (security package)
    }).catch(function(){
      return fetch(ROOT+'/data/categories/'+slug+'.config.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})
        .then(function(cfg){return fromLive(cat,cfg.category||cfg)});
    }).then(function(d){d.meta=cat;return placed(d,slug)}).then(function(d){return enrich(d,slug)});
  });
}
window.BRHData={catalog:catalog,loadCategory:loadCategory,parseCards:cards,DEFAULT_TOOLS:DEFAULT_TOOLS};
})();
