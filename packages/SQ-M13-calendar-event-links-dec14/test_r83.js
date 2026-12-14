// test_r83.js <packet> — runs the new community-calendar.js on stub page + data
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const tick=()=>new Promise(r=>setImmediate(r));
function mkEl(attrs,html){const cl=new Set();const e={attrs:attrs||{},html:html||'',classList:{add:x=>cl.add(x),has:x=>cl.has(x)},cl,focused:0,scrolled:0,inserted:[],
 getAttribute:k=>e.attrs[k]??null,focus(){e.focused++},scrollIntoView(){e.scrolled++},insertAdjacentHTML(p,h){e.inserted.push(h)},
 querySelector(s){if(s==='.cc-linkbox')return null;if(s==='.cc-linkbox input')return {select(){}};return null},closest(){return null},remove(){}};return e}
async function run(c,{search='',clip='ok',data=null,clickIcs=[],clickLink=[]}={}){
 const src=fs.readFileSync(path.join(P,'02_files',c,'assets','community-calendar.js'),'utf8');
 const D=data||JSON.parse(fs.readFileSync(path.join(P,'03_check/live-dec14',c+'-community-calendar.json'),'utf8'));
 const H={};const lis={};const agenda=mkEl();const out={ics:[],clip:[],styles:0};
 const box={_h:'',set innerHTML(v){this._h=v;for(const k in lis)delete lis[k];for(const m of v.matchAll(/<li class="cc-item[^"]*" data-ev="([^"]*)" data-st="([^"]*)"/g)){lis[m[1]+'|'+m[2]]=mkEl({'data-ev':m[1],'data-st':m[2]})}},get innerHTML(){return this._h},
  classList:{add(){}},addEventListener(t,f){H[t]=f},contains(){return true},
  querySelector(s){if(s==='#cc-agenda')return agenda;return null},querySelectorAll(s){return s==='li[data-ev]'?Object.values(lis):[]}};
 class Blob{constructor(p){this.t=p.join('')}}
 const doc={readyState:'complete',documentElement:{classList:{add(){},remove(){}}},head:{appendChild(){out.styles++}},body:{appendChild(){}},
  querySelector(s){return s==='#cc-inline'?box:null},querySelectorAll(){return []},getElementById(){return null},addEventListener(){},contains(){return true},
  createElement(t){if(t==='a')return {click(){out.ics.push(out._blob)},remove(){}};return {}}};
 const ctx={document:doc,location:{origin:'https://x.example',search,pathname:'/calendar/',hash:''},window:{innerWidth:1200},
  navigator:{clipboard:{writeText:u=>{out.clip.push(u);return clip==='ok'?Promise.resolve():Promise.reject(new Error('no'))}}},
  fetch:()=>Promise.resolve({ok:true,json:()=>D}),Blob,URL:{createObjectURL:b=>{out._blob=b.t;return 'blob:1'},revokeObjectURL(){}},
  setTimeout:(f)=>0,localStorage:{getItem:()=>null,setItem(){}},Intl,Date,Math,JSON,String,Array,Object,Promise,URLSearchParams,encodeURIComponent,isNaN,console};
 ctx.window.BRHMyList=null;vm.createContext(ctx);vm.runInContext(src,ctx);for(let k=0;k<4;k++)await tick();
 const click=(ds,li)=>{const b={dataset:ds,getAttribute:k=>null,closest:s=>s==='button'?b:(s==='li'?li:null),textContent:''};H.click({target:{closest:s=>s==='button'?b:null}})};
 for(const [id,d,st] of clickIcs)click({ics:id,date:d,st});
 for(const [id,d,st] of clickLink){const li=mkEl();click({link:id,date:d,st},li);await tick();await tick();out.linkHtml=(out.linkHtml||[]).concat(li.inserted)}
 return {box,lis,agenda,out,S:ctx.window.BRHCalendar&&ctx.window.BRHCalendar._state}}
const DIV='event-2e6a72d82b5ec28dbccb465a',NUT='event-0edbf550b9ddb52b9b6a7767';
(async()=>{
 // Broome deep link
 let r=await run('broome',{search:'?d=2026-12-17&ev='+DIV+'&t=13:00'});
 ok(/<h3>Thursday, December 17, 2026<\/h3>/.test(r.box.innerHTML),'deep link opens Dec 17');
 const L=r.lis[DIV+'|13:00'];ok(L&&L.cl.has('cc-linked')&&L.focused&&L.scrolled,'linked event outlined, scrolled, focused');
 ok(/data-link="event-2e6a72d82b5ec28dbccb465a" data-date="2026-12-17" data-st="13:00">Copy link<\/button>/.test(r.box.innerHTML),'Copy link button on the event');
 ok(r.out.styles===1,'highlight style added once');
 r=await run('broome',{search:'?d=2026-12-17',clickIcs:[[DIV,'2026-12-17','13:00']],clickLink:[[DIV,'2026-12-17','13:00']]});
 const I=r.out.ics[0]||'';ok(/DTSTART;TZID=America\/New_York:20261217T130000/.test(I),'ICS start with time zone');ok(!/DTEND/.test(I.split('BEGIN:VEVENT')[1]||'x'),'ICS: no invented end time');
 ok(/BEGIN:VTIMEZONE[\s\S]*TZID:America\/New_York[\s\S]*END:VTIMEZONE[\s\S]*BEGIN:VEVENT/.test(I),'VTIMEZONE before VEVENT');ok(/End time not listed - check with the organizer\./.test(I),'ICS says end not listed');
 ok(r.out.clip[0]==='https://x.example/calendar/?d=2026-12-17&ev='+DIV+'&t=13%3A00','clipboard gets exact link: '+r.out.clip[0]);
 ok((r.out.linkHtml||[]).some(h=>/Link copied/.test(h)&&h.includes('value="https://x.example/calendar/?d=2026-12-17&amp;ev='+DIV)),'link shown after copy');
 r=await run('broome',{search:'?d=2026-12-12',clickIcs:[[NUT,'2026-12-12','14:00'],[NUT,'2026-12-12','19:00']]});
 ok(/T140000/.test(r.out.ics[0])&&/T190000/.test(r.out.ics[1])&&r.out.ics[0]!==r.out.ics[1],'two Nutcracker shows export their own times');
 ok(/<li class="cc-item" data-ev="event-0edbf550b9ddb52b9b6a7767" data-st="14:00"/.test(r.box.innerHTML)&&/data-st="19:00"/.test(r.box.innerHTML),'both shows carry their start');
 // with end + odd start + no start
 const D2={events:[{id:'a',title:'A',date:'2026-12-20',start:'9:30',end:'11:00',cat:'Family'},{id:'b',title:'B',date:'2026-12-20',start:'',end:'',cat:'Family'},{id:'c',title:'C, x; y',date:'2026-12-20',start:'18:00',end:'17:00',cat:'Family'}],weekly:[],listUrl:'/events-calendar.html'};
 r=await run('tioga',{search:'?d=2026-12-20',data:D2,clickIcs:[['a','2026-12-20','9:30'],['b','2026-12-20',''],['c','2026-12-20','18:00']]});
 ok(/DTSTART;TZID=America\/New_York:20261220T093000/.test(r.out.ics[0])&&/DTEND;TZID=America\/New_York:20261220T110000/.test(r.out.ics[0])&&!/End time not listed/.test(r.out.ics[0]),'9:30-11:00 kept (was dropped to all-day)');
 ok(/DTSTART;VALUE=DATE:20261220/.test(r.out.ics[1])&&!/VTIMEZONE/.test(r.out.ics[1]),'no time -> all day');
 ok(!/DTEND;TZID/.test(r.out.ics[2])&&/End time not listed/.test(r.out.ics[2])&&/SUMMARY:C\\, x\\; y/.test(r.out.ics[2]),'end before start is not trusted; text escaped');
 // gone / bad params / no params / clipboard refused
 r=await run('jefferson',{search:'?d=2026-12-17&ev=event-nothere'});ok(r.agenda.inserted.some(h=>/not listed on this date any more/.test(h)),'missing linked event explained');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 for(const q of ['?d=2026-13-45','?d=<script>','?d=2026-12-17x','?ev=abc']){r=await run('tioga',{search:q});ok(r.S.sel===today&&!r.agenda.inserted.length,'bad link ignored: '+q)}
 r=await run('tioga',{search:'?d=2026-12-17&ev=<img src=x>'});ok(!r.agenda.inserted.length,'unsafe ev ignored');
 r=await run('broome',{});ok(r.S.sel===today&&!r.agenda.inserted.length&&r.out.styles===0,'no link: opens on today as before');
 r=await run('broome',{search:'?d=2026-12-17',clip:'no',clickLink:[[DIV,'2026-12-17','13:00']]});ok((r.out.linkHtml||[]).some(h=>/Copy this link/.test(h)),'clipboard refused: link shown to copy by hand');
 for(const c of ['broome','tioga','jefferson']){const a=fs.readFileSync(path.join(P,'02_files',c,'assets','community-calendar.js'),'utf8'),b=fs.readFileSync(path.join(P,'03_check/live-dec14',c+'-community-calendar.js'),'utf8');
  ok(a.includes("location.replace('https://www.weather.gov/')")===b.includes("location.replace('https://www.weather.gov/')")&&a.includes("q?q.click()"),c+': Quick Exit path unchanged');
  ok(a.includes("CALK='brh_calendar_v1'")&&a.split('brh_workspace_tasks_v1').length===b.split('brh_workspace_tasks_v1').length,c+': private calendar untouched');
  ok(a.split('/*r83:').length===2,c+': one patch')}
 console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0)})().catch(e=>{console.log(JSON.stringify({checks:n,FAIL:1,fails:['crash '+e.stack]}));process.exit(1)});
