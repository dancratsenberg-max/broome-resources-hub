// test_r76.js <packet> <listings dir> : Before You Go list choice for every listing on all 3 Hubs
const fs=require('fs'),path=require('path');const P=process.argv[2],LD=process.argv[3];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const load=f=>{global.window={};eval(fs.readFileSync(f,'utf8'));return window.SIXCFG};
const NEW=load(path.join(P,'01_shared/apps/tools/six-config.js')),OLD=load(path.join(P,'03_check/live-dec14/shared/apps/tools/six-config.js'));
const pick=(C,sub,lane)=>{const hay=(sub+' '+lane).toLowerCase();for(const g of C.byg)if(g.keys.some(k=>hay.indexOf(k)>=0))return g.items;return C.bygGeneric};
ok(JSON.stringify(Object.keys(NEW))===JSON.stringify(Object.keys(OLD)),'same config keys');
for(const k of Object.keys(OLD))if(k!=='byg')ok(JSON.stringify(NEW[k])===JSON.stringify(OLD[k]),'unchanged config: '+k);
let changed=0,total=0;
for(const c of ['broome','tioga','jefferson']){const L=JSON.parse(fs.readFileSync(path.join(LD,c+'-listings.json'),'utf8'));
 for(const x of L){total++;const sub=x.sub||'',lane=x.lane||'',hay=(sub+' '+lane).toLowerCase();const it=pick(NEW,sub,lane).join(' | ');if(it!==pick(OLD,sub,lane).join(' | '))changed++;
  if(/shelter|domestic violence|hotline|crisis/.test(hay))ok(/^Call first\. You do not need papers/.test(it),c+' '+x.id+': safety/shelter card says call first ('+sub+')');
  ok(!/Social Security card|proof of income/i.test(it),c+' '+x.id+': no SS-card / income demand');
  if(/librar/.test(hay))ok(!/resume|insurance/i.test(it),c+' '+x.id+': library gets no resume/insurance line');
  if(/career|employment/.test(lane.toLowerCase())&&!/shelter|domestic|hotline|crisis|librar|child ?care|daycare|preschool/.test(hay))ok(!/insurance/i.test(it),c+' '+x.id+': job card gets no insurance line');}}
for(const c of ['broome','tioga','jefferson']){const s=fs.readFileSync(path.join(P,'02_files',c,'apps/tools/before-you-go.html'),'utf8'),o=fs.readFileSync(path.join(P,'03_check/live-dec14',c,'apps/tools/before-you-go.html'),'utf8');
 ok(/general tips, not this place\\u2019s own list\. Call ahead to confirm what they need\./.test(s),c+': page says general tips');ok(s.replace(/\+': general tips[^']*'\/\*r76\*\//,"+': what to bring, what to ask, what to check.'")===o,c+': rest of page unchanged');
 for(const sc of s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)){try{new Function(sc[1])}catch(e){ok(false,c+' parse '+e.message)}}}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,10),listings:total,lists_changed:changed}));process.exit(F.length?1:0);
