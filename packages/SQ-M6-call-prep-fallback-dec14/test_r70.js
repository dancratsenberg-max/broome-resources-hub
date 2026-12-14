// test_r70.js <packet> : Call Prep fallback checks with a tiny DOM
const fs=require('fs'),path=require('path');const {El,h}=require(path.join(process.argv[2],'tools/minidom.js'));
const src=fs.readFileSync(path.join(process.argv[2],'01_shared/assets/card-tools.js'),'utf8');let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
async function run(card,fetchImpl,page){const body=h('body',{},card);
 global.document={body,querySelectorAll:s=>body.querySelectorAll(s),createElement:t=>new El(t),getElementById:id=>body.querySelectorAll('#'+id)[0]||null,addEventListener(){},readyState:'complete'};
 global.window=global;global.addEventListener=()=>{};global.location={href:page||'https://tioga.resourcehubs.org/sub/x.html',hash:'',origin:'https://tioga.resourcehubs.org'};
 global.MutationObserver=function(){return{observe(){}}};global.requestAnimationFrame=f=>f();global.navigator={};global.BRHLocalQR=()=>new El('canvas');global.fetch=fetchImpl;global.AbortController=AbortController;
 eval(src);const btns=card.querySelectorAll('button');const cp=btns.find(b=>b.textContent==='Call Prep');if(!cp)return {err:'no Call Prep'};await cp.onclick();await new Promise(r=>setTimeout(r,5));
 const dr=card.querySelector('.card-tool-drawer');return {text:dr.textContent,dr}}
function pantry(){return h('details',{id:'r-TI-2009','data-resource-card':''},h('summary',{},h('b',{},'Valley Food Pantry'),' · ',h('a',{href:'tel:+16075551234'},'607-555-1234')),h('div',{class:'lrowbody'},h('p',{},'123 Main St, Waverly'),h('p',{},'Hours: Tue 4–6 PM, Thu 10 AM–noon'),h('p',{},h('a',{href:'tel:+16075551234'},'607-555-1234')),h('p',{},'Food pantry for Tioga residents.')))}
(async()=>{
 let r=await run(pantry(),()=>Promise.reject(new Error('offline')));
 ok(!/temporarily unavailable/i.test(r.text||''),'offline: no dead-end message');ok(/Before you call Valley Food Pantry/.test(r.text||''),'offline: checklist title '+r.err);
 ok(/Call 607-555-1234/.test(r.text),'offline: card call link');ok(r.dr.querySelectorAll('a[href^="tel:"]').length===1,'offline: one call link (deduped) '+r.dr.querySelectorAll('a[href^="tel:"]').length);
 ok(/Hours: Tue 4–6 PM, Thu 10 AM–noon/.test(r.text),'offline: hours line from card');ok(/When is food pickup\? Is that different from your office hours\?/.test(r.text),'offline: pantry question');
 ok(/Write down/.test(r.text)&&/Made from this card only/.test(r.text),'offline: write-down + honesty note');
 ok(!/123 Main St/.test(r.text.split('Hours as listed')[1]||''),'address line not shown as hours');
 r=await run(pantry(),()=>Promise.resolve({ok:false,json:()=>Promise.resolve({error:'Writing assistant temporarily unavailable.'})}));
 ok(/Before you call/.test(r.text)&&!/temporarily unavailable/i.test(r.text),'service error -> checklist');
 r=await run(pantry(),()=>Promise.resolve({ok:true,json:()=>Promise.reject(new Error('bad json'))}));ok(/Before you call/.test(r.text),'bad reply -> checklist');
 r=await run(pantry(),()=>Promise.resolve({ok:true,json:()=>Promise.resolve({rewritten:'SCRIPT TEXT'})}));
 ok(/^SCRIPT TEXT/.test(r.text)&&/AI suggestions, not confirmed requirements/.test(r.text)&&!/Before you call/.test(r.text),'helper works -> unchanged behaviour');
 const dss=h('details',{id:'r-TI-1832','data-resource-card':''},h('summary',{},h('b',{},'Tioga County Department of Social Services - Indigent Burial Assistance')),h('div',{class:'lrowbody'},h('p',{},'County DSS pays for burials of indigent residents.')));
 r=await run(dss,()=>Promise.reject(new Error('x')));ok(/No phone number is on this card/.test(r.text),'no phone -> says so, invents none');ok(/Which line or program handles this/.test(r.text),'DSS question');ok(!/Hours as listed/.test(r.text),'no hours invented');
 const clinic=h('div',{class:'card','data-resource-card':''},h('b',{},h('a',{href:'sub/healthcare--primary-care.html#r-JE-1'},'Family Health Clinic')),h('p',{class:'brh80-contact'},h('a',{href:'tel:+13155550000'},'Call 315-555-0000')));
 r=await run(clinic,()=>Promise.reject(new Error('x')),'https://jefferson.resourcehubs.org/search.html?q=clinic');ok(/Are you taking new patients\? Do you have a sliding fee scale\?/.test(r.text),'clinic question on search card');
 ok(!/\b(911|988|741741)\b/.test(src.slice(src.indexOf('/*r70*/'),src.indexOf('/*r70*/')+4000)),'no crisis numbers in fallback');
 console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0)})();
