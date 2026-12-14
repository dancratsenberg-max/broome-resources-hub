/*r87*/function nyParts(){try{var o={};new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(p){o[p.type]=p.value});if(o.year&&o.hour)return {day:o.year+'-'+o.month+'-'+o.day,hm:(o.hour==='24'?'00':o.hour)+':'+o.minute}}catch(_){}var d=new Date();return {day:iso(d),hm:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}}
var NY=nyParts(),NOW=NY.hm;TODAY=NY.day;
function hm(t){var m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?('0'+m[1]).slice(-2)+':'+m[2]:''}
function overToday(e){var x=hm(e.en);return !!x&&on(e,TODAY)&&NOW>=x}
function stillOn(e,day){return on(e,day)&&!(day===TODAY&&overToday(e))}
