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
    e.preventDefault(); location.href=g.href;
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

/* ---- Dec 17 (Dan): "Narrow it down" — pick about you, then Search; everything ties together ---- */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  var Q=[
    {k:'age',label:'Age',opts:[['u18','Under 18'],['18-24','18–24'],['25-59','25–59'],['60','60 or older']]},
    {k:'vet',label:'Veteran or military family',opts:[['y','Yes'],['n','No']]},
    {k:'dis',label:'Disability (you or someone you care for)',opts:[['y','Yes'],['n','No']]},
    {k:'kids',label:'Kids under 18 at home',opts:[['y','Yes'],['n','No']]},
    {k:'preg',label:'Pregnant, or a baby or toddler at home',opts:[['y','Yes'],['n','No']]},
    {k:'new',label:'New to the U.S.',opts:[['y','Yes'],['n','No']]},
    {k:'home',label:'Coming home from jail or prison',opts:[['y','Yes'],['n','No']]},
    {k:'lgbt',label:'LGBTQ+',opts:[['y','Yes'],['n','No']]}];
  var A={};
  function build(){
    var picks=$('.fms-picks'); if(!picks||$('.fms-refine')) return !!$('.fms-refine');
    var d=document.createElement('details'); d.className='fms-refine brhg-glass';
    d.innerHTML='<summary><b>Narrow it down</b> <span>about you · optional · skip anything</span></summary>'+
      '<div class="fms-qs">'+Q.map(function(q){return '<div class="fms-q" data-k="'+q.k+'"><span>'+q.label+'</span><div>'+
        q.opts.map(function(o){return '<button type="button" class="brhg-pill" data-v="'+o[0]+'" aria-pressed="false">'+o[1]+'</button>';}).join('')+'</div></div>';}).join('')+'</div>'+
      '<p class="fms-qnote">Answers stay on this device. "No" hides situations that are only for that group. Skip anything you don\'t want to answer.</p>';
    picks.parentNode.insertBefore(d,picks.nextSibling);
    d.addEventListener('click',function(e){var b=e.target.closest('.fms-q button'); if(!b) return; var q=b.closest('.fms-q'), k=q.getAttribute('data-k'), v=b.getAttribute('data-v');
      A[k]=A[k]===v?undefined:v; [].forEach.call(q.querySelectorAll('button'),function(x){x.setAttribute('aria-pressed',String(A[k]===x.getAttribute('data-v')));}); markDirty();});
    // the Search button: applies typed words + life area + help for + these answers
    var go=document.createElement('div'); go.className='fms-go';
    go.innerHTML='<button type="button" class="brhg-pill brhg-pill--gold fms-go-btn">Search with my picks</button><button type="button" class="brhg-pill fms-clear">Clear</button><span class="fms-sum" role="status" aria-live="polite"></span>';
    d.parentNode.insertBefore(go,d.nextSibling);
    go.querySelector('.fms-go-btn').addEventListener('click',run);
    go.querySelector('.fms-clear').addEventListener('click',function(){A={}; [].forEach.call(d.querySelectorAll('.fms-q button'),function(x){x.setAttribute('aria-pressed','false');});
      [].forEach.call(document.querySelectorAll('.fms-pick select'),function(s){if(s.value!==''&&s.options[0].value===''){s.value='';s.dispatchEvent(new Event('change',{bubbles:true}));}});
      var f=document.querySelector('.fms-pick select'); if(f&&f.selectedIndex!==0){f.selectedIndex=0;f.dispatchEvent(new Event('change',{bubbles:true}));}
      var inp=$('#sit-search-input'); if(inp){inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));}
      if(window.FMS) FMS.refine({}); go.querySelector('.fms-sum').textContent='';});
    return true;
  }
  function markDirty(){var b=$('.fms-go-btn'); if(b) b.classList.add('fms-dirty');}
  function plan(){
    var ex=[],boost=[],exf=[];
    if(A.age==='u18'||A.age==='18-24'){boost.push('young-people');ex.push('older-adults');}
    if(A.age==='25-59'){ex.push('older-adults','young-people');}
    if(A.age==='60'){boost.push('older-adults');ex.push('young-people');}
    var G={vet:'veterans',dis:'disabilities',new:'new-to-the-us',home:'coming-home',lgbt:'lgbtq'};
    Object.keys(G).forEach(function(k){if(A[k]==='y')boost.push(G[k]); if(A[k]==='n')ex.push(G[k]);});
    if(A.kids==='n'&&A.age!=='u18') exf.push('Kids, Teens & Parenting');
    if(A.preg==='n') exf.push('Pregnancy, Babies & Toddlers');
    return {ex:ex,boost:boost,exfNames:exf};
  }
  function words(){var out=[]; var age={u18:'under 18','18-24':'18–24','25-59':'25–59','60':'60+'}[A.age]; if(age) out.push(age);
    var L={vet:'veteran',dis:'disability',kids:'kids at home',preg:'pregnancy or baby',new:'new to the U.S.',home:'coming home',lgbt:'LGBTQ+'};
    Object.keys(L).forEach(function(k){if(A[k]==='y')out.push(L[k]); if(A[k]==='n')out.push('not '+L[k]);}); return out;}
  function run(){
    if(!window.FMS) return; var p=plan(); FMS.refine(p);
    var b=$('.fms-go-btn'); if(b) b.classList.remove('fms-dirty');
    var inp=$('#sit-search-input'); if(inp&&inp.value) inp.dispatchEvent(new Event('input',{bubbles:true}));
    var parts=[]; var sels=document.querySelectorAll('.fms-pick select');
    [].forEach.call(sels,function(s){if(s.value!==''&&!(s.value==='-1')) parts.push(s.options[s.selectedIndex].textContent.trim());});
    if(inp&&inp.value.trim()) parts.unshift('"'+inp.value.trim()+'"');
    parts=parts.concat(words());
    var sum=$('.fms-sum'); if(sum) sum.textContent=parts.length?'Showing matches for: '+parts.join(' · '):'Showing everything';
    guides(p);
    setTimeout(function(){var t=$('.fms-guides:not([hidden])')||$('#count'); if(t) t.scrollIntoView({behavior:'smooth',block:'start'});},120);
  }
  // cross-matched guides: the groups you said yes to, inside the life area you picked
  var IDX=null, AREA={food:['food'],shelter:['shelter','housing'],safety:['safety'],health:['health'],recovery:['recovery'],money:['money'],legal:['legal'],kids:['kids','family'],pregnancy:['pregnancy'],work:['work','jobs'],disability:['disability'],older:['older'],veterans:['veterans'],transportation:['transportation'],repairs:['repairs'],household:['household'],phones:['phones'],community:['community'],grief:['grief'],pets:['pets']};
  var GROUP={'veterans':['veterans','va-claims','va-health','veteran-housing','veteran-work','military-family','military-money','discharge-upgrade'],
    'older-adults':['senior-meals','senior-housing','medicare-help','home-care','memory-dementia','falls-alert','older-worker','nursing-home-care','medicare-savings','property-tax'],
    'disabilities':['disability','independent-living','equipment','opwdd','deaf','vision','work-disability','accommodation','paratransit-accessible','disability-parking','ssi-ssdi'],
    'new-to-the-us':['immigration-help','english-classes','foreign-degree','school-enroll','bank-no-id','care-no-id'],
    'lgbtq':['lgbtq-adults','lgbtq-youth','trans-health','trans-at-work','name-change','discrimination'],
    'young-people':['young-adult-on-own','teen-nowhere','teen-job','youth-programs','student-housing','college-help','learner-permit'],
    'coming-home':['release-nowhere','job-with-record','record-sealing','loved-one-jail','warrant','leaving-treatment']};
  var EXTRA={kids:['childcare','school-problems','school-supplies','youth-programs','summer-meals','child-support','custody','prek-headstart'],preg:['pregnancy','newborn-postpartum','formula-today','baby-supplies','car-seat','early-intervention']};
  fetch('/situations/guide/index.html').then(function(r){if(!r.ok) throw 0; return r.text();}).then(function(h){
    var doc=new DOMParser().parseFromString(h,'text/html'); IDX={t:{},sec:{}};
    [].forEach.call(doc.querySelectorAll('main section'),function(s){var hd=s.querySelector('h2'); var k=hd?hd.textContent.toLowerCase().split(/[^a-z]+/)[0]:'';
      [].forEach.call(s.querySelectorAll('a[href]'),function(a){var sl=a.getAttribute('href').split('/').pop().replace('.html',''); IDX.t[sl]=a.textContent.trim(); (IDX.sec[k]=IDX.sec[k]||{})[sl]=1;});});
  }).catch(function(){});
  function guides(p){
    var box=$('.fms-guides'); if(!box||!IDX) return;
    var want=[]; p.boost.forEach(function(g){(GROUP[g]||[]).forEach(function(s){if(want.indexOf(s)<0)want.push(s);});});
    if(A.kids==='y') EXTRA.kids.forEach(function(s){if(want.indexOf(s)<0)want.push(s);});
    if(A.preg==='y') EXTRA.preg.forEach(function(s){if(want.indexOf(s)<0)want.push(s);});
    var door=document.querySelectorAll('.fms-pick select')[1]; if(door&&door.value&&GROUP[door.value]) GROUP[door.value].forEach(function(s){if(want.indexOf(s)<0)want.unshift(s);});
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
      list.slice(0,14).map(function(s){return '<a class="fms-gchip" href="/situations/guide/'+s+'.html">'+IDX.t[s].replace(/[<>&]/g,'')+'</a>';}).join('')+'</div>'+
      '<p class="fms-next">The situations below are narrowed to your picks too. Tap <b>＋ Add to my plan</b> on the ones that fit.</p>';
  }
  if(!build()){var mo=new MutationObserver(function(){if(build()) mo.disconnect();}); mo.observe(document.body,{childList:true,subtree:true});}
  // pressing Enter in the "What's going on?" box runs the same search
  document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='sit-search-input'){e.preventDefault(); run();}});
})();
