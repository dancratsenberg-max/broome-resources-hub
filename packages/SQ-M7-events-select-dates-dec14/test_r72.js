// test_r72.js <packet>
const fs=require('fs'),path=require('path');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const src=fs.readFileSync(path.join(P,'02_files/broome/assets/events.js'),'utf8');
const grab=(name)=>{const i=src.indexOf('function '+name+'(');let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(!d)break}}return src.slice(i,j+1)};
function env(today,day,when){const st={day:day||'',when:when||'week'};const TODAY=today;const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const add=(s,k)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+k);return iso(d)};const weekend=()=>{const d=new Date(TODAY+'T12:00'),k=d.getDay(),sat=add(TODAY,(6-k+7)%7);if(k===0)return [TODAY];return [sat,add(sat,1)]};
 return eval('('+'function(){'+grab('on')+';'+grab('inWhen')+';'+grab('ics')+';return {on,inWhen,ics}}'+')')()}
const dec=u=>decodeURIComponent(u.split(',').slice(1).join(','));
const days=['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-17','2026-12-18','2026-12-19','2026-12-20','2026-12-22','2026-12-23','2026-12-26','2026-12-27'];
const jb={id:'ev3',d:'2026-12-03',e:'2026-12-27',t:'Jungle Bells',s:'16:00',en:'',loc:'Park',desc:'Walk-through lights, running select dates Dec 3-27.',url:'u'};
const jbd=Object.assign({},jb,{days});
let E=env('2026-12-14');ok(/DTSTART:20261217T160000/.test(dec(E.ics(jbd))),'with days: Monday Dec 14 exports next real day Dec 17');
ok(!E.on(jbd,'2026-12-14')&&E.on(jbd,'2026-12-17'),'with days: not shown on an off day, shown on a real day');
ok(E.inWhen(jbd),'with days: still in "this week" (Dec 17 within 7 days)');
E=env('2026-12-14','2026-12-19');ok(/DTSTART:20261219T160000/.test(dec(E.ics(jbd))),'picked day exported');
E=env('2026-12-14');const b=dec(E.ics(jb));ok(/Runs on select dates only - check the dates before you go\./.test(b),'no days + "select dates": note added');
const plain={id:'e2',d:'2026-12-10',e:'2026-12-20',t:'Lights',s:'',en:'',loc:'x',desc:'Nightly lights.',url:''};
ok(/DTSTART;VALUE=DATE:20261214/.test(dec(E.ics(plain)))&&!/select dates/.test(dec(E.ics(plain))),'ordinary running event unchanged (r58: today)');
ok(E.on(plain,'2026-12-14')&&E.inWhen(plain),'ordinary range unchanged');
E=env('2026-12-28','', 'all');ok(!E.inWhen(jbd),'past days: drops off "all upcoming"');
const one={id:'e3',d:'2026-12-18',t:'Village',s:'15:00',en:'20:00',loc:'x',desc:'',url:''};E=env('2026-12-14');const o=dec(E.ics(one));ok(/DTSTART:20261218T150000/.test(o)&&/DTEND:20261218T200000/.test(o),'single-day event unchanged (r65 end time kept)');
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);
