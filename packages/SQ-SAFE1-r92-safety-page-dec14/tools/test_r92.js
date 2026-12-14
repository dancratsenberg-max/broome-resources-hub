// test_r92.js <packet dir> <T1 02_files dir>
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2],BASE=process.argv[3];
let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};const CO=['broome','tioga','jefferson'];
const CRISIS=['crisis-lines','mobile-crisis','domestic-violence-services','sexual-assault-support','victim-advocacy','poison-control'];
const hd=fs.readFileSync(path.join(BASE,'..','01_shared/assets/hub-data.js'),'utf8');
const DT=eval(hd.match(/var DEFAULT_TOOLS=(\[[\s\S]*?\]);/)[1]);const PICS=JSON.parse(hd.match(/var TOOLPIC71=(\{.*?\});\/\*r71\*\//)[1]);
const toolIds={};const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const cr=(a,b)=>{const A=lum(a),B=lum(b);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05)};const mix=(fg,a,bg)=>fg.map((x,k)=>Math.round(a*x+(1-a)*bg[k]));
for(const c of CO){
 const html=fs.readFileSync(path.join(P,'02_files',c,'topics/safety-and-crisis-help.html'),'utf8');const base=fs.readFileSync(path.join(BASE,c,'topics/safety-and-crisis-help.html'),'utf8');
 // ---- page markup
 const st=html.match(/<section class="sr92-strip"[\s\S]*?<\/section>/);ok(st&&html.split('class="sr92-strip"').length===2,c+': one call strip');
 ok(html.indexOf('<!-- /BRH SHELL TOP -->\n<!-- r92')>0,c+': strip sits right under the shell, above the header');
 ok(html.indexOf('class="sh-skip"')<html.indexOf('<section class="sr92-strip"'),c+': skip-to-content stays first');
 for(const h of ['tel:911','tel:988','sms:988','sms:741741?body=HOME','tel:211'])ok(st&&st[0].includes('href="'+h+'"'),c+': strip has '+h);
 for(const h of ['tel:911','tel:988','sms:988','741741'])ok(html.split(h).length===st[0].split(h).length,c+': '+h+' only in the strip');
 ok(!/We don\\'t have (them|these) yet/.test(html),c+': no "We don\'t have them yet" dead end left');
 for(const id of ['brh-quick-exit','qx']){const re=new RegExp('<button[^>]*id="'+id+'"[^>]*>[^<]*<\/button>');const a=html.match(re),b=base.match(re);ok(a&&b&&a[0]===b[0],c+': Quick Exit #'+id+' untouched')}
 for(const s of ['urgent66.js','mylist-store.js','page-translate.js','signin-bar.js','hub-data.js'])ok(html.split(s).length===base.split(s).length,c+': '+s+' references unchanged');
 ok(/id="sform"[\s\S]*?sr92-go[\s\S]*?sr92-ask[\s\S]*?<\/form>/.test(html),c+': Search then Ask inside the search box');
 ok(/#guide,#mic,#scope\{display:none!important\}/.test(html),c+': Before-you-go banner, second Speak and scope dropdown hidden');
 ok(html.includes('class="sr92-how"'),c+': one plain line explains Search vs Ask');
 ok(html.split('Tell us what’s missing').length>=2,c+': Tell us what’s missing button');
 // inline scripts parse
 const scripts=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
 scripts.forEach((s,i)=>{try{new vm.Script(s)}catch(e){ok(false,c+': inline script '+i+' does not parse: '+e.message)}});
 // ---- logic, run on this county's live Safety data
 const js=html.match(/<script id="safety-r92-js">([\s\S]*?)<\/script>/)[1];const win={};vm.runInNewContext(js.replace(/^window\./gm,'win.'),{win,window:win});const R=win.SR92,CFG=win.SR92CFG;
 const SH=JSON.parse(fs.readFileSync(path.join(P,'03_check',c+'-safety-shelves-dec14.json'),'utf8'));const M=JSON.parse(fs.readFileSync(path.join(P,'03_check',c+'-safety-master-phones.json'),'utf8'));
 const orig={};SH.forEach(s=>s.items.forEach(it=>orig[it.id]=it));
 R.prep(SH);const ALL=R.uniq(SH.flatMap(s=>s.items));
 ok(SH.map(s=>s.slug).filter(x=>x!=='unsorted').join()===CFG.order.filter(x=>SH.some(s=>s.slug===x)).join(),c+': topics in urgent order '+SH.map(s=>s.slug).join());
 ok(!SH.some((s,i)=>s.slug==='unsorted'&&i!==SH.length-1),c+': "More in this section" last');
 ok(R.topicCount(SH)===SH.length,c+': topic count = rows in the rail ('+SH.length+')');
 (CFG.hide||[]).forEach(h=>ok(!ALL.some(it=>it.id===h.id),c+': hidden '+h.id));
 (CFG.merge||[]).forEach(g=>{const k=ALL.find(it=>it.id===g.keep);ok(k&&k._also&&k._also.length===g.also.filter(x=>orig[x]).length,c+': '+g.keep+' keeps the others listed inside');g.also.forEach(x=>ok(!ALL.some(it=>it.id===x),c+': '+x+' folded in'))});
 const pois=SH.find(s=>s.slug==='poison-control');ok(pois&&pois.items.length&&R.faceCall(pois.items[0]).includes('href="tel:+18002221222"'),c+': Poison Control 1-800-222-1222 first on its topic');
 let telsAll=[];const allowed=new Set();
 Object.values(CFG.fix||{}).concat((CFG.add||[]).map(a=>a.item)).forEach(f=>R.nums(f.p||'').forEach(x=>allowed.add(x.tel)));Object.values(CFG.routes||{}).forEach(h=>[...h.matchAll(/tel:(\+1\d{10})/g)].forEach(m=>allowed.add(m[1])));
 for(const s of SH){for(const it of s.items){const f=R.faceCall(it);const tels=[...f.matchAll(/href="(tel|sms):([^"]+)"/g)].map(m=>m[2]);telsAll=telsAll.concat(tels);
  ok(tels.length>0||f.includes('sr92-none'),c+' '+it.id+': call link or a where-to-turn line on the card face');
  tels.forEach(t=>ok(/^\+1\d{10}$/.test(t),c+' '+it.id+': dialable '+t));
  const own=new Set();[orig[it.id]].concat((it._also||[]).map(x=>orig[x.id])).filter(Boolean).forEach(o=>{R.nums(o.p).forEach(x=>own.add(x.tel));const m=M[o.id.slice(2)];if(m)R.nums(m.phone).forEach(x=>own.add(x.tel))});
  tels.forEach(t=>ok(own.has(t)||allowed.has(t),c+' '+it.id+': '+t+' comes from this county\'s own record or a sourced fix'));
  ok(!/377 Robinson/i.test(it.a||'')||!/cvac|crime victims/i.test(it.n+(it.s||'')),c+' '+it.id+': no old 377 Robinson address');
  ok(!f.includes('tel:+16077258196'),c+' '+it.id+': CVAC text line is never shown as a call')}}
 const sa=SH.find(s=>s.slug==='sexual-assault-support');const want={broome:['r-P-070','r-P-25834','r-P-767','r-P-1752'],tioga:['r-TI-1162','r-TI-3550'],jefferson:['r-JE-3127','r-JE-9399']}[c];
 ok(sa&&want.every(id=>sa.items.some(it=>it.id===id)),c+': Sexual assault support carries the county doors ('+(sa&&sa.items.length)+')');
 ok(SH.flatMap(s=>s.items).filter(it=>it._xsh).every(it=>R.inShelf(it,it.sh)&&it._xsh.every(no=>R.inShelf(it,no))),c+': a record shown on two topics stays one record');
 const ord0=ALL.slice().sort(R.rank);ok(!/fort drum|sharp|dod|military|campus|university/i.test(ord0[0].n),c+': civilian help first, not a military/campus-only line ('+ord0[0].n+')');
 ALL.filter(it=>/\b(training|course|donation|speakers bureau|impact panel|fire department|search and rescue|community education)\b/i.test(it.n)).forEach(it=>ok(R.tier(it)===3,c+' '+it.id+': routine listing sits below urgent help'));
 const ems=SH.find(s=>s.slug==='emergency-medical-services');(ems?ems.items:[]).forEach(it=>ok(/call 911/i.test(R.faceCall(it)),c+' '+it.id+': ambulance card says call 911 in an emergency'));
 if(c==='broome'){for(const id of ['r-P-070','r-P-919']){const it=ALL.find(x=>x.id===id);ok(it&&/^71 Robinson Street/.test(it.a),c+': '+id+' shows 71 Robinson')}
  const cv=ALL.filter(it=>R.faceCall(it).includes('sms:+16077258196'));ok(cv.length>=2&&cv.every(it=>/next business day/.test(R.faceCall(it))),c+': CVAC text line labeled next business day ('+cv.length+' cards)');
  ok(R.emptyBody({slug:'sexual-assault-support'}).includes('tel:+16077224256'),c+': Sexual assault topic routes to CVAC 24-hour line')}
 else ok(!html.includes('722-4256'),c+': no Broome CVAC number on this Hub');
 for(const s of SH.filter(s=>!s.items.length)){const b=R.emptyBody(s);ok(/sr92-route/.test(b)&&/Tell us what/.test(b)&&/(tel:|#sr92-strip|top of this page)/.test(b),c+': '+s.slug+' routes instead of a dead end')}
 // urgent first: no-query order by tier
 const ord=ALL.slice().sort(R.rank);let mono=true;for(let i=1;i<ord.length;i++)if(R.tier(ord[i])<R.tier(ord[i-1]))mono=false;ok(mono&&R.tier(ord[0])===0,c+': all-listings order is urgent first (first: '+ord[0].n+')');
 ok(ord.slice(0,5).every(it=>R.faceCall(it).includes('tel:')),c+': first five listings all have a call button');
 const names={};ALL.forEach(it=>{const k=it.sh+'|'+String(it.n).toLowerCase();names[k]=(names[k]||0)+1});ok(!Object.values(names).some(v=>v>1),c+': no two cards with the same name on one topic '+JSON.stringify(Object.entries(names).filter(e=>e[1]>1)));
 const crisisNo=R.uniq(SH.filter(s=>CRISIS.includes(s.slug)).flatMap(s=>s.items)).filter(it=>!R.faceCall(it).includes('tel:'));
 console.error(c+' crisis cards with no number on file (routed to the strip): '+crisisNo.map(it=>it.id+' '+it.n).join(' | '));
 // tools rail
 const spots=JSON.parse(fs.readFileSync(path.join(P,'03_check',c+'-tool-spots.json'),'utf8'))['safety-and-crisis-help']||[];const seen={},t0=[];spots.forEach((x,i)=>{if(!seen[x.link]){seen[x.link]=1;t0.push({id:'map'+i,t:x.t,d:x.d,link:x.link})}});DT.forEach(x=>{if(t0.length<6&&!seen[x.link||x.id]){seen[x.link||x.id]=1;t0.push(Object.assign({},x))}});t0.forEach(x=>{if(!x.img&&PICS[x.link||('#'+x.id)])x.img=PICS[x.link||('#'+x.id)]});
 const TT=R.tools(t0);ok(TT[0].id==='urgent92'&&TT[0].link==='/situations/index.html#urgent-needs'&&!/red urgent lane|Find My Situation/.test(TT[0].d),c+': urgent tool first, plain words');ok(TT.some(t=>t.id==='before')&&TT.length<=6&&TT.every(t=>t.img),c+': Before you go in the rail, 6 tools max, all with pictures');toolIds[c]=TT.map(t=>t.id).join();
}
ok(toolIds.broome===toolIds.tioga&&toolIds.tioga===toolIds.jefferson,'tools rail the same on all three Hubs: '+JSON.stringify(toolIds));
for(const bg of [[255,255,255],[217,199,163],[1,42,170],[0,0,0]]){const card=mix([1,24,96],.88,bg),box=mix([1,24,96],.86,bg),rail=mix([1,24,96],.84,bg);
 [[[255,243,220],card,'card text'],[[220,230,242],card,'card meta'],[[246,220,168],card,'card topic name'],[[255,243,220],box,'crumb/stats/Spanish line'],[[246,220,168],box,'stats labels / links'],[[255,243,220],rail,'rail text'],[[246,220,168],rail,'rail links']].forEach(([f,b,w])=>ok(cr(f,b)>=4.5,w+' contrast '+cr(f,b).toFixed(2)+' over '+bg))}
[[[17,17,17],mix([255,250,240],.95,[1,42,170]),'black title on light backing'],[[92,10,21],[255,255,255],'strip button'],[[59,18,24],[255,255,255],'strip small text'],[[255,255,255],[122,15,29],'strip heading'],[[16,39,70],[241,214,162],'call button'],[[74,85,99],[255,250,240],'search placeholder'],[[255,243,220],mix([16,39,70],.82,[255,255,255]),'demoted sign-in on white'],[[255,243,220],mix([16,39,70],.82,[1,42,170]),'demoted sign-in on blue']].forEach(([f,b,w])=>ok(cr(f,b)>=4.5,w+' contrast '+cr(f,b).toFixed(2)));
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,15)}));process.exit(F.length?1:0);
