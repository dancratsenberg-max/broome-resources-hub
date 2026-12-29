/* community-calendar.js (Dec 16 Sarge: Food chip now Food & basics: meals, pantries, clothing closets, showers, hygiene; ?f=food opens it): Community Calendar (Dan approved Dec 9, build brief to Vinny and Otis).
   A floating month calendar over the current page (full screen on phones) or inline on /calendar/.
   Public view = this county's dated events + weekly food & meal times from its own listings (data/community-calendar.json).
   Private view = this device's My List calendar (brh_calendar_v1 + step due dates). Private entries never enter the public view
   and are never sent anywhere. Save = existing My List mechanism (brh_calendar_v1 for events, BRHMyList for places).
   No dates or times are invented: missing times are labelled; weekly rows say "from the listing, call to check". */
var brhTel=window.brhTel=window.brhTel||function(s){/*r88: dial the first real number in the text*/s=String(s==null?'':s);var m=/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(s);return m?'+1'+m[1]+m[2]+m[3]:s.replace(/[^\d+]/g,'')};
(function(){'use strict';
var TZ='America/New_York',DATA='/data/community-calendar.json',CALK='brh_calendar_v1';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var MN=['January','February','March','April','May','June','July','August','September','October','November','December'],DN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var S={y:0,m:0,sel:'',mode:'public',f:'all',D:null,err:false,opener:null,inline:false},box=null;
function pad(n){return (n<10?'0':'')+n}
function ds(y,m,d){return y+'-'+pad(m+1)+'-'+pad(d)}
function parse(s){var a=String(s).split('-');return {y:+a[0],m:+a[1]-1,d:+a[2]}}
function today(){try{return new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}catch(_){var n=new Date();return ds(n.getFullYear(),n.getMonth(),n.getDate())}}
function dow(s){var p=parse(s);return new Date(p.y,p.m,p.d).getDay()}
function nice(s){var p=parse(s);return DN[dow(s)]+', '+MN[p.m]+' '+p.d+', '+p.y}
function short(s){var p=parse(s);return MN[p.m].slice(0,3)+' '+p.d}
function clock(t){if(!t||!/^\d{1,2}:\d{2}$/.test(t))return '';var a=t.split(':'),h=+a[0],ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+a[1]+' '+ap}
function when(e){var a=clock(e.start),b=clock(e.end);return a?(b?a+' to '+b:a):''}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(_){return false}}
function read(k){try{var a=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(a)?a:[]}catch(_){return []}}
/* ---- data ---- */
function cats(){var D=S.D,o={};(D.events||[]).forEach(function(e){o[e.cat||'Community']=1});return Object.keys(o).sort()}
function listFor(d){
  var D=S.D,out=[];if(!D)return out;
  (D.events||[]).forEach(function(e){var end=e.end_date||e.date;if(d>=e.date&&d<=end&&pass(e))out.push(Object.assign({kind:'event',ongoing:end>e.date,through:e.end_date||''},e))});
  if(d>=today())(D.weekly||[]).forEach(function(w){var wd=dow(d);(w.days||[]).forEach(function(x){if(x.d===wd&&pass(w))out.push({kind:'weekly',id:w.id,title:w.name,cat:w.cat,start:x.start,end:x.end,loc:[w.addr||'',w.town||''].filter(Boolean).join(', '),phone:w.phone||'',page:w.page||'',url:w.source||'',free:w.free})})});
  out.sort(function(a,b){return (a.start?0:1)-(b.start?0:1)||String(a.start).localeCompare(b.start)||a.title.localeCompare(b.title)});
  return out}
function pass(e){var f=S.f;if(f==='all')return e.kind!=='x'&&(e.cat!=='Support meetings');if(f==='food')return e.cat==='Food & meals'||e.cat==='Food'||e.cat==='Clothing & basics';if(f==='support')return e.cat==='Support meetings';return e.cat===f}
function mine(d){var o=[];read(CALK).forEach(function(c){if(c&&String(c.date)===d)o.push({kind:'mine',title:c.title||'Planned',start:c.time||'',end:c.end||'',loc:c.place||'',id:c.id})});
  read('brh_workspace_tasks_v1').forEach(function(t){if(t&&t.due===d&&!t.done)o.push({kind:'step',title:t.text||'Step',start:'',end:'',loc:''})});return o}
function count(d){return S.mode==='mine'?mine(d).length:listFor(d).length}
function savedEv(e,d){return read(CALK).some(function(c){return c&&c.eventId===e.id&&c.date===d})}
function savedPlace(id){try{return !!(window.BRHMyList&&BRHMyList.isSaved&&BRHMyList.isSaved(id))}catch(e){return false}}
/* ---- render ---- */
function head(){return '<h2 id="cc-title">Community Calendar</h2>'}
function render(){
  if(!box)return;var D=S.D,t=today();
  var first=new Date(S.y,S.m,1).getDay(),nd=new Date(S.y,S.m+1,0).getDate(),cells='',i;
  for(i=0;i<first;i++)cells+='<span class="cc-pad" aria-hidden="true"></span>';
  for(i=1;i<=nd;i++){var d=ds(S.y,S.m,i),n=S.err?0:count(d),cls='cc-day'+(d===t?' is-today':'')+(d===S.sel?' is-sel':'')+(n?' has':''),
    lab=nice(d)+(d===t?', today':'')+(n?', '+n+(n===1?' item':' items'):', nothing listed');
    cells+='<button type="button" class="'+cls+'" data-d="'+d+'" aria-label="'+esc(lab)+'" aria-pressed="'+(d===S.sel)+'" tabindex="'+(d===S.sel?0:-1)+'"><b>'+i+'</b>'+(n?'<i aria-hidden="true">'+(n>3?'●●●':'●'.repeat(n))+'</i>':'')+'</button>'}
  var chips='';
  if(S.mode==='public'&&D){chips='<div class="cc-chips" role="group" aria-label="Filter the calendar">'+[['all','Everything'],['food','Food & basics']].concat(cats().filter(function(c){return c!=='Food'}).map(function(c){return [c,c]})).concat(D.weekly&&D.weekly.some(function(w){return w.cat==='Support meetings'})?[['support','Support meetings']]:[]).map(function(c){return '<button type="button" class="cc-chip" data-f="'+esc(c[0])+'" aria-pressed="'+(S.f===c[0])+'">'+esc(c[1])+'</button>'}).join('')+'</div>'}
  var note=S.mode==='mine'?'<p class="cc-note">This is your own calendar from My List. It lives on this device only and is never shown to anyone else.</p>':(D?'<p class="cc-note">'+esc(D.note||'')+'</p>':'');
  box.innerHTML=(S.inline?'<div class="cc-head">'+head()+modeSw()+'</div>':'<div class="cc-head">'+head()+modeSw()+'<button type="button" class="cc-qe" data-qe>✕ Quick Exit</button><button type="button" class="cc-x" data-close aria-label="Close calendar">✕ Close</button></div>')+
   '<div class="cc-body"><section class="cc-cal" aria-label="Month">'+
   '<div class="cc-nav"><button type="button" data-nav="-1" aria-label="Previous month">‹</button><div class="cc-month" id="cc-month" aria-live="polite">'+MN[S.m]+' '+S.y+'</div><button type="button" data-nav="1" aria-label="Next month">›</button><button type="button" class="cc-today" data-today>Today</button></div>'+
   chips+'<div class="cc-dow" aria-hidden="true">'+DN.map(function(n){return '<span>'+n.slice(0,3)+'</span>'}).join('')+'</div><div class="cc-grid" role="group" aria-label="Days of '+MN[S.m]+' '+S.y+'">'+cells+'</div>'+note+'</section>'+
   '<section class="cc-agenda" id="cc-agenda" tabindex="-1" aria-live="polite" aria-label="Agenda">'+agenda()+'</section></div>';
}
function modeSw(){return '<div class="cc-mode" role="group" aria-label="Which calendar"><button type="button" data-mode="public" aria-pressed="'+(S.mode==='public')+'">Community</button><button type="button" data-mode="mine" aria-pressed="'+(S.mode==='mine')+'">My List</button></div>'}
function agenda(){
  var d=S.sel,h='<h3>'+(d?esc(nice(d)):'Pick a date')+'</h3>';
  if(S.err&&S.mode==='public')return h+'<p class="cc-empty">The calendar could not load right now. <a href="'+esc(S.D&&S.D.listUrl||'/events-calendar.html')+'">Open Upcoming events</a> instead.</p>';
  if(!d)return h;
  var L=S.mode==='mine'?mine(d):listFor(d);
  if(!L.length)return h+'<p class="cc-empty">'+(S.mode==='mine'?'Nothing on your own calendar for this date. Add events here with <b>Save to My List</b> in the Community view.':'Nothing is listed for this date. We only show events and weekly times that come from a verified source.')+'</p>'+(S.mode==='public'?help():'');
  return h+'<ul class="cc-list">'+L.map(function(e,i){return item(e,d,i)}).join('')+'</ul>'+(S.mode==='public'?help():'')}
function help(){var D=S.D||{};return D.inbox?'<p class="cc-help">Know of an event we are missing? <a href="mailto:'+esc(D.inbox)+'?subject='+encodeURIComponent('Calendar: event')+'">Email it to us</a> and a person will look at it.</p>':''}
function item(e,d,i){
  var t=when(e),cancelled=e.status==='cancelled',tag=e.kind==='weekly'?'Weekly':(e.cat||''),
    time=t||(e.kind==='event'?(e.ongoing?'Ongoing':'Time not listed'):(e.kind==='weekly'?'Hours not listed':''));
  var meta='<div class="cc-meta"><span class="cc-time">'+esc(time)+'</span>'+(e.loc?' · <span>'+esc(e.loc)+'</span>':'')+(e.kind==='weekly'&&e.phone?' · <a href="tel:'+esc(brhTel(e.phone))+'">'+esc(e.phone)+'</a>':'')+'</div>';
  var sub='';
  if(e.kind==='weekly')sub='<p class="cc-small">Weekly time from the listing. Call to check before you go; places change.</p>';
  if(e.ongoing&&e.through)sub='<p class="cc-small">Runs through '+esc(short(e.through))+'.</p>';
  if(cancelled)sub+='<p class="cc-cancel">Cancelled'+(e.note?': '+esc(e.note):'')+'</p>';else if(e.note)sub+='<p class="cc-small">'+esc(e.note)+'</p>';
  var acts='';
  if(e.kind==='event'){
    acts+=(e.url?'<a class="cc-btn" href="'+esc(e.url)+'" target="_blank" rel="noopener">Source</a>':'')+'<a class="cc-btn" href="'+esc(S.D.listUrl||'/events-calendar.html')+'">More on the Hub</a>';
    if(!cancelled)acts+=saveBtn(savedEv(e,d),'ev',e.id,d)+'<button type="button" class="cc-btn" data-ics="'+esc(e.id)+'" data-date="'+d+'" data-st="'+esc(e.start||'')+'">Add to phone calendar</button><button type="button" class="cc-btn" data-link="'+esc(e.id)+'" data-date="'+d+'" data-st="'+esc(e.start||'')+'">Copy link</button>'}
  else if(e.kind==='weekly'){acts+=(e.page?'<a class="cc-btn" href="/'+esc(e.page)+'">See the listing</a>':'')+(e.url?'<a class="cc-btn" href="'+esc(e.url)+'" target="_blank" rel="noopener">Source</a>':'')+saveBtn(savedPlace(e.id),'pl',e.id,d)}
  else if(e.kind==='mine')acts+='<a class="cc-btn" href="'+esc((S.D&&S.D.mylist)||'/my-list/index.html')+'">Open My List</a>';
  return '<li class="cc-item'+(cancelled?' is-cancelled':'')+'"'+(e.kind==='event'?' data-ev="'+esc(e.id)+'" data-st="'+esc(e.start||'')+'" tabindex="-1"':'')+'><div class="cc-row"><b class="cc-title">'+esc(e.title)+'</b>'+(tag?'<span class="cc-tag">'+esc(tag)+'</span>':'')+'</div>'+meta+sub+(acts?'<div class="cc-acts">'+acts+'</div>':'')+'</li>'}
function saveBtn(on,kind,id,d){return '<button type="button" class="cc-btn cc-save" data-save="'+kind+'" data-id="'+esc(id)+'" data-date="'+d+'" aria-pressed="'+on+'">'+(on?'★ Saved to My List':'☆ Save to My List')+'</button>'}
/* ---- actions ---- */
function doSave(b){
  var kind=b.dataset.save,id=b.dataset.id,d=b.dataset.date,on=b.getAttribute('aria-pressed')==='true';
  if(kind==='ev'){var e=(S.D.events||[]).filter(function(x){return x.id===id})[0];if(!e)return;var a=read(CALK);
    if(on)a=a.filter(function(c){return !(c&&c.eventId===id&&c.date===d)});
    else if(!a.some(function(c){return c&&c.eventId===id&&c.date===d}))a.push({id:'cal-'+id+'-'+d,eventId:id,date:d,title:e.title,time:e.start||'',end:e.end||'',place:e.loc||'',source:e.url||'',planId:'community-calendar'});
    save(CALK,a)}
  else if(window.BRHMyList){if(on)BRHMyList.remove&&BRHMyList.remove(id);else BRHMyList.add(id)}
  /* Dec 28 Sarge (Tally item 14): weekly times ask which date to put on the My List calendar */
  if(kind!=='ev'&&!on){var w=((S.D&&S.D.weekly)||[]).filter(function(x){return x.id===id})[0];
    if(w){var pick=prompt('Also put '+(w.name||'this')+' on your My List calendar? Type the date you plan to go (like '+d+'). Leave it empty to just save the place.',d);
      if(pick&&/^\d{4}-\d{2}-\d{2}$/.test(pick.trim())){pick=pick.trim();var wd=dow(pick),slot=(w.days||[]).filter(function(x){return x.d===wd})[0],c=read(CALK);
        if(!slot&&!confirm('The listing does not show '+(w.name||'this place')+' open that day. Add it anyway?'))slot=null;else{
        if(!c.some(function(x){return x&&x.weeklyId===id&&x.date===pick}))c.push({id:'cal-w-'+id+'-'+pick,weeklyId:id,date:pick,title:w.name||'Weekly time',time:slot?slot.start||'':'',end:slot?slot.end||'':'',place:w.addr||'',source:w.url||'',description:'Weekly time from the listing. Call to check before you go.',planId:'community-calendar'});save(CALK,c)}}
      else if(pick)alert('Please type the date like '+d+'. The place was saved; the calendar was not changed.')}}
  if(kind!=='ev'&&on){var c2=read(CALK).filter(function(x){return !(x&&x.weeklyId===id&&x.date===d)});save(CALK,c2)}
  else if(window.BRH_SHELL)BRH_SHELL.note('Saving works on the Hub itself.');
  keep(function(){render()})}
function keep(fn){var a=document.activeElement,sel=a&&a.dataset&&a.dataset.save?'[data-save][data-id="'+a.dataset.id+'"][data-date="'+a.dataset.date+'"]':a&&a.dataset&&a.dataset.d?'[data-d="'+a.dataset.d+'"]':'';fn();var n=sel&&$(sel,box);if(n)n.focus()}
function go(d){var p=parse(d);S.y=p.y;S.m=p.m;S.sel=d}
function move(days){var p=parse(S.sel||today()),n=new Date(p.y,p.m,p.d+days);go(ds(n.getFullYear(),n.getMonth(),n.getDate()));render();var b=$('[data-d="'+S.sel+'"]',box);b&&b.focus()}
function nav(k){var n=new Date(S.y,S.m+k,1);S.y=n.getFullYear();S.m=n.getMonth();var p=parse(S.sel||today());S.sel=ds(S.y,S.m,Math.min(p.d,new Date(S.y,S.m+1,0).getDate()));render()}
function onClick(e){
  var b=e.target.closest('button');if(!b||!box.contains(b))return;
  if(b.dataset.d){S.sel=b.dataset.d;render();var n=$('[data-d="'+S.sel+'"]',box);n&&n.focus();if(window.innerWidth<820){var ag=$('#cc-agenda',box);ag&&ag.scrollIntoView({block:'nearest'})}}
  else if(b.dataset.nav){nav(+b.dataset.nav);var n2=$('[data-d="'+S.sel+'"]',box);n2&&n2.focus()}
  else if('today' in b.dataset){go(today());render();var n3=$('[data-d="'+S.sel+'"]',box);n3&&n3.focus()}
  else if(b.dataset.f){S.f=b.dataset.f;keep(render)}
  else if(b.dataset.mode){S.mode=b.dataset.mode;keep(render)}
  else if(b.dataset.ics)ics(b.dataset.ics,b.dataset.date,b.dataset.st);else if(b.dataset.link)copyLink(b);
  else if(b.dataset.save)doSave(b);
  else if('close' in b.dataset)close();
  else if('qe' in b.dataset){var q=document.getElementById('brh-quick-exit');q?q.click():location.replace('https://www.weather.gov/')}}
function icsEsc(t){return String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n')}
function hm(t){var m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?('0'+m[1]).slice(-2)+m[2]:''}
var VTZ=['BEGIN:VTIMEZONE','TZID:America/New_York','BEGIN:DAYLIGHT','TZOFFSETFROM:-0500','TZOFFSETTO:-0400','TZNAME:EDT','DTSTART:20070311T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU','END:DAYLIGHT','BEGIN:STANDARD','TZOFFSETFROM:-0400','TZOFFSETTO:-0500','TZNAME:EST','DTSTART:20071104T020000','RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU','END:STANDARD','END:VTIMEZONE'];
function ics(id,d,st){/*r83: right show when two share an id; New York time zone; no invented end time*/
  var e=null,f=null;(S.D.events||[]).forEach(function(x){if(x.id!==id)return;if(!f)f=x;if(!e&&d>=x.date&&d<=(x.end_date||x.date)&&(!st||(x.start||'')===st))e=x});e=e||f;if(!e)return;
  var ymd=d.replace(/-/g,''),a=hm(e.start),b=hm(e.end),noEnd=false,L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Resource Hub//Community Calendar//EN'];
  if(a)L=L.concat(VTZ);
  L.push('BEGIN:VEVENT','UID:'+id+'-'+ymd+(a?'-'+a:'')+'@resourcehubs.org','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''));
  if(a){L.push('DTSTART;TZID=America/New_York:'+ymd+'T'+a+'00');if(b&&b>a)L.push('DTEND;TZID=America/New_York:'+ymd+'T'+b+'00');else noEnd=true}
  else{var n=new Date(d+'T12:00:00');n.setDate(n.getDate()+1);var nx=n.getFullYear()+('0'+(n.getMonth()+1)).slice(-2)+('0'+n.getDate()).slice(-2);
    L.push('DTSTART;VALUE=DATE:'+ymd,'DTEND;VALUE=DATE:'+nx)}
  L.push('SUMMARY:'+icsEsc(e.title));if(e.loc)L.push('LOCATION:'+icsEsc(e.loc));
  L.push('DESCRIPTION:'+icsEsc((noEnd?'End time not listed - check with the organizer. ':'')+'Check with the organizer before you go; dates and times change.'+(e.url?' '+e.url:'')));
  if(e.url)L.push('URL:'+e.url);L.push('END:VEVENT','END:VCALENDAR');
  var blob=new Blob([L.join('\r\n')+'\r\n'],{type:'text/calendar'}),k=document.createElement('a');
  k.href=URL.createObjectURL(blob);k.download='event-'+ymd+'.ics';document.body.appendChild(k);k.click();setTimeout(function(){URL.revokeObjectURL(k.href);k.remove()},500)}
function evLink(id,d,st){return location.origin+'/calendar/?d='+d+'&ev='+encodeURIComponent(id)+(st?'&t='+encodeURIComponent(st):'')}
function copyLink(b){var u=evLink(b.dataset.link,b.dataset.date,b.dataset.st);
  function show(lead){var li=b.closest('li');if(!li)return;var old=li.querySelector('.cc-linkbox');if(old)old.remove();
    li.insertAdjacentHTML('beforeend','<p class="cc-small cc-linkbox" role="status">'+lead+'<input type="text" readonly value="'+esc(u)+'" aria-label="Link to this event" style="display:block;width:100%;margin-top:4px;font-size:15px"></p>');
    var i=li.querySelector('.cc-linkbox input');if(i&&i.select)try{i.select()}catch(_){}}
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(function(){show('Link copied. It opens this event on this date: ')},function(){show('Copy this link: ')});return}}catch(_){}
  show('Copy this link: ')}
function qp(){var o={};try{var u=new URLSearchParams(location.search),d=u.get('d'),ev=u.get('ev'),t=u.get('t');
  if(d&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(new Date(d+'T12:00:00').getTime()))o.d=d;if(o.d&&ev&&/^[\w.-]{1,100}$/.test(ev))o.ev=ev;if(o.ev&&t&&/^\d{1,2}:\d{2}$/.test(t))o.t=t;var f=u.get('f');if(f&&/^(all|food|support)$/.test(f))o.f=f}catch(_){}return o}
var QP=qp();
function focusLinked(){if(!QP.ev||!box)return;var want=QP.ev,wt=QP.t;QP.ev='';
  var n=$$('li[data-ev]',box).filter(function(x){return x.getAttribute('data-ev')===want&&(!wt||x.getAttribute('data-st')===wt)})[0];
  if(!document.getElementById('cc-r83')){var sy=document.createElement('style');sy.id='cc-r83';sy.textContent='.cc-item.cc-linked{outline:3px solid #f1ae19;outline-offset:3px;border-radius:10px}';document.head.appendChild(sy)}
  if(!n){var ag=$('#cc-agenda',box);if(ag)ag.insertAdjacentHTML('afterbegin','<p class="cc-small" role="status">The event in your link is not listed on this date any more. It may have moved or ended. Check other dates, or the organizer.</p>');return}
  n.classList.add('cc-linked');if(n.scrollIntoView)n.scrollIntoView({block:'center'});if(n.focus)n.focus()}
function onKey(e){
  if(e.key==='Escape'&&!S.inline){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='Tab'&&!S.inline){var f=$$('button:not([disabled]),a[href],[tabindex="0"]',box).filter(function(x){return x.offsetParent!==null});if(!f.length)return;var a=f[0],z=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}else if(!box.contains(document.activeElement)){e.preventDefault();a.focus()}return}
  var t=e.target;if(!t.dataset||!t.dataset.d)return;
  var k={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
  if(k){e.preventDefault();move(k)}else if(e.key==='PageDown'){e.preventDefault();nav(1);$('[data-d="'+S.sel+'"]',box).focus()}else if(e.key==='PageUp'){e.preventDefault();nav(-1);$('[data-d="'+S.sel+'"]',box).focus()}
  else if(e.key==='Home'){e.preventDefault();move(-dow(S.sel))}else if(e.key==='End'){e.preventDefault();move(6-dow(S.sel))}}
/* ---- load + open ---- */
function load(){if(S.D||S.err)return Promise.resolve();return fetch(DATA).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){S.D=j}).catch(function(){S.err=true;S.D=S.D||{listUrl:'/events-calendar.html'}})}
function init(){var t=QP.d||today(),p=parse(t);S.y=p.y;S.m=p.m;S.sel=t;S.f=QP.f||'all';S.mode='public'}
function open(opener){
  if(box&&!S.inline)return;S.opener=opener||document.activeElement;init();S.inline=false;
  var ov=document.createElement('div');ov.className='cc-overlay';ov.id='cc-overlay';
  box=document.createElement('div');box.className='cc';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','cc-title');
  ov.appendChild(box);document.body.appendChild(ov);document.documentElement.classList.add('cc-lock');
  $$('body > *').forEach(function(n){if(n!==ov&&n.tagName!=='SCRIPT'){n.setAttribute('data-cc-inert','1');n.inert=true}});
  box.innerHTML='<div class="cc-head"><h2 id="cc-title">Community Calendar</h2></div><p class="cc-empty">Loading the calendar…</p>';
  box.addEventListener('click',onClick);box.addEventListener('keydown',onKey,true);
  ov.addEventListener('mousedown',function(e){if(e.target===ov)close()});
  load().then(function(){render();var s=$('[data-d="'+S.sel+'"]',box);(s||$('.cc-x',box)).focus();focusLinked()})}
function close(){var ov=$('#cc-overlay');if(!ov)return;ov.remove();box=null;document.documentElement.classList.remove('cc-lock');
  $$('[data-cc-inert]').forEach(function(n){n.inert=false;n.removeAttribute('data-cc-inert')});
  if(S.opener&&S.opener.focus&&document.contains(S.opener))S.opener.focus();if(location.hash==='#calendar')history.replaceState(null,'',location.pathname+location.search)}
function inline(el){S.inline=true;init();box=el;box.classList.add('cc','cc-inline');box.addEventListener('click',onClick);box.addEventListener('keydown',onKey,true);load().then(function(){render();focusLinked()})}
document.addEventListener('click',function(e){var a=e.target.closest('a[data-cal-open],a[href$="calendar/index.html"],a[href="/calendar/"]');
  if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.button||$('#cc-inline'))return;e.preventDefault();open(a)});
function boot(){var el=$('#cc-inline');if(el)inline(el);else if(location.hash==='#calendar')open(null)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
window.BRHCalendar={open:open,close:close,_state:S};
})();
