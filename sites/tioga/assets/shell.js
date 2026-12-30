/* shell.js — behaviour for the one Hub bar (build/src/shell-top.html). Plain JS, no libraries.
   Working parts it keeps from the live site: Quick Exit, Speak, Access (same five settings),
   the 14-language picker (wired by the live /page-translate.js; this file only leaves a hook),
   the My List count (live /mylist-store.js, brh_mylist untouched), Back to top.
   New: one "Download my stuff" that saves EVERY brh key, restore, forget this device, tools panel, site tour. */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var ROOT=(document.documentElement.dataset.root||'.').replace(/\/$/,'');
/* HUB_ORIGIN: where root-relative links point when a page is opened off the Hub (previews). Live hosts: resourcehubs.org (Broome), tioga.resourcehubs.org, jefferson.resourcehubs.org (docs/SECURITY.md). */
var HUB_ORIGIN='https://'+(((location.hostname.match(/^(broome|tioga|jefferson)/)||['broome'])[0]))+'-resources-hub.pages.dev'; /* Dec 10: each county's own previews */
var LIVE_HOST=/(^|\.)((broome|tioga|jefferson)-resources-hub\.pages\.dev|resourcehubs\.org)$/.test(location.hostname);
var QUICK_EXIT_URL='https://weather.com/'; // live homepage destination today. OPEN CALL #5 (weather.com vs google.com vs weather.gov)
function note(msg){var n=$('#sh-note');if(!n){n=document.createElement('div');n.id='sh-note';n.className='sh-preview-note';n.setAttribute('role','status');document.body.appendChild(n)}n.textContent=msg;n.hidden=false;clearTimeout(note.t);note.t=setTimeout(function(){n.hidden=true},5200)}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
window.BRH_SHELL={note:note,root:ROOT};

/* Quick Exit: every page, every copy of the button (shell, floating, and the older #qx ones in reused pieces) */
function quickExit(e){if(e)e.preventDefault();try{window.speechSynthesis&&speechSynthesis.cancel()}catch(_){}try{document.body.style.display='none';document.title='Weather'}catch(_){}location.replace(QUICK_EXIT_URL)}
$$('#brh-quick-exit,[data-quick-exit],#qx,#qexit,.qxf').forEach(function(b){b.addEventListener('click',quickExit,true)});
/* Dec 28 Sarge (Tally My List item 3): Quick Exit links drawn later (My List windows) also leave with location.replace, so Back can't return */
document.addEventListener('click',function(e){var t=e.target&&e.target.closest&&e.target.closest('[data-quick-exit]');if(t&&!t.__qxBound)quickExit(e)},true);
/* reused pieces that carry their own Quick Exit: hide the extra copy, the shell's is always first on the page */
$$('#qx,#qexit,.qxf').forEach(function(b){if(!b.closest('#brh-shell'))b.style.display='none'});

/* Speak: voice search into the main search box, in the language the visitor picked */
var sp=$('#speakBtn'),q=$('#home-q')||$('#hq');
if(sp&&q){sp.addEventListener('click',function(){var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){note('Voice search works in Chrome, Edge and Safari. Please type your search instead.');q.focus();return}
  try{var r=new SR(),lang=(store('brh_page_lang')||localStorage.getItem('brh_page_lang')||'en');r.lang=lang==='en'?'en-US':lang;var old=sp.innerHTML;sp.innerHTML='🎤 Listening…';
    r.onresult=function(e){sp.innerHTML=old;q.value=e.results[0][0].transcript;if(window.BRHUrgent&&BRHUrgent.update)BRHUrgent.update(q);q.form.submit()};
    r.onerror=function(){sp.innerHTML=old;note('Voice search did not work here. Please type your search instead.');q.focus()};r.onend=function(){sp.innerHTML=old};r.start();
  }catch(err){note('Voice search did not work here. Please type your search instead.')}
  /* HOOK for Dan's voice-language idea (speak, and the screen switches language): needs the translator fix at Deeds' desk. */
});}

/* Crisis search routing (record brief §1 + known defect #1): a crisis search from ANY search box on ANY page goes to the
   homepage's one crisis block. Uses the live classifier (/urgent66.js) when present; same patterns as a fallback. */
function classify(v){if(window.BRHUrgent&&BRHUrgent.classify)return BRHUrgent.classify(v);var t=String(v||'').toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9']/g,' ').replace(/\s+/g,' ').trim();
  if(/\b(chest pain|can't breathe|cannot breathe|not breathing|unconscious|choking|severe bleeding|overdos(e|ed|ing)|active shooter|being attacked|immediate danger)\b/.test(t)||/^((call|text|dial) )?911$/.test(t))return 'emergency';
  if(/\b(suicid(e|al)|kill myself|end my life|self harm|hurt myself|want to die|don't want to be alive|do not want to be alive|dont want to live|crisis help|mental health crisis)\b/.test(t)||/^((call|text|dial|text home to) )?(988|741741)$/.test(t))return 'crisis';
  return ''}
window.BRH_SHELL.classify=classify;
document.addEventListener('submit',function(e){var f=e.target,i=f&&f.querySelector('input[type="search"],input[name="q"]');if(!i)return;var k=classify(i.value)||(/\b(don't|do not|dont) want to (be alive|live)\b/i.test(i.value)?'crisis':'');
  if(k==='emergency'||k==='crisis'){e.preventDefault();e.stopImmediatePropagation();location.href=ROOT+'/index.html#crisis-help'}},true);
if(location.hash==='#crisis-help'){var ch=$('#crisis-help');if(ch){ch.classList.add('sh-crisis-focus');setTimeout(function(){ch.focus();ch.scrollIntoView({block:'start'})},60)}}

/* Panels */
function panel(btn,id){var b=$(btn),p=$(id);if(!b||!p)return;b.addEventListener('click',function(){var open=p.hidden;$$('.sh-panel').forEach(function(x){x.hidden=true});$$('#accessBtn,#toolsBtn,#stuffBtn').forEach(function(x){x.setAttribute('aria-expanded','false')});p.hidden=!open;b.setAttribute('aria-expanded',String(open));if(open&&id==='#toolsPanel')loadTools();});}
panel('#accessBtn','#accessPanel');panel('#toolsBtn','#toolsPanel');panel('#stuffBtn','#stuffPanel');
document.addEventListener('keydown',function(e){if(e.key==='Escape'){$$('.sh-panel').forEach(function(x){x.hidden=true});$$('#accessBtn,#toolsBtn,#stuffBtn').forEach(function(x){x.setAttribute('aria-expanded','false')})}});

/* Access: same five settings as the live page; saved in 'brh-acc' (the key the topic pages already use) */
var MAP={bigText:'big',smallText:'small',hiContrast:'plain',nightView:'night',calmMotion:'calm'},acc=store('brh-acc')||{};
Object.keys(MAP).forEach(function(id){var c=document.getElementById(id),k=MAP[id];document.documentElement.classList.toggle('a-'+k,!!acc[k]);if(!c)return;c.checked=!!acc[k];
  c.addEventListener('change',function(){if(c.checked&&(k==='big'||k==='small')){var o=k==='big'?'small':'big';acc[o]=false;document.documentElement.classList.remove('a-'+o);var oc=document.getElementById(o==='big'?'bigText':'smallText');if(oc)oc.checked=false}
    acc[k]=c.checked;store('brh-acc',acc);document.documentElement.classList.toggle('a-'+k,c.checked)})});
var rb=$('#readBtn');if(rb)rb.addEventListener('click',function(){if(!('speechSynthesis' in window)){note('Reading aloud is not available in this browser.');return}
  if(speechSynthesis.speaking){speechSynthesis.cancel();rb.textContent='🔊 Read this page aloud';return}
  var m=$('#main')||document.body,u=new SpeechSynthesisUtterance((m.innerText||'').slice(0,6000));u.lang=document.documentElement.lang||'en-US';speechSynthesis.speak(u);rb.textContent='■ Stop reading'});

/* Language: the live /page-translate.js wires #bh-lang by itself. Translator repair belongs to Deeds' desk (fix batch). */
var ls=$('#bh-lang');if(ls)ls.addEventListener('change',function(){setTimeout(function(){if(!window.BRH_I18N)note('Translation runs through the Hub translator once this build is on the Hub. The preview stays in English.')},50);
  try{document.dispatchEvent(new CustomEvent('brh-language',{detail:{lang:ls.value}}))}catch(_){} });

/* My List count (never writes brh_mylist) */
function count(){var el=$('#sh-count');if(!el)return;try{var n=window.BRHMyList?BRHMyList.getSavedIds().length:(JSON.parse(localStorage.getItem('brh_mylist')||'[]')||[]).length;el.textContent=n?String(n):''}catch(_){el.textContent=''}}
count();window.addEventListener('brh-mylist-updated',count);window.addEventListener('storage',count);

/* Download my stuff: every key that starts with brh (brh_mylist, workspace, calendar, plans, pins, layout, jobs, groups...). Translation caches are left out. */
function brhKeys(){var out={};for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if((/^brh[_-]/.test(k)&&!/^brh_i18n_/.test(k))||/^(pyd-|fms-)/.test(k))out[k]=localStorage.getItem(k)}return out}
function msg(t){var m=$('#stuffMsg');if(m)m.textContent=t}
var dl=$('#dlStuff');if(dl)dl.addEventListener('click',function(){try{var keys=brhKeys(),n=Object.keys(keys).length;
  var blob=new Blob([JSON.stringify({format:'brh-my-stuff',version:1,saved:new Date().toISOString(),site:location.host,keys:keys},null,1)],{type:'application/json'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='my-hub-stuff-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
  msg(n?'Saved '+n+' parts of your Hub stuff to a file. Keep it somewhere safe.':'There is nothing saved on this device yet.')}catch(e){msg('Download did not work on this device.')}});
var rs=$('#restoreStuff');if(rs)rs.addEventListener('change',function(){var f=rs.files&&rs.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){try{var d=JSON.parse(rd.result),keys=d&&d.keys?d.keys:(d&&d.format==='brh-workspace-backup-v1'&&d.records?d.records:d),n=0,skipped=0; /* Dec 28 Sarge (Tally item 5): a My List copy restores here too */
    /* My List store law: brh_mylist and its tombstones are written ONLY through window.BRHMyList. */
    var STORE=['brh_mylist','brh_deleted_ids_v1','brh_help_finder_saved_v1','brh_help_finder_migrated'];
    if(keys.brh_mylist){if(window.BRHMyList){var tomb=[];try{tomb=JSON.parse(keys.brh_deleted_ids_v1||'[]')}catch(_){}
        var now=BRHMyList.getSavedIds(),add=BRHMyList.filterDeletedIds(typeof keys.brh_mylist==='string'?JSON.parse(keys.brh_mylist):keys.brh_mylist).filter(function(x){return tomb.indexOf(x)<0&&now.indexOf(x)<0});
        if(add.length)BRHMyList.setSavedIds(now.concat(add));n++}else skipped++}
    Object.keys(keys).forEach(function(k){if(!(/^brh[_-]/.test(k)||/^(pyd-|fms-)/.test(k))||STORE.indexOf(k)>=0)return;localStorage.setItem(k,typeof keys[k]==='string'?keys[k]:JSON.stringify(keys[k]));n++});
    msg('Restored '+n+' parts.'+(skipped?' Your saved places need the Hub itself to restore; open this on the Hub and try again.':' Open My List to see them.'));count()}catch(e){msg('That file could not be read. Nothing was changed.')}};rd.readAsText(f)});
var pr=$('#printStuff');if(pr)pr.addEventListener('click',function(){location.href='/tools/my-list.html'}); // live print/export (export47.js) until the new My List print lands
var fg=$('#forgetStuff'),armed=0;if(fg)fg.addEventListener('click',function(){if(!armed){armed=1;fg.textContent='Tap again to erase everything on this device';msg('This removes your list, notes and plans from this device. Download them first if you want to keep them.');if(!fg._c){var cb=document.createElement('button');cb.type='button';cb.textContent='Cancel';cb.className=fg.className;cb.style.marginLeft='8px';cb.addEventListener('click',function(){armed=0;fg.textContent='Forget this device';cb.remove();fg._c=null;msg('Nothing was erased.')});fg.after(cb);fg._c=cb}return} /* Dec 29 Sarge (Tally): no timer; waits for the second press, with a Cancel */
  try{if(window.BRHMyList)BRHMyList.setSavedIds([])}catch(_){} /* clears the list through the store; tombstones stay so nothing comes back */
  brhWipe(true);msg('Done. Your list, notes and plans are gone from this device.');count();armed=0;fg.textContent='Forget this device';if(fg._c){fg._c.remove();fg._c=null}});

/* Dec 28 Sarge (Tally My List audit item 1): Forget this device erases everything the Hub saved on this device -
   every localStorage and sessionStorage key (fms-*, pyd-*, hub_county and the saved-ID record included), offline page copies,
   and the Hub's IndexedDB stores - and tells other open Hub tabs to drop what they hold (they clear and reload). */
function brhWipe(tell){
  try{localStorage.clear()}catch(_){}
  try{sessionStorage.clear()}catch(_){}
  try{if(window.caches&&caches.keys)caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k)})})}catch(_){}
  try{if(window.indexedDB&&indexedDB.databases)indexedDB.databases().then(function(ds){ds.forEach(function(d){if(d&&d.name)indexedDB.deleteDatabase(d.name)})})}catch(_){}
  if(tell){try{var bc=new BroadcastChannel('brh-wipe');bc.postMessage('wipe');bc.close()}catch(_){}
    [1500,4000,7000].forEach(function(t){setTimeout(function(){try{localStorage.clear();sessionStorage.clear()}catch(_){}},t)})}
}
try{var brhBC=new BroadcastChannel('brh-wipe');brhBC.onmessage=function(e){if(e&&e.data==='wipe'){window.__brhWiped=true;brhWipe(false);setTimeout(function(){brhWipe(false);location.reload()},300)}}}catch(_){}
window.addEventListener('pagehide',function(){if(window.__brhWiped){try{localStorage.clear()}catch(_){}}});

/* Dec 28 Sarge (Tally My List item 2): an erase button inside My List (Back up window), same wipe as Forget this device */
document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('[data-erase-all]');if(!b)return;e.preventDefault();
  if(!b.__armed){b.__armed=1;b.__txt=b.textContent;b.textContent='Press again to erase everything';setTimeout(function(){b.__armed=0;b.textContent=b.__txt},6000);return}
  brhWipe(true);b.textContent='Erased. Your list, plans and notes are gone from this device.';setTimeout(function(){location.replace(ROOT+'/')},1200)},true);
/* Dec 28 Sarge (Tally My List item 2): My stuff (and with it Forget this device) stays reachable on phones on every page;
   the Dec 16 phone header tucks hid it on home, folders, topics, search, place pages and planners. The tour button stays tucked. */
(function(){var sb=document.getElementById('stuffBtn');if(sb&&!/\/my-list\//.test(location.pathname)){try{sb.style.setProperty('display','inline-flex','important')}catch(_){}}})();
/* Tools panel: one list for the whole site, data/tools.json */
var toolsP=null;function loadTools(){if(toolsP)return;toolsP=fetch(ROOT+'/data/tools.json').then(function(r){return r.json()}).then(function(d){
  $('#toolsCols').innerHTML=d.groups.map(function(g){return '<div><h4>'+esc(g.name)+'</h4><ul>'+g.tools.map(function(t){return '<li><a href="'+esc(href(t.u))+'">'+esc(t.n)+'</a></li>'}).join('')+'</ul></div>'}).join('')}).catch(function(){$('#toolsCols').innerHTML='<a href="/tools/community-tools.html">Open the tools page</a>'})}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function href(u){if(/^\//.test(u)&&!LIVE_HOST&&!/^(localhost|127\.)/.test(location.hostname))return HUB_ORIGIN+u;return /^(https?:|\/)/.test(u)?u:ROOT+'/'+u}
window.BRH_SHELL.href=href;window.BRH_SHELL.esc=esc;

/* Back to top + floating Quick Exit after scrolling */
var tp=$('#sh-top');if(tp)tp.addEventListener('click',function(){window.scrollTo(0,0);var c=$('#crisis-help');c&&c.focus()});
window.addEventListener('scroll',function(){document.body.classList.toggle('sh-scrolled',window.scrollY>500)},{passive:true});

/* Off the Hub's own address (a preview), links to live Hub pages open the live Hub instead of 404ing */
if(!LIVE_HOST&&!/^(localhost|127\.)/.test(location.hostname)){var LB=HUB_ORIGIN;$$('a[href^="/"]:not([href^="//"])').forEach(function(a){a.href=LB+a.getAttribute('href');a.target='_blank';a.rel='noopener'});$$('form[action^="/"]').forEach(function(f){f.action=LB+f.getAttribute('action');f.target='_blank'})}
/* Preview only (not on the Hub's own address): live scripts are missing, say so once instead of failing silently */
if(!LIVE_HOST&&!window.BRHMyList){document.documentElement.classList.add('sh-preview')}

/* Site tour: same pattern and seen-key as the Ask the Hub tour (brh_tour_seen_v1). Steps skip parts a page does not have. */
var TOUR={en:[
 ['#crisis-help',"If you or someone else is in danger, the crisis help link at the top of every page takes you to help right away."],
 ['#brh-quick-exit',"Quick Exit leaves the Hub at once, if you need to hide what you are looking at."],
 ['#hq',"Type what you need in your own words. A few words is enough."],
 ['#speakBtn',"Rather talk? Tap Speak and say it."],
 ['#bh-lang',"Pick your language here."],
 ['#door-situations',"Find My Situation: urgent help, everyday situations and your own plan, all in one place. Tap it to start."],
 ['#groups',"Every category, grouped by what you need. Each one opens to topics, listings and open hours."],
 ['#toolsBtn',"All tools and mini-apps live in one drawer: bus planner, calendar, help writing a letter and more."],
 ['#sh-mylist',"My List is your own workspace. Save places, add steps and plan your day. It stays on this device."],
 ['#stuffBtn',"Download your stuff to a file any time, and bring it back on another phone."],
 ['#accessBtn',"Access settings: bigger text, plainer colors, night view, calm motion, and reading aloud."],
 [null,"That's the Hub. Replay this tour any time from Show me around at the top of the page."]],
 es:[
 ['#crisis-help',"Si alguien está en peligro, el enlace de ayuda en crisis arriba de cada página lo lleva a ayuda enseguida."],
 ['#brh-quick-exit',"Salida rápida cierra el Hub enseguida."],
 ['#hq',"Escriba lo que necesita con sus palabras."],
 ['#speakBtn',"¿Prefiere hablar? Toque Speak y dígalo."],
 ['#bh-lang',"Elija su idioma aquí."],
 ['#door-situations',"Encontrar mi situación: ayuda urgente, situaciones de todos los días y su propio plan, todo en un solo lugar. Tóquelo para empezar."],
 ['#groups',"Todas las categorías, agrupadas por lo que necesita."],
 ['#toolsBtn',"Todas las herramientas están en un solo cajón."],
 ['#sh-mylist',"Mi Lista es su espacio de trabajo. Se queda en este teléfono."],
 ['#stuffBtn',"Descargue sus cosas a un archivo cuando quiera."],
 ['#accessBtn',"Accesibilidad: letra más grande, colores simples, vista nocturna y lectura en voz alta."],
 [null,"Eso es el Hub. Repita el recorrido con Show me around arriba de la página."]]};
var G={i:0,voice:true,steps:[]},lang=function(){var l='en';try{l=localStorage.getItem('brh_page_lang')||'en'}catch(_){}return l.indexOf('es')===0?'es':'en'};
function buildGuide(){if($('#sh-guide'))return;var g=document.createElement('div');g.id='sh-guide';g.className='brhg-glass';g.setAttribute('role','dialog');g.setAttribute('aria-labelledby','sh-gt');g.hidden=true;
  g.innerHTML='<div class="g-top"><b id="sh-gt">Hub tour</b><button type="button" class="brhg-pill" id="sh-gv" aria-pressed="true">Voice on</button></div><p id="sh-gs" aria-live="polite"></p><div class="g-nav"><button type="button" class="brhg-pill" id="sh-gb">Back</button><button type="button" class="brhg-pill brhg-pill--gold" id="sh-gn">Next</button><button type="button" class="brhg-pill" id="sh-gx">Skip tour</button></div>';
  document.body.appendChild(g);var st=document.createElement('style');st.textContent='#sh-guide{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:90;width:min(520px,94vw);padding:14px 16px;border-radius:22px;color:var(--brhg-cream,#fff3dc)}#sh-guide .g-top,#sh-guide .g-nav{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}#sh-guide p{margin:10px 0}.sh-spot{box-shadow:0 0 0 4px #f1d6a2,0 0 40px rgba(241,214,162,.55)!important;position:relative;z-index:40;border-radius:18px}.sh-welcome{max-width:1280px;margin:8px auto;padding:10px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;border-radius:9999px}';document.head.appendChild(st);
  (g.querySelector('#sh-gn')||{}).onclick=function(){if(G.i<G.steps.length-1){G.i++;step()}else endTour()};(g.querySelector('#sh-gb')||{}).onclick=function(){if(G.i>0){G.i--;step()}};(g.querySelector('#sh-gx')||{}).onclick=endTour;
  (g.querySelector('#sh-gv')||{}).onclick=function(){G.voice=!G.voice;this.setAttribute('aria-pressed',G.voice);this.textContent=G.voice?'Voice on':'Voice off';if(!G.voice)try{speechSynthesis.cancel()}catch(_){}}}
function unspot(){$$('.sh-spot').forEach(function(e){e.classList.remove('sh-spot')})}
function say(t){var gs=$('#sh-gs');if(gs)gs.textContent=t;if(!G.voice||!('speechSynthesis' in window))return;try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.lang=lang()==='es'?'es-US':'en-US';u.rate=.95;speechSynthesis.speak(u)}catch(_){}}
function step(){var s=G.steps[G.i],el=s[0]&&$(s[0]);unspot();if(el){el.classList.add('sh-spot');el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'})}say(s[1]);var gb=$('#sh-gb'),gn=$('#sh-gn');if(gb)gb.disabled=G.i===0;if(gn)gn.textContent=G.i===G.steps.length-1?'Done':'Next'}
function seen(){try{localStorage.setItem('brh_tour_seen_v1','1')}catch(_){}var w=$('#sh-welcome');w&&w.remove()}
function startTour(){buildGuide();seen();G.steps=TOUR[lang()].filter(function(s){return !s[0]||$(s[0])});G.i=0;var gd=$('#sh-guide');if(!gd)return;gd.hidden=false;step();var gf=$('#sh-gn');if(gf)gf.focus()}
function endTour(){var g=$('#sh-guide');if(g)g.hidden=true;unspot();try{speechSynthesis.cancel()}catch(_){}}
window.BRH_SHELL.tour=startTour;
document.addEventListener('keydown',function(e){var g=$('#sh-guide');if(e.key==='Escape'&&g&&!g.hidden)endTour()});
var foot=$('#sh-foot nav');if(foot){var tb=document.createElement('a');tb.href='#';tb.textContent='Tour';tb.addEventListener('click',function(e){e.preventDefault();startTour()});foot.appendChild(tb)}
/* Dan Dec 13 3:34: Home pill lives in Speak/Access toolbar row (not top-left, not homepage). */
var btns=$('.sh-btns'),speakB=$('#speakBtn');
if(btns&&speakB&&!/^\/(index\.html)?$/.test(location.pathname)&&!$('#sh-home-btn')){var homeB=document.createElement('a');homeB.className='brhg-pill';homeB.id='sh-home-btn';homeB.href='/';homeB.innerHTML='&#8962; Home';btns.insertBefore(homeB,speakB);$$('.crumb a').forEach(function(a){if(a.textContent.trim()==='Home'){var n=a.nextSibling;a.remove();if(n&&n.nodeType===3)n.textContent=n.textContent.replace(/^\s*›\s*/,'')}})}
/* Dan Dec 13: Show me around lives in toolbar between My stuff and Quick Exit; no welcome banner. */
var stuffB=$('#stuffBtn'),qxB=$('#brh-quick-exit');
if(stuffB&&qxB&&!$('#sh-tour-btn')){var tourB=document.createElement('button');tourB.type='button';tourB.className='brhg-pill';tourB.id='sh-tour-btn';tourB.textContent='Show me around';tourB.onclick=startTour;qxB.parentNode.insertBefore(tourB,qxB)}
if(q)q.addEventListener('input',function(){if(/^(new here|how does this work|how do i use this|nuevo aqu[ií]|c[oó]mo funciona)/i.test(q.value.trim()))note('Want a quick tour? Tap Show me around at the top of the page.')});
})();
/* Dec 28 Sarge (Tally U24): one skip link per page, pointing at the main content */
(function(){function go(){try{var L=[].slice.call(document.querySelectorAll('a[href^="#"]')).filter(function(a){return /skip to (main )?content/i.test(a.textContent)});
if(L.length>1)L.slice(1).forEach(function(a){a.parentNode&&a.parentNode.removeChild(a)});
if(!L.length){var m=document.querySelector('main')||document.querySelector('[role=main]');if(!m)return;if(!m.id)m.id='main';var a=document.createElement('a');a.href='#'+m.id;a.textContent='Skip to main content';a.className='brh-skip';a.style.cssText='position:absolute;left:-9999px;top:0;z-index:100000;background:#fff;color:#000;padding:8px 12px;border:2px solid #000';a.addEventListener('focus',function(){a.style.left='8px'});a.addEventListener('blur',function(){a.style.left='-9999px'});document.body.insertBefore(a,document.body.firstChild)}}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()})();
/* Dec 28 Sarge (Tally U21): room under the floating buttons, and the floating Quick Exit comes early in keyboard order */
(function(){function go(){try{var st=document.createElement('style');st.textContent='body{padding-bottom:96px!important}@media (max-width:760px){body{padding-bottom:140px!important}}';document.head.appendChild(st);
[].slice.call(document.querySelectorAll('.sh-qx-float,[data-quick-exit].qx-float')).forEach(function(b){if(b.parentNode!==document.body||document.body.firstElementChild!==b){var sk=document.querySelector('a.brh-skip,a[href="#main"]');if(sk&&sk.parentNode===document.body)document.body.insertBefore(b,sk.nextSibling);else document.body.insertBefore(b,document.body.firstChild)}})}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()})();
/* Dec 28 Sarge (Tally U32): when a header panel closes (Escape, or the same button), focus goes back to the button that opened it */
(function(){var last=null;document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#accessBtn,#toolsBtn,#stuffBtn');if(b)last=b},true);
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||!last)return;var b=last;setTimeout(function(){var open=[].some.call(document.querySelectorAll('.sh-panel'),function(p){return !p.hidden});if(!open&&document.activeElement&&(document.activeElement===document.body||document.activeElement.closest('.sh-panel')||!document.activeElement.offsetParent))b.focus()},0)})})();
/* Dec 28 Sarge (Tally U33): hint text readable on whatever the box is, and every box has a name */
(function(){function lum(c){var m=/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c||'');if(!m)return null;if(m[4]!==undefined&&+m[4]<0.35)return null;return (0.2126*m[1]+0.7152*m[2]+0.0722*m[3])/255}
function bg(el){for(var n=el;n&&n.nodeType===1;n=n.parentElement){var l=lum(getComputedStyle(n).backgroundColor);if(l!==null)return l}return 0.1}
function go(){try{if(!document.getElementById('u33-css')){var s=document.createElement('style');s.id='u33-css';s.textContent='.u33-d::placeholder{color:#4a5568!important;opacity:1!important}.u33-l::placeholder{color:#e2e8f0!important;opacity:1!important}';document.head.appendChild(s)}
[].forEach.call(document.querySelectorAll('input[placeholder],textarea[placeholder]'),function(i){i.classList.remove('u33-d','u33-l');i.classList.add(bg(i)>0.5?'u33-d':'u33-l');
var named=i.getAttribute('aria-label')||i.getAttribute('aria-labelledby')||i.closest('label')||(i.id&&document.querySelector('label[for="'+i.id+'"]'))||i.title;if(!named)i.setAttribute('aria-label',i.getAttribute('placeholder'))})}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();setTimeout(go,1500)})();
