// test_r65.js <packet> <index dir> : node tests for card-tools link, My List plan links, events ics
const fs=require('fs'),path=require('path');const P=process.argv[2],IXD=process.argv[3];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
// 1) card-tools Take With Me
function runCard(src,{cardId,titleHref,page}){
  const handlers={};let directHref=null;
  const el=(tag)=>{const o={tag,children:[],hidden:false,append(...k){this.children.push(...k);for(const x of k)if(x&&x.tag==='a'&&x.textContent==='Open or copy resource link')directHref=x.href},replaceChildren(){this.children=[]},setAttribute(){},set textContent(v){this._t=v;},get textContent(){return this._t||''},className:'',style:{}};return o};
  const anchor={getAttribute:k=>k==='href'?titleHref:null};
  const card={id:cardId||'',querySelector:(sel)=>{if(sel==='.lrowbody')return null;if(/summary b/.test(sel))return {textContent:'Test Place'};if(/b a\[href\]/.test(sel))return titleHref?anchor:null;return null},cloneNode:()=>({querySelectorAll:()=>[],textContent:'Test Place 607-555-0100'}),append(){},insertAdjacentElement(){},after(){} };
  global.location={href:page,origin:new URL(page).origin};global.URL=URL;
  global.document={querySelectorAll:(s)=>s==='[data-resource-card]'?[card]:[],createElement:(t)=>{const e=el(t);if(t==='button'){Object.defineProperty(e,'onclick',{set(f){handlers[e._t]=f},get(){return handlers[e._t]}})}return e},readyState:'complete',addEventListener(){} ,body:{}};
  global.window=global;global.addEventListener=()=>{};global.BRHLocalQR=()=>el('canvas');global.MutationObserver=function(){return{observe(){}}};global.navigator={};
  try{eval(src)}catch(e){return {err:e.message}}
  if(!handlers['Take With Me'])return {err:'no handler'};handlers['Take With Me']();return {url:directHref};
}
const ctNew=fs.readFileSync(path.join(P,'01_shared/assets/card-tools.js'),'utf8'),ctOld=fs.readFileSync(path.join(P,'03_check/live-dec14/shared/assets/card-tools.js'),'utf8');
let r=runCard(ctNew,{titleHref:'sub/food-assistance--food-pantries.html#r-TI-2009',page:'https://tioga.resourcehubs.org/search.html?q=food+pantry'});
ok(r.url==='https://tioga.resourcehubs.org/sub/food-assistance--food-pantries.html#r-TI-2009','search card Take With Me opens exact card: '+JSON.stringify(r));
r=runCard(ctOld,{titleHref:'sub/food-assistance--food-pantries.html#r-TI-2009',page:'https://tioga.resourcehubs.org/search.html?q=food+pantry'});
ok(r.url==='https://tioga.resourcehubs.org/search.html?q=food+pantry','live file reproduces Maxine finding (results page): '+JSON.stringify(r));
r=runCard(ctNew,{cardId:'r-P-001',titleHref:null,page:'https://resourcehubs.org/sub/x.html'});
ok(r.url==='https://resourcehubs.org/sub/x.html#r-P-001','shelf card unchanged: '+JSON.stringify(r));
r=runCard(ctNew,{titleHref:'https://evil.example/x.html#r-1',page:'https://resourcehubs.org/search.html?q=x'});
ok(r.url==='https://resourcehubs.org/search.html?q=x','off-site title link never used: '+JSON.stringify(r));
r=runCard(ctNew,{titleHref:'sub/x.html',page:'https://resourcehubs.org/search.html?q=x'});
ok(r.url==='https://resourcehubs.org/search.html?q=x','title link without card anchor falls back: '+JSON.stringify(r));
// 2) My List
const AH=(r)=>{var h=r.href;if(typeof h==='string'&&/^(?:sub|cat|conn)\//.test(h)&&h.indexOf('#')<0&&/^[A-Za-z]{1,3}-[0-9A-Za-z]+$/.test(String(r.id)))return h+'#r-'+r.id;return h};
for(const c of ['broome','tioga','jefferson']){
  const page=fs.readFileSync(path.join(P,'02_files',c,'my-list/index.html'),'utf8');
  const CL=JSON.parse(fs.readFileSync(path.join(P,'02_files',c,'data',c,'card-links.json'),'utf8'));
  const m=page.match(/let CL65=null;\/\*r65\*\/(function cardLink65\(id\)\{[\s\S]*?catch\(e\)\{return ''\}\})/);ok(!!m,c+': cardLink65 present');if(!m)continue;
  global.location={origin:'https://h.example'};let CL65=CL;const cardLink65=eval('('+m[1]+')');
  const ix=JSON.parse(fs.readFileSync(path.join(IXD,c+'-index.json'),'utf8'));let bad=0,cnt=0;const firstBy={};for(const row of ix){if(!(row.id in firstBy))firstBy[row.id]=row}
  for(const id of Object.keys(firstBy)){if(!(id in CL.i))continue;cnt++;if(cardLink65(id)!=='https://h.example/'+AH(firstBy[id]))bad++}
  ok(cnt>0&&bad===0,c+': every listing card link equals the search card link ('+cnt+' checked, '+bad+' differ)');
  ok(cardLink65('NOPE-1')==='',c+': unknown id gives no link');
  const pt=page.match(/function planText\(\)\{[\s\S]*?\n return o\}/);ok(!!pt,c+': planText found');
  const first=ix.find(x=>x.id in CL.i);
  const S={saved:[first.id,'EV-1']},L={};L[first.id]={n:'Place One',p:'607-555-0100'};L['EV-1']={n:'An Event',p:''};
  const rd=()=>[],RK={tasks:'t'},ctRead=()=>[];const planText=eval('('+pt[0]+')');const txt=planText();
  ok(txt.includes('- Place One, 607-555-0100\n  https://h.example/'+AH(first)),c+': copied plan has name, phone and exact card link');
  ok(txt.includes('- An Event\n')||txt.includes('- An Event'),c+': saved item without a card still listed');
  for(const sc of [...page.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]){if(/application\/(ld\+)?json/.test(sc[0].slice(0,80)))continue;try{new Function(sc[1])}catch(e){ok(false,c+': inline script parse '+e.message)}}
  ok(page.includes("getO65('/data/"+c+"/card-links.json')"),c+': loads its own county card links');
}
// 3) events ics
const ev=fs.readFileSync(path.join(P,'02_files/broome/assets/events.js'),'utf8');const im=ev.match(/function ics\(e\)\{[\s\S]*?\n return 'data:text\/calendar;charset=utf-8,'\+encodeURIComponent\(body\)\}/);ok(!!im,'ics found');
const st={day:''},on=()=>false,TODAY='2026-12-14';const ics=eval('('+im[0]+')');const dec=e=>decodeURIComponent(ics(e).split(',').slice(1).join(','));
let b=dec({id:'E1',t:'Coat drive',d:'2026-12-15',s:'10:00',en:'13:00',loc:'Library',desc:'Free coats'});ok(/\r\nDTSTART:20261215T100000\r\n/.test(b)&&/\r\nDTEND:20261215T130000\r\n/.test(b)&&!/End time not listed/.test(b),'listed end time exported');
b=dec({id:'E2',t:'Supper',d:'2026-12-15',s:'17:00',loc:'Church',desc:'Free meal'});ok(!/DTEND/.test(b)&&/DESCRIPTION:End time not listed - check with the organizer\. Free meal/.test(b),'no end time -> no invented end, note added');
b=dec({id:'E3',t:'Fair',d:'2026-12-15',loc:'Park'});ok(/DTSTART;VALUE=DATE:20261215/.test(b)&&!/DTEND/.test(b)&&!/End time not listed/.test(b),'all-day event unchanged');
ok(!/\r\n\r\n/.test(b),'no empty lines in calendar file');
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,10)}));process.exit(F.length?1:0);
