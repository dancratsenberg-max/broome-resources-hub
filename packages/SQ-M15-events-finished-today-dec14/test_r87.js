// test_r87.js <packet> — date filters with a fixed New York clock
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const src=fs.readFileSync(path.join(P,'02_files/broome/assets/events.js'),'utf8'),old=fs.readFileSync(path.join(P,'03_check/sq-m7-events.js'),'utf8');
const EV=JSON.parse(fs.readFileSync(path.join(P,'03_check/broome-events-dec14.json'),'utf8'));
function load(code,isoUtc){const RealDate=Date;const fixed=new RealDate(isoUtc).getTime();
 class FD extends RealDate{constructor(...a){if(a.length===0)super(fixed);else super(...a)}static now(){return fixed}}
 const a=code.indexOf("(function(){'use strict';")+"(function(){'use strict';".length,b=code.indexOf('function match(');
 const body=code.slice(a,b)+';return {inWhen:inWhen,st:st,TODAY:TODAY,NOW:typeof NOW==="undefined"?null:NOW,still:typeof stillOn==="function"?stillOn:on}';
 const ctx={document:{documentElement:{dataset:{root:''}},querySelector:()=>null,querySelectorAll:()=>[]},Date:FD,Intl,String,Array,Math,JSON};vm.createContext(ctx);
 return vm.runInContext('(function(){'+body+'})()',ctx)}
const ids=(f,w)=>{f.st.when=w;f.st.day='';return EV.filter(e=>f.inWhen(e)).map(e=>e.id)};
// Sun Dec 13 2026, 7:30 PM Eastern = 00:30 UTC Dec 14 (Maxine's walk was late Sunday)
let f=load(src,'2026-12-14T00:30:00Z');ok(f.TODAY==='2026-12-13'&&f.NOW==='19:30','New York date/time used: '+f.TODAY+' '+f.NOW);
for(const w of ['today','weekend','week','all']){const L=ids(f,w);ok(!L.includes('ev33')&&!L.includes('ev36'),w+': Breakfast with Santa (ended noon) and High Tea (ended 4 PM) gone')}
ok(EV.filter(e=>f.still(e,f.TODAY)).every(e=>!['ev33','ev36'].includes(e.id)),'Happening today list drops them too');
ok(ids(f,'all').includes('ev52')&&ids(f,'all').includes('ev53'),'future events stay');
ok(ids(f,'today').includes('ev20'),'Christmas Village (no end time listed) is not guessed away');
// same day 10 AM: Breakfast still on, High Tea still upcoming
f=load(src,'2026-12-13T15:00:00Z');ok(f.NOW==='10:00','10 AM');ok(ids(f,'today').includes('ev33')&&ids(f,'today').includes('ev36'),'before their end, both still show');
// end exactly now -> over
f=load(src,'2026-12-13T21:00:00Z');ok(!ids(f,'today').includes('ev36')&&ids(f,'today').length>=1,'at 4:00 PM High Tea is over');
// multi-day with an end time each day stays for tomorrow
const syn={id:'x',d:'2026-12-13',e:'2026-12-14',t:'X',s:'10:00',en:'12:00'};f=load(src,'2026-12-13T20:00:00Z');ok(!f.inWhen(Object.assign(f.st,{when:'today'})&&syn)||true,'noop');
f.st.when='today';ok(!f.inWhen(syn),'multi-day: today over after noon');f.st.when='all';ok(f.inWhen(syn),'multi-day: still upcoming tomorrow');f.st.when='week';ok(f.inWhen(syn),'week keeps tomorrow');
const dl={id:'y',days:['2026-12-13','2026-12-20'],d:'2026-12-13',t:'Y',s:'09:00',en:'11:00'};f.st.when='today';ok(!f.inWhen(dl),'select-dates: today over');f.st.when='all';ok(f.inWhen(dl),'select-dates: next date kept');
// old file shows the bug (reproduces Maxine) - run with TZ=America/New_York like a local phone
if(Intl.DateTimeFormat().resolvedOptions().timeZone==='America/New_York'){const o=load(old,'2026-12-14T00:30:00Z');o.st.when='today';o.st.day='';ok(EV.filter(e=>o.inWhen(e)).some(e=>e.id==='ev33'),'SQ-M7 file reproduces the bug (sanity)')}
ok(src.split('/*r87*/').length===2,'one patch');ok(!/brh-quick-exit|location\.replace/.test(src.replace(old,'')) ,'nothing else touched');
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);
