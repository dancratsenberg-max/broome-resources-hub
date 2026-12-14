// test_r58_events.js <events.js> : evaluates ics() with a fake page state
const fs=require('fs');const s=fs.readFileSync(process.argv[2],'utf8');let n=0,F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const pick=(name)=>{const a=s.indexOf('function '+name+'(');let i=s.indexOf('{',a),d=0;for(;i<s.length;i++){if(s[i]==='{')d++;else if(s[i]==='}'){d--;if(!d)break}}return s.slice(a,i+1)};
function run(today,day){const st={day};const TODAY=today;const on=eval('('+pick('on')+')');const ics=eval('('+pick('ics').replace(/^function ics/,'function')+')');return ics}
const dec=x=>decodeURIComponent(x.split(',').slice(1).join(','));
const ev={id:'ev3',t:'Jungle Bells',d:'2026-12-03',e:'2026-12-31',s:'16:00',loc:'Ross Park Zoo',desc:'',url:''};
let ics=run('2026-12-14','');ok(/DTSTART:20261214T160000/.test(dec(ics(ev))),'running event exports today, not Dec 3');
ics=run('2026-12-14','2026-12-20');ok(/DTSTART:20261220T160000/.test(dec(ics(ev))),'exports the day picked on the calendar');
ics=run('2026-12-01','');ok(/DTSTART:20261203T160000/.test(dec(ics(ev))),'future event still exports its first day');
const one={id:'ev52',t:'Christmas Village',d:'2026-12-18',s:'',loc:'x'};ics=run('2026-12-14','');ok(/DTSTART;VALUE=DATE:20261218/.test(dec(ics(one))),'single-day event unchanged');
ics=run('2026-12-14','2026-12-25');ok(/20261218/.test(dec(ics(one))),'picked day outside the event keeps the event date');
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);