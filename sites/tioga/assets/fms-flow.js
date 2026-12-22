/* Find My Situation flow (Dan, Dec 17): urgent needs first as a red button that opens over the page,
   then fewer situation boxes, then the plan. The urgent section stays in the page for anyone without scripts. */
(function(){
  var sec=document.getElementById('urgent-needs'); if(!sec) return;
  var find=document.getElementById('find');
  // 1. red button near the top
  var bar=document.createElement('div'); bar.className='fms-urgent-bar';
  bar.innerHTML='<button type="button" class="fms-urgent-btn" aria-haspopup="dialog" aria-controls="urgent-needs">'+
    '<b>Urgent needs: where to turn</b><span>A bed tonight, heat, food, money, safety, medical</span></button>';
  var art=document.querySelector('.ray-art'), anchor=art||find; if(anchor) anchor.parentNode.insertBefore(bar,anchor);
  // 2. the urgent section becomes a panel over the page
  var scrim=document.createElement('div'); scrim.className='fms-scrim'; scrim.hidden=true;
  var dlg=document.createElement('div'); dlg.className='fms-dialog'; dlg.setAttribute('role','dialog'); dlg.setAttribute('aria-modal','true'); dlg.setAttribute('aria-labelledby','fs-h');
  var x=document.createElement('button'); x.type='button'; x.className='brhg-pill fms-x'; x.textContent='✕ Close'; x.setAttribute('aria-label','Close urgent needs');
  sec.parentNode.insertBefore(scrim,sec); dlg.appendChild(x); dlg.appendChild(sec); scrim.appendChild(dlg);
  var last=null;
  function open(){last=document.activeElement; scrim.hidden=false; document.body.classList.add('fms-lock'); x.focus();}
  function close(back){scrim.hidden=true; document.body.classList.remove('fms-lock');
    if(location.hash==='#urgent-needs') history.replaceState(null,'',location.pathname+location.search);
    if(back!==false && last && last.focus) last.focus();}
  bar.querySelector('button').addEventListener('click',open);
  x.addEventListener('click',function(){close()});
  scrim.addEventListener('click',function(e){if(e.target===scrim) close();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!scrim.hidden) close();});
  // "Matching situations" buttons filter the list: close the panel and show the list
  sec.addEventListener('click',function(e){var b=e.target.closest('button[data-tile]'); if(!b) return;
    setTimeout(function(){close(false); var l=document.getElementById('list'); if(l) l.scrollIntoView({block:'start'});},0);});
  // links to #urgent-needs (homepage tile, "Urgent needs" link in the page) open the panel
  document.addEventListener('click',function(e){var a=e.target.closest('a[href$="#urgent-needs"]'); if(!a||dlg.contains(a)) return;
    var u=new URL(a.href,location.href); if(u.pathname!==location.pathname) return; e.preventDefault(); open();});

  // Dan, Dec 17: clicking a situation box that has a guide opens the guide itself (the Wikipedia-style page).
  // "Add to my plan" still works; boxes without a guide still open their pop-up.
  document.addEventListener('click',function(e){
    var sum=e.target.closest('details.sit > summary'); if(!sum) return;
    if(e.target.closest('button, .pickb')) return;
    var g=sum.querySelector('a.sit-guide'); if(!g) return;
    if(e.target.closest('a.sit-guide')) return; // the link handles itself
    e.preventDefault(); (window.BRH_GO||function(u){location.href=u})(g.href);
  },true);
  function hash(){ if(location.hash==='#urgent-needs') open(); }
  window.addEventListener('hashchange',hash); hash();
})();

/* ---- Dec 17 TLC (Dan): river band on top, area dropdowns, guide finder ---- */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  // 1. River band: title, intro and the urgent button sit on the Hub's river picture, like the topic pages.
  var h1=$('main h1')||$('h1.brhg-h'), art=$('.ray-art');
  if(h1&&!$('.fms-band')){
    var band=document.createElement('div'); band.className='fms-band';
    var first=h1.previousElementSibling&&h1.previousElementSibling.classList.contains('crumb')?h1.previousElementSibling:h1;
    first.parentNode.insertBefore(band,first);
    var el=first; while(el && el!==art && !(el.matches&&el.matches('nav.rls-steps,section#find'))){var nx=el.nextElementSibling; band.appendChild(el); el=nx;}
    if(art) art.style.display='none';
  }
  // 2. Life areas and doors become two dropdowns, not a wall of buttons.
  function dropdowns(){
    var fo=$('#folders'), dr=$('#doors'); if(!fo||!fo.children.length||$('.fms-picks')) return false;
    var row=document.createElement('div'); row.className='fms-picks';
    function sel(label,box,attr,allText){
      var w=document.createElement('label'); w.className='fms-pick'; w.innerHTML='<span>'+label+'</span>';
      var s=document.createElement('select'); s.className='brhg-input';
      if(allText){var o=document.createElement('option'); o.value='';o.textContent=allText; s.appendChild(o);}
      [].forEach.call(box.querySelectorAll('button['+attr+']'),function(b){var o=document.createElement('option'); o.value=b.getAttribute(attr); o.textContent=b.textContent.trim(); s.appendChild(o);});
      s.addEventListener('change',function(){
        var b=s.value===''?(attr==='data-door'?box.querySelector('button[aria-pressed="true"]'):box.querySelector('button['+attr+'="-1"]')):box.querySelector('button['+attr+'="'+s.value+'"]');
        if(b) b.click(); });
      // keep the dropdown in step when something else picks an area (urgent panel, links)
      new MutationObserver(function(){var p=box.querySelector('button[aria-pressed="true"]'); var v=p?p.getAttribute(attr):''; if(s.value!==v) s.value=v||'';}).observe(box,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
      w.appendChild(s); row.appendChild(w); return s;
    }
    sel('Life area',fo,'data-f',null);
    if(dr&&dr.children.length) sel('Help for',dr,'data-door','Everyone');
    fo.parentNode.insertBefore(row,fo);
    document.body.classList.add('fms-has-picks');
    return true;
  }
  if(!dropdowns()){var mo=new MutationObserver(function(){if(dropdowns()) mo.disconnect();}); var f=$('#folders'); if(f) mo.observe(f,{childList:true}); var d=$('#doors'); if(d) mo.observe(d,{childList:true});}
  // 3. Guide finder: popular guides by default; guides that match as people type. Only where guides exist.
  var POP=['heat','food','eviction','utility-shutoff','no-money-today','counseling','alcohol','insurance','find-doctor','medicine-out','childcare','work'];
  fetch('/situations/guide/index.html').then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
    var doc=new DOMParser().parseFromString(h,'text/html'), G=[];
    [].forEach.call(doc.querySelectorAll('main a[href]'),function(a){var hr=a.getAttribute('href'); if(/guide\/|^[a-z0-9-]+\.html$/.test(hr)&&!/index\.html$/.test(hr)){var slug=hr.split('/').pop().replace('.html',''); G.push({s:slug,t:a.textContent.trim(),h:'/situations/guide/'+slug+'.html'});}});
    if(!G.length) return;
    var box=document.createElement('div'); box.className='fms-guides brhg-glass';
    var anchor=$('.pick-hint')||$('#count'); if(!anchor) return; anchor.parentNode.insertBefore(box,anchor);
    var by={}; G.forEach(function(g){by[g.s]=g;});
    var STOP={i:1,a:1,an:1,the:1,and:1,or:1,to:1,of:1,in:1,on:1,for:1,my:1,me:1,is:1,it:1,need:1,help:1,with:1,get:1,cant:1,dont:1,im:1,do:1,want:1,got:1,off:1,out:1,just:1,from:1,have:1,has:1,all:1,some:1,about:1,what:1,how:1,where:1,can:1,will:1,our:1,your:1,you:1,they:1,this:1,that:1,now:1,today:1};
    function toks(s){return (s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').match(/[a-z0-9]+/g)||[]).filter(function(w){return w.length>2&&!STOP[w];});}
    var SYN={rent:['housing','eviction','evict','rent'],evicted:['eviction'],landlord:['eviction','repairs','landlord'],lights:['utility','shutoff','electric'],electric:['utility','shutoff'],power:['utility','outage'],gas:['utility','heat'],furnace:['heat'],cold:['heat','warm'],hungry:['food','hungry'],groceries:['food','snap'],job:['work','job'],jobs:['work'],fired:['fired','work'],laid:['laid','work'],kids:['child','childcare'],daycare:['childcare'],sick:['doctor','care'],meds:['medicine'],pills:['medicine'],drinking:['alcohol'],drugs:['alcohol','drug'],sad:['counseling'],depressed:['counseling'],anxiety:['anxiety'],homeless:['shelter','sleeping','homeless'],shelter:['shelter','sleeping'],lawyer:['legal'],court:['court','legal'],phone:['phone'],ride:['ride'],car:['car']};
function stem(w){return w.replace(/(ing|ed|es|s)$/,'');}
    function paint(q){
      var list,head;
      if(q&&q.trim().length>2){
        var qt=[];toks(q).forEach(function(w){qt.push(stem(w));(SYN[w]||[]).forEach(function(x){qt.push(stem(x));});}); if(!qt.length){list=[];}
        else list=G.map(function(g){var tt=toks(g.t).map(stem),ss=g.s.split('-').map(stem),n=0; qt.forEach(function(w){if(ss.indexOf(w)>=0)n+=2; if(tt.some(function(x){return x===w||(w.length>3&&x.indexOf(w)===0)}))n++;}); return [n,g];}).filter(function(x){return x[0]>0;}).sort(function(a,b){return b[0]-a[0];}).slice(0,6).map(function(x){return x[1];});
        head='Step-by-step guides that match';
      } else { list=POP.map(function(s){return by[s];}).filter(Boolean); head='Popular step-by-step guides'; }
      if(!list.length){box.hidden=true; return;} box.hidden=false;
      box.innerHTML='<div class="fms-guides-head"><b>'+head+'</b><a href="/situations/guide/index.html">All '+G.length+' guides ›</a></div><div class="fms-guides-row">'+
        list.map(function(g){return '<a class="fms-gchip" href="'+g.h+'">'+g.t.replace(/[<>&]/g,'')+'</a>';}).join('')+'</div>';
    }
    paint('');
    var old=document.querySelector('a[href$="situations/guide/index.html"].brhg-pill--gold'); if(old&&old.parentNode.tagName==='P'&&!box.contains(old)) old.parentNode.style.display='none';
    var inp=$('#sit-search-input'); if(inp) inp.addEventListener('input',function(){paint(inp.value);});
  }).catch(function(){});
})();

/* ---- Dec 17 (Dan): urgent cards lead straight into the step-by-step guides ---- */
(function(){
  var MAP={
    medical:['er-or-urgent-care','medicine-out','dental-emergency','outdoor-weather-injuries'],
    safe:['order-of-protection','sexual-assault','tech-stalking','crime-victim-costs'],
    sleep:['sleeping-outside','sleeping-in-car','couch-surfing','shelter-denied','shelter-together','teen-nowhere'],
    heat:['heat','utility-shutoff','hazards','outage-equipment'],
    money:['no-money-today','emergency-cash','lost-wallet-id','ebt-lost-stolen'],
    food:['food','hungry-night-weekend','food-no-id','formula-today'],
    somewhere:['day-warm-place','print-wifi-today','hygiene-shower-laundry'],
    mind:['crisis','talk-to-peer','meeting-tonight','relapsed','naloxone-harm-reduction']};
  var SHORT={'er-or-urgent-care':'ER or urgent care?','medicine-out':'Out of medicine','dental-emergency':'Toothache or dental emergency','outdoor-weather-injuries':'Frostbite, hypothermia, heat illness',
    'order-of-protection':'Getting an order of protection','sexual-assault':'After a sexual assault','tech-stalking':'Being tracked or stalked','crime-victim-costs':'Crime victim costs',
    'sleeping-outside':'Sleeping outside tonight','sleeping-in-car':'Sleeping in my car','couch-surfing':'About to lose my spot','shelter-denied':'DSS denied emergency housing','shelter-together':'Shelter for partner, pet or teen son','teen-nowhere':'Teen or young adult, nowhere to stay',
    'heat':"Can't pay heat or utilities",'utility-shutoff':'Shutoff notice or service off','hazards':'Gas smell, CO, downed wires, flood','outage-equipment':'Oxygen or CPAP in an outage',
    'no-money-today':'No money at all today','emergency-cash':'Emergency cash from DSS','lost-wallet-id':'Lost wallet or ID','ebt-lost-stolen':'EBT card lost or stolen',
    'food':'Need food','hungry-night-weekend':'Hungry at night or on a weekend','food-no-id':'Food with no ID or address','formula-today':'Baby formula today',
    'day-warm-place':'A warm place for the day','print-wifi-today':'Print, charge or get online','hygiene-shower-laundry':'Shower, laundry, hygiene',
    'crisis':'In crisis right now','talk-to-peer':'Talk to a peer','meeting-tonight':'A recovery meeting tonight','relapsed':'I relapsed','naloxone-harm-reduction':'Naloxone and test strips'};
  var have=null;
  function dress(){
    var box=document.getElementById('hrn-tiles'); if(!box||!box.children.length||!have) return false;
    if(box.querySelector('.urg-now')) return true;
    [].forEach.call(box.querySelectorAll('.tile'),function(t){
      var btn=t.querySelector('button[data-tile]'); if(!btn) return;
      var list=(MAP[btn.getAttribute('data-tile')]||[]).filter(function(s){return have[s];}); if(!list.length) return;
      var row=t.querySelector('.row'), first=list[0];
      var top=document.createElement('a'); top.className='urg-now'; top.href='/situations/guide/'+first+'.html';
      top.innerHTML='<small>Do this now</small><b>'+SHORT[first]+' ›</b>';
      var more=document.createElement('div'); more.className='urg-more';
      more.innerHTML=list.slice(1).map(function(s){return '<a href="/situations/guide/'+s+'.html">'+SHORT[s]+'</a>';}).join('');
      t.insertBefore(top,row); t.insertBefore(more,row);
      // places links stay, smaller; "Matching situations" becomes a quiet link
      row.classList.add('urg-places');
      [].forEach.call(row.querySelectorAll('a'),function(a){ if(a.getAttribute('href')&&a.getAttribute('href').indexOf('/search.html')===0) a.remove(); });
      var pl=row.querySelector('a'); if(pl) pl.textContent='See places: '+pl.textContent;
      btn.textContent='All situations like this'; btn.classList.add('urg-all');
    });
    return true;
  }
  // which guides exist on this Hub (Broome has them; Tioga and Jefferson keep the old cards until theirs are built)
  fetch('/situations/guide/index.html').then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
    have={}; (h.match(/guide\/([a-z0-9-]+)\.html/g)||[]).forEach(function(m){have[m.replace(/^guide\//,'').replace('.html','')]=1;});
    (h.match(/href="([a-z0-9-]+)\.html"/g)||[]).forEach(function(m){have[m.replace(/^href="/,'').replace('.html"','')]=1;});
    if(!dress()){var b=document.getElementById('hrn-tiles'); if(b){var mo=new MutationObserver(function(){if(dress()) mo.disconnect();}); mo.observe(b,{childList:true});}}
  }).catch(function(){});
})();

/* ---- Dec 17 (Dan): picking a life area shows that area's guides and takes you to them ---- */
(function(){
  var AREA={food:['food'],shelter:['shelter','housing'],safety:['safety'],health:['health'],recovery:['recovery'],money:['money'],legal:['legal'],
    kids:['kids','family'],pregnancy:['pregnancy'],work:['work','jobs'],disability:['disability'],older:['older'],veterans:['veterans'],
    transportation:['transportation'],repairs:['repairs'],household:['household'],phones:['phones'],community:['community'],grief:['grief'],pets:['pets']};
  var secs=null;
  function key(n){return (n||'').toLowerCase().replace(/&amp;/g,'&').split(/[^a-z]+/)[0];}
  fetch('/situations/guide/index.html').then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
    var doc=new DOMParser().parseFromString(h,'text/html'); secs={};
    [].forEach.call(doc.querySelectorAll('main section'),function(s){var hd=s.querySelector('h2'); if(!hd) return; var k=key(hd.textContent);
      (secs[k]=secs[k]||[]); [].forEach.call(s.querySelectorAll('a[href]'),function(a){var slug=a.getAttribute('href').split('/').pop().replace('.html',''); if(!secs[k].some(function(x){return x.s===slug})) secs[k].push({s:slug,t:a.textContent.trim()});});});
  }).catch(function(){});
  document.addEventListener('change',function(e){
    var sel=e.target; if(!sel.closest||!sel.closest('.fms-pick')) return;
    var isArea=sel.closest('.fms-pick')===document.querySelector('.fms-pick'); 
    setTimeout(function(){
      var name=sel.options[sel.selectedIndex].textContent.trim(), box=document.querySelector('.fms-guides');
      if(isArea && box && secs && sel.value!==''&&sel.value!=='-1'){
        var ks=AREA[key(name)]||[key(name)], list=[]; ks.forEach(function(k){(secs[k]||[]).forEach(function(g){if(!list.some(function(x){return x.s===g.s}))list.push(g);});});
        if(list.length){
          box.hidden=false;
          box.innerHTML='<div class="fms-guides-head"><b>'+name.replace(/[<>]/g,'')+': '+list.length+' step-by-step guide'+(list.length===1?'':'s')+'</b><a href="/situations/guide/index.html">All guides ›</a></div>'+
            '<div class="fms-guides-row">'+list.map(function(g){return '<a class="fms-gchip" href="/situations/guide/'+g.s+'.html">'+g.t.replace(/[<>&]/g,'')+'</a>';}).join('')+'</div>'+
            '<p class="fms-next">Start with a guide above, or scroll down for every situation in this area. Tap <b>＋ Add to my plan</b> on the ones that fit you.</p>';
        }
      }
      if(isArea && (sel.value===''||sel.value==='-1')){var inp=document.getElementById('sit-search-input'); if(inp) inp.dispatchEvent(new Event('input'));}
      var target=(box&&!box.hidden)?box:document.getElementById('count');
      if(target) target.scrollIntoView({behavior:'smooth',block:'start'});
    },50);
  });
})();

/* ---- Dec 17 (Dan): "Help for" and "Is this happening today?" do something you can see ---- */
(function(){
  var DOORS={'veterans':['veterans','va-claims','va-health','veteran-housing','veteran-work','military-family','military-money','discharge-upgrade'],
    'older-adults':['senior-meals','senior-housing','medicare-help','home-care','memory-dementia','falls-alert','older-worker','nursing-home-care'],
    'disabilities':['disability','independent-living','equipment','opwdd','deaf','vision','work-disability','accommodation'],
    'new-to-the-us':['immigration-help','english-classes','foreign-degree','school-enroll','bank-no-id','care-no-id'],
    'lgbtq':['lgbtq-adults','lgbtq-youth','trans-health','trans-at-work','name-change','discrimination'],
    'young-people':['young-adult-on-own','teen-nowhere','teen-job','youth-programs','student-housing','college-help'],
    'coming-home':['release-nowhere','job-with-record','record-sealing','loved-one-jail','warrant','leaving-treatment']};
  var have=null;
  fetch('/situations/guide/index.html').then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
    have={}; var doc=new DOMParser().parseFromString(h,'text/html');
    [].forEach.call(doc.querySelectorAll('main a[href]'),function(a){have[a.getAttribute('href').split('/').pop().replace('.html','')]=a.textContent.trim();});
  }).catch(function(){});
  function show(head,slugs,next){
    var box=document.querySelector('.fms-guides'); if(!box||!have) return false;
    var list=slugs.filter(function(s){return have[s];}); if(!list.length) return false;
    box.hidden=false;
    box.innerHTML='<div class="fms-guides-head"><b>'+head+'</b><a href="/situations/guide/index.html">All guides ›</a></div><div class="fms-guides-row">'+
      list.map(function(s){return '<a class="fms-gchip" href="/situations/guide/'+s+'.html">'+have[s].replace(/[<>&]/g,'')+'</a>';}).join('')+'</div><p class="fms-next">'+next+'</p>';
    return box;
  }
  // Help for (doors)
  document.addEventListener('change',function(e){
    var pick=e.target.closest&&e.target.closest('.fms-pick'); if(!pick||pick===document.querySelector('.fms-pick')) return;
    var sel=e.target, slug=sel.value, name=sel.options[sel.selectedIndex].textContent.trim();
    setTimeout(function(){
      var box=null;
      if(slug&&DOORS[slug]) box=show('Step-by-step guides for '+name.replace(/[<>]/g,''),DOORS[slug],'These guides are made for '+name.replace(/[<>]/g,'')+'. The situations below are now only the ones that fit too. Tap <b>＋ Add to my plan</b> on any that fit you.');
      if(!slug){var inp=document.getElementById('sit-search-input'); if(inp) inp.dispatchEvent(new Event('input'));}
      var t=box||document.getElementById('count'); if(t) t.scrollIntoView({behavior:'smooth',block:'start'});
    },50);
  });
  // Is this happening today?
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('#today-q [data-today]'); if(!b) return;
    [].forEach.call(document.querySelectorAll('#today-q [data-today]'),function(x){x.setAttribute('aria-pressed',String(x===b));});
    var note=document.getElementById('today-note'); if(!note){note=document.createElement('p'); note.id='today-note'; note.className='fms-next'; document.getElementById('today-q').appendChild(note);}
    if(b.getAttribute('data-today')==='yes'){
      note.innerHTML='Start with urgent help. It\'s open now; close it any time to come back here.';
      var u=document.querySelector('.fms-urgent-btn'); if(u) u.click();
    } else {
      note.innerHTML='Good, you have a little time. Pick a life area or type what\'s going on, open the guides, and tap <b>＋ Add to my plan</b> on everything that fits. Your plan sorts it all for you.';
      var t=document.querySelector('.fms-guides:not([hidden])')||document.getElementById('count'); if(t) t.scrollIntoView({behavior:'smooth',block:'start'});
    }
  });
})();

/* ---- Dec 17 (Dan): "Narrow it down" = the locked Nov 18 refine list (Pen Pals: LOCKED — Nov 18 refine options).
   Pick about you, then Search. Picks move matching situations and guides to the top; benefits are a signal,
   never a gate. Only age hides anything (situations only for another age group). ---- */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  // option: [value, label, effect]  effect: b = groups to boost, x = groups to hide, k = title words to boost, g = guides, ex = exclusive pick
  var Q=[
   {k:'age',l:'Age',one:1,o:[
     ['u13','Under 13',{b:['young-people'],x:['older-adults'],g:['youth-programs','school-problems','summer-meals','special-education']}],
     ['13-17','13–17',{b:['young-people'],x:['older-adults'],g:['teen-job','teen-nowhere','youth-programs','learner-permit','lgbtq-youth']}],
     ['18-24','18–24',{b:['young-people'],x:['older-adults'],g:['young-adult-on-own','college-help','student-housing','ged-hse','work-today']}],
     ['25-59','25–59',{x:['older-adults','young-people']}],
     ['60','60 and older',{b:['older-adults'],x:['young-people'],g:['senior-meals','senior-housing','medicare-help','home-care','medicare-savings','older-worker']}]]},
   {k:'inc',l:'Income',one:1,o:[
     ['none','No income',{k:['no money','no income','emergency','free'],g:['no-money-today','emergency-cash','snap-help','dss-help','free-things']}],
     ['pov','At or below the poverty line',{k:['low income','low-income','free','afford'],g:['snap-help','dss-help','heat','taxes-help','free-phone','home-internet']}]]},
   {k:'ben',l:'Benefits you get now',o:[
     ['ssi','SSI',{k:['ssi'],g:['ssi-ssdi','rep-payee','benefits-cut','benefits-appeal']}],
     ['ssdi','SSDI',{k:['ssdi','disability benefit'],g:['ssi-ssdi','part-time-benefits','work-disability','benefits-cut']}],
     ['snap','SNAP / food assistance',{k:['snap','ebt','food stamp'],g:['snap-help','snap-cut','ebt-lost-stolen']}],
     ['cash','Cash assistance (TANF or Safety Net)',{k:['cash assistance','safety net','dss'],g:['dss-help','emergency-cash','benefits-appeal']}],
     ['heap','HEAP / utility help',{k:['heap','heat','utility'],g:['heat','utility-shutoff']}],
     ['hous','Housing assistance',{k:['section 8','voucher','public housing'],g:['section-8','housing','repairs-landlord']}],
     ['ui','Unemployment',{k:['unemployment'],g:['file-unemployment','ui-claim-stuck','work-search','insurance-after-job']}],
     ['pns','Other / prefer not to say',{ex:1}]]},
   {k:'ins',l:'Health insurance',o:[
     ['none','No health insurance',{ex:1,k:['uninsured','no insurance','health insurance','free clinic'],g:['insurance','insurance-after-job','find-doctor','medical-bill']}],
     ['mcaid','Medicaid',{k:['medicaid'],g:['medicaid-lost','medical-ride','insurance-appeal']}],
     ['mcare','Medicare',{k:['medicare'],g:['medicare-help','medicare-savings']}],
     ['oth','Other coverage',{k:['insurance'],g:['insurance-appeal','medical-bill']}]]},
   {k:'cit',l:'Citizenship / immigration',one:1,o:[
     ['us','U.S. citizen or national',{}],
     ['gc','Green card holder',{b:['new-to-the-us'],g:['immigration-help','english-classes','foreign-degree']}],
     ['ref','Refugee or granted asylum',{b:['new-to-the-us'],k:['refugee','asylum'],g:['immigration-help','english-classes','school-enroll','foreign-degree']}],
     ['oth','Other immigration status',{b:['new-to-the-us'],k:['immigra'],g:['immigration-help','care-no-id','bank-no-id','food-no-id']}],
     ['any','Looking regardless of status',{k:['no id','without id','undocument'],g:['care-no-id','food-no-id','bank-no-id','immigration-help']}]]},
   {k:'hh',l:'Household',o:[
     ['single','Single',{}],['part','Partnered / married',{}],
     ['par','Parent or guardian',{k:['child','kids','parent'],g:['childcare','parenting','school-supplies','child-support','prek-headstart']}],
     ['care','Caring for another adult',{k:['caregiver','caring for'],g:['caregiver','home-care','mental-illness-caregiver','memory-dementia','family-leave']}]]},
   {k:'vet',l:'Veteran connection',o:[
     ['vet','Veteran',{b:['veterans'],g:['veterans','va-claims','va-health','veteran-housing','veteran-work','discharge-upgrade']}],
     ['srv','Currently serving',{b:['veterans'],k:['military','service member'],g:['military-family','military-money','va-health']}],
     ['fam','Military / veteran family member',{b:['veterans'],k:['military famil','spouse'],g:['military-family','military-money','va-claims']}]]},
   {k:'dis',l:'Disability / accessibility',o:[
     ['phys','Physical / mobility',{b:['disabilities'],k:['wheelchair','mobility','accessib'],g:['equipment','paratransit-accessible','disability-parking','home-repair-owner']}],
     ['blind','Blind / low vision',{b:['disabilities'],k:['blind','low vision'],g:['vision','glasses-dentures-hearing']}],
     ['deaf','Deaf / hard of hearing',{b:['disabilities'],k:['deaf','hard of hearing'],g:['deaf','glasses-dentures-hearing']}],
     ['idd','Learning / intellectual / developmental',{b:['disabilities'],k:['developmental','autism','learning','opwdd'],g:['opwdd','special-education','early-intervention']}],
     ['mh','Mental health-related',{b:['disabilities'],k:['mental health','mental illness'],g:['counseling','psychiatric-rights','ptsd-trauma','mental-illness-caregiver']}],
     ['recov','Substance use disorder / in recovery',{b:['disabilities'],k:['recovery','sober','addiction','substance'],g:['recovery-at-work','accommodation','treatment-privacy','sober-living','start-mat','talk-to-peer','ada-rights']}],
     ['chron','Chronic illness',{b:['disabilities'],k:['chronic','illness'],g:['chronic-conditions','cancer-help','medicines-manage']}],
     ['gen','Other / general',{b:['disabilities'],g:['disability','independent-living','ada-rights','accommodation']}]]},
   {k:'rec',l:'Substance use and recovery',o:[
     ['use','Help with alcohol / drug use',{k:['alcohol','drug','drinking'],g:['alcohol','mental-health-and-substance']}],
     ['tx','Treatment options',{k:['treatment','detox','rehab'],g:['start-mat','mental-health-and-substance','treatment-privacy']}],
     ['peer','Recovery and peer support',{k:['recovery','peer','sober'],g:['talk-to-peer','meeting-tonight','sober-living','recovery-at-work','sober-fun']}],
     ['od','Overdose prevention / safer use',{k:['overdose','naloxone','narcan'],g:['naloxone-harm-reduction']}],
     ['fam','Support for family / loved ones',{k:['loved one','family member'],g:['loved-one-using']}]]},
   {k:'preg',l:'Pregnancy / babies / young children',o:[
     ['preg','Pregnant',{k:['pregnan','prenatal'],g:['pregnancy','pregnancy-options','newborn-postpartum']}],
     ['baby','Recently had a baby',{k:['newborn','baby','postpartum','formula'],g:['newborn-postpartum','formula-today','baby-supplies','car-seat']}],
     ['tod','Caring for a toddler / young child',{k:['toddler','young child','preschool'],g:['prek-headstart','early-intervention','childcare','baby-supplies']}]]},
   {k:'ride',l:'Getting around',o:[
     ['car','I have a car',{}],
     ['bus','I take the bus',{k:['bus','transit'],g:['bus']}],
     ['need','I need a ride',{k:['ride','transport','van'],g:['need-a-ride-now','ride-to-work','bus']}],
     ['acc','I need an accessible ride',{b:['disabilities'],k:['paratransit','accessible','wheelchair'],g:['paratransit-accessible','medical-ride']}],
     ['med','I need rides to medical appointments',{k:['medical transport','medicaid transportation','ride'],g:['medical-ride']}]]},
   {k:'lang',l:'Language',o:[
     ['en','English is fine',{}],
     ['es','Spanish / Español',{k:['spanish','español','bilingual'],g:['english-classes']}],
     ['oth','Another language',{k:['interpret','translat','language'],g:['english-classes','immigration-help']}],
     ['interp','I need an interpreter',{k:['interpret','translat'],g:['english-classes']}],
     ['asl','Sign language (ASL)',{b:['disabilities'],k:['asl','deaf','sign language'],g:['deaf']}]]}];
  var QK={}; Q.forEach(function(q){QK[q.k]=q;});
  fetch('/data/situation-labels.json?v=20261217w').then(function(r){return r.ok?r.json():{};}).then(function(j){window.FMS_LAB=j;}).catch(function(){});
  var A={}; try{A=JSON.parse(localStorage.getItem('fms-rf2')||'{}')||{};}catch(e){A={};}
  function save(){try{localStorage.setItem('fms-rf2',JSON.stringify(A)); localStorage.setItem('fms-rf2-out',JSON.stringify({w:words(),g:plan().g}));}catch(e){}}
  function picked(k){return A[k]||[];}
  function opt(k,v){var r=null; QK[k].o.forEach(function(o){if(o[0]===v)r=o;}); return r;}
  function paint(d){[].forEach.call(d.querySelectorAll('.fms-q'),function(q){var k=q.getAttribute('data-k');
      [].forEach.call(q.querySelectorAll('button'),function(x){x.setAttribute('aria-pressed',String(picked(k).indexOf(x.getAttribute('data-v'))>=0));});
      var v=q.querySelector('.fq-v'); if(v){var t=picked(k).map(function(x){var o=opt(k,x);return o?o[1]:x;}); v.textContent=t.length?t.join(', '):'any'; q.classList.toggle('has',!!t.length);}});
    var n=0; Object.keys(A).forEach(function(k){n+=picked(k).length;}); var c=d.querySelector('.fms-n'); if(c) c.textContent=n?(n+' picked'):'';}
  function build(){
    var picks=$('.fms-picks'); if(!picks||$('.fms-refine')) return !!$('.fms-refine');
    var d=document.createElement('details'); d.className='fms-refine brhg-glass';
    d.innerHTML='<summary><b>Narrow it down</b> <span>about you · optional · skip anything</span> <span class="fms-n"></span></summary>'+
      '<div class="fms-qs">'+Q.map(function(q){return '<details class="fms-q" data-k="'+q.k+'"><summary><b>'+q.l+'</b> <span class="fq-v"></span></summary><div><em>'+(q.one?'Pick one':'Pick any that fit')+'</em>'+
        q.o.map(function(o){return '<button type="button" class="brhg-pill" data-v="'+o[0]+'" aria-pressed="false">'+o[1]+'</button>';}).join('')+'</div></details>';}).join('')+'</div>'+
      '<p class="fms-qnote">Answers stay on this device. Your picks move the closest matches to the top; nothing is hidden except situations only for another age group. Benefits never rule anything out. Skip anything you don\'t want to answer.</p>';
    picks.parentNode.insertBefore(d,picks.nextSibling);
    d.addEventListener('click',function(e){var b=e.target.closest('.fms-q button'); if(!b) return; var k=b.closest('.fms-q').getAttribute('data-k'), v=b.getAttribute('data-v'), q=QK[k], cur=picked(k).slice(), on=cur.indexOf(v)>=0;
      if(q.one) cur=on?[]:[v];
      else if(on) cur.splice(cur.indexOf(v),1);
      else if(opt(k,v)[2].ex) cur=[v];
      else cur=cur.filter(function(x){return !opt(k,x)[2].ex;}).concat(v);
      if(cur.length) A[k]=cur; else delete A[k]; save(); paint(d); markDirty(); if(q.one&&cur.length){var dq=b.closest('details.fms-q'); if(dq) dq.open=false;}});
    d.addEventListener('toggle',function(e){var t=e.target; if(t.matches&&t.matches('details.fms-q')&&t.open){[].forEach.call(d.querySelectorAll('details.fms-q[open]'),function(o){if(o!==t)o.open=false;});}},true);
    var go=document.createElement('div'); go.className='fms-go';
    go.innerHTML='<button type="button" class="brhg-pill brhg-pill--gold fms-go-btn">Search with my picks</button><button type="button" class="brhg-pill fms-clear">Clear</button><span class="fms-sum" role="status" aria-live="polite"></span>';
    d.parentNode.insertBefore(go,d.nextSibling);
    go.querySelector('.fms-go-btn').addEventListener('click',run);
    go.querySelector('.fms-clear').addEventListener('click',function(){A={}; save(); paint(d);
      var f=document.querySelector('.fms-pick select'); if(f&&f.selectedIndex!==0){f.selectedIndex=0;f.dispatchEvent(new Event('change',{bubbles:true}));}
      var inp=$('#sit-search-input'); if(inp){inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));}
      if(window.FMS) FMS.refine({}); go.querySelector('.fms-sum').textContent=''; var gb=$('.fms-go-btn'); if(gb) gb.classList.remove('fms-dirty');});
    paint(d); if(Object.keys(A).length){d.open=true; markDirty(); save();}
    if(location.hash==='#refine'){d.open=true; setTimeout(function(){d.scrollIntoView({behavior:'smooth',block:'start'});},400);}
    return true;
  }
  function markDirty(){var b=$('.fms-go-btn'); if(b) b.classList.add('fms-dirty');}
  function plan(){
    var p={ex:[],boost:[],kw:[],g:[],exfNames:[]};
    function add(a,v){if(v&&a.indexOf(v)<0)a.push(v);}
    ['ben','ins','dis','rec','vet','cit','preg','hh','inc','age'].map(function(k){return QK[k];}).forEach(function(q){picked(q.k).forEach(function(v){var e=(opt(q.k,v)||[0,0,{}])[2];
      (e.b||[]).forEach(function(x){add(p.boost,x);}); (e.x||[]).forEach(function(x){add(p.ex,x);});
      (e.k||[]).forEach(function(x){add(p.kw,x);}); (e.g||[]).forEach(function(x){add(p.g,x);});});});
    p.ex=p.ex.filter(function(x){return p.boost.indexOf(x)<0;});
    // Maxine + Annabelle's labels (data/situation-labels.json): match picks on what each situation is really about
    var L={ben:function(v){return v==='pns'?[]:['ben:'+v];},ins:function(v){return ['ins:'+v];},inc:function(){return ['inc:low'];},
      cit:function(v){return v==='any'?['cit:any']:(v==='us'?[]:(v==='oth'?['cit:need','cit:any']:['cit:need']));},hh:function(v){return ['hh:'+v];},
      age:function(v){return ['age:'+v];},vet:function(v){return ['vet:'+v];},dis:function(v){return ['dis:'+v];},rec:function(v){return ['rec:'+v];},preg:function(v){return ['preg:'+v];}};
    p.lab=[]; Object.keys(L).forEach(function(k){picked(k).forEach(function(v){L[k](v).forEach(function(x){add(p.lab,x);});});});
    return p;
  }
  function words(){var out=[]; Q.forEach(function(q){picked(q.k).forEach(function(v){var o=opt(q.k,v); if(o&&!o[2].ex||(o&&q.k==='ins')) out.push(o[1]);});}); return out;}
  // Crisis panel first (Vinny, Dec 22): when urgent words have put the help panel on screen, a search must never scroll it away.
  function helpFirst(t){var p=[].filter.call(document.querySelectorAll('.brh-urgent-search'),function(e){return !e.hidden&&e.offsetParent})[0];
    if(p&&t&&(p.compareDocumentPosition(t)&4)){p.style.scrollMarginTop='12px';return p}return t}
  function run(){
    if(!window.FMS) return; var p=plan(); FMS.refine(p);
    var b=$('.fms-go-btn'); if(b) b.classList.remove('fms-dirty');
    var inp=$('#sit-search-input'); if(inp&&inp.value) inp.dispatchEvent(new Event('input',{bubbles:true}));
    var parts=[]; var sels=document.querySelectorAll('.fms-pick select');
    [].forEach.call(sels,function(s){if(s.value!==''&&s.value!=='-1') parts.push(s.options[s.selectedIndex].textContent.trim());});
    if(inp&&inp.value.trim()) parts.unshift('"'+inp.value.trim()+'"');
    parts=parts.concat(words());
    var sum=$('.fms-sum'); if(sum) sum.textContent=parts.length?'Showing matches for: '+parts.join(' · '):'Showing everything';
    guides(p);
    p.A=A; if(window.FMS_PLACES){ window.FMS_PLACES(p); } else setTimeout(function(){var t=$('.fms-guides:not([hidden])')||$('#count'); if(t) helpFirst(t).scrollIntoView({behavior:'smooth',block:'start'});},120);
  }
  // guides: "Help for" group first, then what you picked, crossed with the life area if one is chosen
  var IDX=null, AREA={food:['food'],shelter:['shelter','housing'],safety:['safety'],health:['health'],recovery:['recovery'],money:['money'],legal:['legal'],kids:['kids','family'],pregnancy:['pregnancy'],work:['work','jobs'],disability:['disability'],older:['older'],veterans:['veterans'],transportation:['transportation'],repairs:['repairs'],household:['household'],phones:['phones'],community:['community'],grief:['grief'],pets:['pets']};
  var GROUP={'veterans':['veterans','va-claims','va-health','veteran-housing','veteran-work','military-family','military-money','discharge-upgrade'],
    'older-adults':['senior-meals','senior-housing','medicare-help','home-care','memory-dementia','falls-alert','older-worker','nursing-home-care','medicare-savings','property-tax'],
    'disabilities':['disability','independent-living','equipment','opwdd','deaf','vision','work-disability','accommodation','paratransit-accessible','disability-parking','ssi-ssdi'],
    'new-to-the-us':['immigration-help','english-classes','foreign-degree','school-enroll','bank-no-id','care-no-id'],
    'lgbtq':['lgbtq-adults','lgbtq-youth','trans-health','trans-at-work','name-change','discrimination'],
    'young-people':['young-adult-on-own','teen-job','youth-programs','student-housing','college-help','learner-permit'],
    'coming-home':['release-nowhere','job-with-record','record-sealing','loved-one-jail','warrant','leaving-treatment']};
  fetch('/situations/guide/index.html').then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
    var doc=new DOMParser().parseFromString(h,'text/html'); IDX={t:{},sec:{}};
    [].forEach.call(doc.querySelectorAll('main section'),function(s){var hd=s.querySelector('h2'); var k=hd?hd.textContent.toLowerCase().split(/[^a-z]+/)[0]:'';
      [].forEach.call(s.querySelectorAll('a[href]'),function(a){var sl=a.getAttribute('href').split('/').pop().replace('.html',''); IDX.t[sl]=a.textContent.trim(); (IDX.sec[k]=IDX.sec[k]||{})[sl]=1;});});
  }).catch(function(){});
  function guides(p){
    var box=$('.fms-guides'); if(!box||!IDX) return;
    var want=[]; function add(s){if(want.indexOf(s)<0)want.push(s);}
    var door=document.querySelectorAll('.fms-pick select')[1]; if(door&&door.value&&GROUP[door.value]) GROUP[door.value].forEach(add);
    p.g.forEach(add); p.boost.forEach(function(g){(GROUP[g]||[]).forEach(add);});
    var area=document.querySelector('.fms-pick select'), areaName=area&&area.value!==''&&area.value!=='-1'?area.options[area.selectedIndex].textContent.trim():'';
    var inArea={}; if(areaName){(AREA[areaName.toLowerCase().split(/[^a-z]+/)[0]]||[]).forEach(function(k){Object.keys(IDX.sec[k]||{}).forEach(function(s){inArea[s]=1;});});
      var kw=areaName.toLowerCase().replace(/&/g,' ').split(/[^a-z]+/).filter(function(w){return w.length>3&&['help','care','costs','your','with','other','life'].indexOf(w)<0;}).map(function(w){return w.replace(/(ing|es|s)$/,'');});
      Object.keys(IDX.t).forEach(function(sl){var t=(IDX.t[sl]+' '+sl).toLowerCase(); if(kw.some(function(w){return t.indexOf(w)>=0;})) inArea[sl]=1;});}
    want=want.filter(function(s){return IDX.t[s];});
    var both=areaName?want.filter(function(s){return inArea[s];}):want;
    var list=both.length?both:(areaName?Object.keys(inArea).slice(0,12):want);
    if(!list.length) return;
    var head=both.length?(areaName?'Guides for you in '+areaName:'Guides that fit what you picked'):'Guides in '+areaName;
    box.hidden=false;
    box.innerHTML='<div class="fms-guides-head"><b>'+head.replace(/[<>]/g,'')+'</b><a href="/situations/guide/index.html">All guides ›</a></div><div class="fms-guides-row">'+
      list.slice(0,16).map(function(s){return '<a class="fms-gchip" href="/situations/guide/'+s+'.html">'+IDX.t[s].replace(/[<>&]/g,'')+'</a>';}).join('')+'</div>'+
      '<p class="fms-next">The situations below put your closest matches first. Tap <b>＋ Add to my plan</b> on the ones that fit.</p>';
  }
  if(!build()){var mo=new MutationObserver(function(){if(build()) mo.disconnect();}); mo.observe(document.body,{childList:true,subtree:true});}
  document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='sit-search-input'){e.preventDefault(); run();}});
})();

/* ---- Dec 17 (Dan): "Narrow it down" is the header of the page: one panel holds the search box, life area,
   help-for, the about-you questions, the today question and the search button ---- */
(function(){
  function go(){
    var s=document.getElementById('find'); if(!s||s.classList.contains('fms-head')) return !!s;
    var r=s.querySelector('details.fms-refine'), g=s.querySelector('.fms-go'), t=document.getElementById('today-q');
    if(!r||!g) return false;
    s.classList.add('fms-head','brhg-glass');
    var h=document.getElementById('find-h'); if(h){h.textContent='Narrow it down';}
    if(h&&!s.querySelector('.fms-head-sub')){var p=document.createElement('p');p.className='fms-head-sub';p.textContent='Say what is going on, pick a life area or who it\u2019s for, and tell us a little about you. Everything is optional.';h.parentNode.insertBefore(p,h.nextSibling);}
    var lbl=s.querySelector('p.lbl'); if(lbl) lbl.hidden=true;
    var sum=r.querySelector('summary'); if(sum){var b=sum.querySelector('b'); if(b) b.textContent='About you'; var sp=sum.querySelector('span:not(.fms-n)'); if(sp) sp.textContent='tap any to answer \u00b7 all optional';}
    if(t){ t.classList.remove('brhg-glass'); var sub=s.querySelector('.fms-head-sub'); s.insertBefore(t,sub?sub.nextSibling:s.firstChild); }
    r.open=true;
    return true;
  }
  if(!go()){var n=0,iv=setInterval(function(){if(go()||++n>40)clearInterval(iv);},150);}
})();
