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
  if(d&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(new Date(d+'T12:00:00').getTime()))o.d=d;if(o.d&&ev&&/^[\w.-]{1,100}$/.test(ev))o.ev=ev;if(o.ev&&t&&/^\d{1,2}:\d{2}$/.test(t))o.t=t}catch(_){}return o}
var QP=qp();
function focusLinked(){if(!QP.ev||!box)return;var want=QP.ev,wt=QP.t;QP.ev='';
  var n=$$('li[data-ev]',box).filter(function(x){return x.getAttribute('data-ev')===want&&(!wt||x.getAttribute('data-st')===wt)})[0];
  if(!document.getElementById('cc-r83')){var sy=document.createElement('style');sy.id='cc-r83';sy.textContent='.cc-item.cc-linked{outline:3px solid #f1ae19;outline-offset:3px;border-radius:10px}';document.head.appendChild(sy)}
  if(!n){var ag=$('#cc-agenda',box);if(ag)ag.insertAdjacentHTML('afterbegin','<p class="cc-small" role="status">The event in your link is not listed on this date any more. It may have moved or ended. Check other dates, or the organizer.</p>');return}
  n.classList.add('cc-linked');if(n.scrollIntoView)n.scrollIntoView({block:'center'});if(n.focus)n.focus()}
