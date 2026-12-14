/* events.js: Community & Live Events. One feed (data/events.json) drives Today, the list, the month calendar.
   Saving a station goes only through window.BRHMyList. No autoplay anywhere. */
(function(){'use strict';
var R=document.documentElement.dataset.root,$=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var KIND={shows:'Shows & concerts',library:'Library programs',festive:'Holiday & festive',sports:'Sports',faith:'Faith',family:'Kids & family',history:'History',meals:'Free meals',civic:'Civic',seniors:'Older adults',volunteer:'Volunteer',veterans:'Veterans'};
var EV=[],st={when:'week',day:'',tod:'',kind:'',town:'',free:false,q:'',view:'list',month:null};
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
var TODAY=iso(new Date());
/*r87*/function nyParts(){try{var o={};new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(p){o[p.type]=p.value});if(o.year&&o.hour)return {day:o.year+'-'+o.month+'-'+o.day,hm:(o.hour==='24'?'00':o.hour)+':'+o.minute}}catch(_){}var d=new Date();return {day:iso(d),hm:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}}
var NY=nyParts(),NOW=NY.hm;TODAY=NY.day;
function hm(t){var m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?('0'+m[1]).slice(-2)+':'+m[2]:''}
function overToday(e){var x=hm(e.en);return !!x&&on(e,TODAY)&&NOW>=x}
function stillOn(e,day){return on(e,day)&&!(day===TODAY&&overToday(e))}
function add(s,n){var d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)}
function on(e,day){/*r72*/if(e.days&&e.days.length)return e.days.indexOf(day)>=0;return e.d<=day&&(e.e||e.d)>=day}
function long(s){return new Date(s+'T12:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}
function short(s){return new Date(s+'T12:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}
function t12(s){if(!s)return '';var p=s.split(':'),h=+p[0];return (h%12||12)+(p[1]!=='00'?':'+p[1]:'')+(h<12?' AM':' PM')}
function weekend(){var d=new Date(TODAY+'T12:00'),k=d.getDay(),sat=add(TODAY,(6-k+7)%7);if(k===0)return [TODAY];return [sat,add(sat,1)]}
function tod(e){if(!e.s)return '';var h=+e.s.split(':')[0];return h<12?'am':h<17?'pm':'eve'}
function inWhen(e){var w=st.when;if(st.day)return on(e,st.day);if(w==='all')return (e.days&&e.days.length)?e.days.some(function(x){return x>TODAY||(x===TODAY&&!overToday(e))}):((e.e||e.d)>TODAY||((e.e||e.d)===TODAY&&!overToday(e)));if(w==='today')return stillOn(e,TODAY);if(w==='tomorrow')return on(e,add(TODAY,1));
 if(w==='weekend')return weekend().some(function(d){return stillOn(e,d)});var end=add(TODAY,7);if(e.days&&e.days.length)return e.days.some(function(x){return (x>TODAY||(x===TODAY&&!overToday(e)))&&x<=end});return e.d<=end&&((e.e||e.d)>TODAY||((e.e||e.d)===TODAY&&!overToday(e)))}
function match(e){if(st.kind&&e.k!==st.kind)return false;if(st.town&&e.town!==st.town)return false;if(st.free&&e.free!==true)return false;if(st.tod&&tod(e)!==st.tod)return false;
 if(st.q){var t=(e.t+' '+e.desc+' '+e.loc+' '+e.town+' '+(KIND[e.k]||'')).toLowerCase();if(!st.q.split(/\s+/).every(function(w){return t.indexOf(w)>=0}))return false}return true}
function ics(e){var nx=(e.days&&e.days.length)?(e.days.filter(function(x){return x>=TODAY})[0]||e.days[e.days.length-1]):'',dd=(st.day&&on(e,st.day))?st.day:(nx||(e.d<TODAY&&(e.e||e.d)>=TODAY?TODAY:e.d)),dt=dd.replace(/-/g,''),/*r58: export the day shown, not the first day of a running event*/s=e.s?e.s.replace(':','')+'00':'';
 var body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Broome Resources Hub//Events//EN','BEGIN:VEVENT','UID:'+e.id+'@broome-resources-hub','DTSTAMP:'+TODAY.replace(/-/g,'')+'T000000Z',
  s?'DTSTART:'+dt+'T'+s:'DTSTART;VALUE=DATE:'+dt,'SUMMARY:'+e.t.replace(/[,;]/g,' '),'LOCATION:'+(e.loc||'').replace(/[,;]/g,' '),(s&&e.en?'DTEND:'+dt+'T'+e.en.replace(':','')+'00':null),'DESCRIPTION:'+((!(e.days&&e.days.length)&&e.e&&e.e!==e.d&&/select dates/i.test(e.desc||'')?'Runs on select dates only - check the dates before you go. ':'')+(s&&!e.en?'End time not listed - check with the organizer. ':'')+(e.desc||'')+' '+(e.url||'')).replace(/[,;\n]/g,' '),/*r65*/'END:VEVENT','END:VCALENDAR'].filter(Boolean).join('\r\n');
 return 'data:text/calendar;charset=utf-8,'+encodeURIComponent(body)}
function card(e){var when=(e.e&&e.e!==e.d?short(e.d)+' to '+short(e.e):short(e.d))+(e.s?' · '+t12(e.s)+(e.en?' to '+t12(e.en):''):'');
 return '<article class="ev brhg-glass"><span class="when">'+esc(when)+'</span><b>'+esc(e.t)+(e.free===true?'<span class="tag">Free</span>':'')+'</b>'+
 '<p>'+esc([e.loc||e.town,KIND[e.k]].filter(Boolean).join(' · '))+'</p>'+(e.desc?'<p>'+esc(e.desc)+'</p>':'')+
 '<div class="row">'+(e.url?'<a class="brhg-pill" href="'+esc(e.url)+'" target="_blank" rel="noopener">Details</a>':'')+
 '<a class="brhg-pill" href="'+ics(e)+'" download="'+esc(e.id)+'.ics">Add to my calendar</a>'+
 (e.loc?'<a class="brhg-pill" href="/bus-planner.html?to='+encodeURIComponent(e.loc)+'">Get there</a>':'')+'</div></article>'}
function list(sel,a,empty){$(sel).innerHTML=a.length?a.map(card).join(''):'<p class="ev-empty brhg-on-backdrop">'+empty+'</p>'}
function sortEv(a){return a.sort(function(x,y){return (x.d+(x.s||'99')).localeCompare(y.d+(y.s||'99'))})}
function today(){$('#today-date').textContent=long(TODAY);
 list('#ev-today',sortEv(EV.filter(function(e){return stillOn(e,TODAY)})),'Nothing on the list for today. The calendar has the rest of the week.');
 list('#ev-soon',sortEv(EV.filter(function(e){return e.d>TODAY&&e.d<=add(TODAY,3)})).slice(0,6),'Nothing on the list for the next few days.')}
function month(){var base=st.month||TODAY.slice(0,7),y=+base.slice(0,4),m=+base.slice(5,7)-1,first=new Date(y,m,1),start=first.getDay(),days=new Date(y,m+1,0).getDate();
 var a=EV.filter(match),h='<div class="mh"><button class="brhg-pill" data-mon="-1">‹ Last month</button><b>'+first.toLocaleDateString(undefined,{month:'long',year:'numeric'})+'</b><button class="brhg-pill" data-mon="1">Next month ›</button></div><table><thead><tr>'+
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(function(d){return '<th>'+d+'</th>'}).join('')+'</tr></thead><tbody><tr>';
 for(var i=0;i<start;i++)h+='<td></td>';
 for(var d=1;d<=days;d++){var ds=iso(new Date(y,m,d)),evs=sortEv(a.filter(function(e){return on(e,ds)}));
  h+='<td class="'+(ds===TODAY?'today':'')+'"><span class="n">'+d+'</span>'+evs.slice(0,3).map(function(e){return '<button type="button" data-ev="'+e.id+'" title="'+esc(e.t)+'">'+esc((e.s?t12(e.s)+' ':'')+e.t)+'</button>'}).join('')+(evs.length>3?'<button type="button" data-day="'+ds+'">+'+(evs.length-3)+' more</button>':'')+'</td>';
  if((start+d)%7===0&&d<days)h+='</tr><tr>'}
 h+='</tr></tbody></table>';$('#ev-month').innerHTML=h}
function render(){var a=sortEv(EV.filter(function(e){return st.view==='month'?true:inWhen(e)}).filter(match));
 $('#ev-count').textContent=st.view==='month'?'':a.length+' event'+(a.length===1?'':'s');
 $('#ev-list').hidden=st.view!=='list';$('#ev-month').hidden=st.view!=='month';
 if(st.view==='list')list('#ev-list',a,'No events match. Try Everything, or another kind.');else month()}
function press(sel,el){$$(sel).forEach(function(x){x.setAttribute('aria-pressed',String(x===el))})}
function media(M){$('#ev-media').innerHTML=M.map(function(g){return '<section class="brhg-glass" id="m-'+g.s+'"><h3>'+esc(g.l)+'</h3><p class="d">'+esc(g.d)+'</p><ul>'+g.it.map(function(x){
  var link=x[2]?'<a href="'+esc(x[2])+'" target="_blank" rel="noopener">'+esc(x[0])+'</a>':'<b>'+esc(x[0])+'</b>';
  var sv=x[3]?' <button type="button" class="brhg-pill" style="min-height:28px;font-size:12px;padding:1px 8px" data-save="'+esc(x[3])+'">'+(window.BRHMyList&&BRHMyList.isSaved(x[3])?'★ Saved':'☆ Save')+'</button>':'';
  return '<li>'+link+(x[1]?' · '+esc(x[1]):'')+sv+'</li>'}).join('')+'</ul></section>'}).join('')}
Promise.all([fetch(R+'/data/events.json').then(function(r){return r.json()}),fetch(R+'/data/media.json').then(function(r){return r.json()}).catch(function(){return []}),fetch(R+'/data/holiday-dates.json').then(function(r){return r.json()}).catch(function(){return []})])
.then(function(a){EV=a[0];today();media(a[1]);
 if(a[2].length){$('#ev-hol').innerHTML=a[2].map(function(x){return '<li><b>'+esc(x.when)+':</b> '+esc(x.what)+'</li>'}).join('');$('#ev-ribbon').hidden=false}
 var kinds={},towns={};EV.forEach(function(e){kinds[e.k]=1;if(e.town)towns[e.town]=1});
 $('#ev-kinds').insertAdjacentHTML('beforeend','<button class="brhg-pill" data-kind="" aria-pressed="true">All</button>'+Object.keys(KIND).filter(function(k){return kinds[k]}).map(function(k){return '<button class="brhg-pill" data-kind="'+k+'">'+esc(KIND[k])+'</button>'}).join(''));
 $('#ev-town').insertAdjacentHTML('beforeend',Object.keys(towns).sort().map(function(t){return '<option>'+esc(t)+'</option>'}).join(''));
 render();feed();if(location.hash){var el=document.querySelector(location.hash);el&&setTimeout(function(){el.scrollIntoView()},100)}})
.catch(function(){$('#ev-list').innerHTML='<p>Events could not load. <a href="/events-calendar.html">Open the current Events Calendar</a>.</p>'});
document.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
 if(b.dataset.when){st.when=b.dataset.when;st.day='';$('#ev-day').value='';press('[data-when]',b);st.view='list';press('[data-view]',$('[data-view="list"]'));render()}
 else if(b.dataset.tod!=null&&b.hasAttribute('data-tod')){st.tod=b.dataset.tod;press('[data-tod]',b);render()}
 else if(b.hasAttribute('data-kind')){st.kind=b.dataset.kind;press('[data-kind]',b);render()}
 else if(b.dataset.view){st.view=b.dataset.view;press('[data-view]',b);render()}
 else if(b.dataset.mon){var base=st.month||TODAY.slice(0,7),d=new Date(+base.slice(0,4),+base.slice(5,7)-1+(+b.dataset.mon),1);st.month=iso(d).slice(0,7);month()}
 else if(b.dataset.ev||b.dataset.day){var day=b.dataset.day||(EV.filter(function(x){return x.id===b.dataset.ev})[0]||{}).d;if(day){st.day=day;$('#ev-day').value=day;st.view='list';press('[data-view]',$('[data-view="list"]'));press('[data-when]',null);render()}}
 else if(b.dataset.save){if(window.BRHMyList){if(BRHMyList.add(b.dataset.save))b.textContent='★ Saved'}else if(window.BRH_SHELL)BRH_SHELL.note('Saving works on the Hub itself. This preview cannot save.')}});
$('#ev-day').addEventListener('change',function(e){st.day=e.target.value;press('[data-when]',null);st.view='list';press('[data-view]',$('[data-view="list"]'));render()});
$('#ev-town').addEventListener('change',function(e){st.town=e.target.value;render()});
$('#ev-free').addEventListener('change',function(e){st.free=e.target.checked;render()});
var tm;$('#ev-q').addEventListener('input',function(e){clearTimeout(tm);tm=setTimeout(function(){st.q=e.target.value.trim().toLowerCase();render()},150)});
$('#ev-share').addEventListener('submit',function(e){e.preventDefault();var f=e.target,v=function(n){return f.elements[n].value.trim()};
 var body='What: '+v('what')+'\nWhen: '+v('when')+'\nWhere: '+v('where')+'\nLink or phone: '+v('link')+'\n\n'+v('more')+'\n\n(Sent from the Hub\'s Share an event form. A flyer photo can be attached.)';
 location.href='mailto:broome@resourcehubs.org?subject='+encodeURIComponent('Event for the Hub calendar: '+v('what'))+'&body='+encodeURIComponent(body)});
/* Approved events from the event-feed Worker (specials/community-events/feed-worker): it only serves what the desk approved,
   plus Hub heads-ups Dan OK'd in Rapid Alerts. Same site at /api/events, or window.BRH_EVENTS_FEED. No Worker = nothing changes. */
function feed(){var url=window.BRH_EVENTS_FEED||'/api/events?county=broome';
 fetch(url,{headers:{accept:'application/json'}}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!Array.isArray(j.events))return;
  var seen={};EV.forEach(function(e){seen[e.d+'|'+String(e.t).toLowerCase()]=1});var n=0,heads=[],td=new Date(),day=td.getFullYear()+'-'+('0'+(td.getMonth()+1)).slice(-2)+'-'+('0'+td.getDate()).slice(-2);
  j.events.forEach(function(f){if(!f.d||!f.t)return;var k=f.d+'|'+String(f.t).toLowerCase();
   var ev={id:f.id,d:f.d,e:f.e||f.d,t:f.t,k:f.k||'shows',s:f.s||'',en:f.en||'',town:f.town||'',loc:f.loc||'',desc:f.desc||'',url:f.url||'',free:f.free===true?true:(f.free===false?false:null),live:f.live||'Checked by the Hub desk'};
   if(ev.live==='Hub heads-up'&&(ev.e||ev.d)>=day)heads.push(ev);
   if(seen[k])return;seen[k]=1;EV.push(ev);n++});
  if(n){EV.sort(function(a,b){return (a.d+(a.s||'')).localeCompare(b.d+(b.s||''))});today();render()}
  var hb=document.getElementById('ev-heads');if(hb&&heads.length){heads.sort(function(a,b){return (a.d+(a.s||'')).localeCompare(b.d+(b.s||''))});
   document.getElementById('ev-heads-list').innerHTML=heads.slice(0,6).map(function(e){return '<div class="ev-item brhg-glass"><b>'+esc(e.t)+'</b><p>'+esc(e.d+(e.s?' · '+e.s+(e.en?'–'+e.en:''):'')+(e.loc?' · '+e.loc:''))+'</p>'+(e.desc?'<p>'+esc(e.desc)+'</p>':'')+'</div>'}).join('');hb.hidden=false}
 }).catch(function(){})}
})();