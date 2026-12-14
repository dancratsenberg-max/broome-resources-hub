// test_r71.js <packet> <toolspots dir> <okpics.json> <SQ-M5 02_files folder>
const fs=require('fs'),path=require('path');const P=process.argv[2];const {El,h}=require(path.join(P,'tools/minidom.js'));let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
// ---- 1 sign-in bar
async function bar(user,page){const sbs=fs.readFileSync(path.join(P,'01_shared/assets/signin-bar.js'),'utf8');
 const shell=h('div',{class:'sh-btns'},h('button',{id:'speakBtn'},'Speak'),h('a',{class:'brhg-pill sh-support',href:'/support.html'},'Support the Hub'),h('button',{id:'brh-quick-exit'},'Quick Exit'));
 const tr=h('div',{class:'tr-top'},h('a',{class:'sup brhg-pill',href:'/support.html'},'Support the Hub'),h('button',{class:'qx',id:'qx'},'Quick Exit'));
 const body=h('body',{},page==='topic'?shell:h('div',{}),page==='topic'?tr:h('div',{}));
 global.document={body,readyState:'complete',head:new El('head'),createElement:t=>new El(t),getElementById:id=>body.querySelector('#'+id),querySelector:s=>body.querySelector(s),querySelectorAll:s=>body.querySelectorAll(s),addEventListener(){}};
 global.location={pathname:page==='topic'?'/topics/medication-and-coverage.html':'/sub/x.html'};global.window=global;
 global.fetch=(u)=>Promise.resolve({ok:!!user,json:()=>Promise.resolve({user})});eval(sbs);await new Promise(r=>setTimeout(r,10));return body}
(async()=>{
 for(const u of [null,{username:'Dan'}]){for(const page of ['topic','plain']){const b=await bar(u,page);const ab=b.querySelector('#brh-acctbar');ok(!!ab,page+': bar built');if(!ab)continue;
  const [L,R]=ab.children;const lt=L.textContent,rt=R.textContent;
  ok(u?/Dan/.test(lt)&&/Sign out/.test(lt):/Sign in/.test(lt),page+' '+(u?'user':'anon')+': account on the LEFT: '+lt);
  ok(/Support the Hub/.test(rt)&&!/Sign in|Sign out|Dan/.test(rt),page+': Support alone on the RIGHT: '+rt);
  ok(b.querySelectorAll('a[href="/support.html"]').length===1,page+': exactly one Support link ('+b.querySelectorAll('a[href="/support.html"]').length+')');
  if(page==='topic'){ok(!!b.querySelector('#brh-quick-exit')&&!!b.querySelector('#qx'),'Quick Exit buttons untouched');ok(!/Home/.test(lt),'no extra Home pill when the shell has its own controls')}
  else ok(/Home/.test(lt),'plain page keeps its Home pill on the left');
  if(u)ok(!!b.querySelector('#brh-signout'),'Sign out button present');}}
 // ---- 2 tools rail pictures
 const hd=fs.readFileSync(path.join(P,'01_shared/assets/hub-data.js'),'utf8');const pics=JSON.parse(hd.match(/var TOOLPIC71=(\{.*?\});\/\*r71\*\//)[1]);
 const okp=new Set(JSON.parse(fs.readFileSync(process.argv[4],'utf8')));
 for(const [k,v] of Object.entries(pics))ok(okp.has(v),'picture exists on all 3 Hubs: '+v);
 const i=hd.indexOf('function enrich(d,slug){');let dpt=0,j=i;for(;j<hd.length;j++){if(hd[j]==='{')dpt++;else if(hd[j]==='}'){dpt--;if(dpt===0)break}}
 const dt=hd.match(/var DEFAULT_TOOLS=(\[[\s\S]*?\]);/)[1];
 for(const c of ['broome','tioga','jefferson']){const spots=JSON.parse(fs.readFileSync(path.join(process.argv[3],c+'-tool-spots.json'),'utf8'));
  for(const slug of Object.keys(spots).concat(['no-such-topic'])){
   const DEFAULT_TOOLS=eval(dt),TOOLPIC71=pics,ROOT='';const j0=(u)=>Promise.resolve(/tool-spots/.test(u)?spots:null);
   const enrich=eval('(function(j){return '+hd.slice(i,j+1)+'})')(j0);const d={category:{tools:DEFAULT_TOOLS,situations:[{t:'x'}]},shelves:[]};
   const out=await enrich(d,slug);const T=(out||d).category.tools;ok(T.length>0&&T.every(t=>t.img&&okp.has(t.img)),c+' '+slug+': every rail tool has a picture '+JSON.stringify(T.filter(t=>!t.img).map(t=>t.t)));}}
 // ---- 3 topic pages
 const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};const cr=(a,b)=>{const A=lum(a),B=lum(b);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05)};
 const mix=(fg,a,bg)=>fg.map((x,k)=>Math.round(a*x+(1-a)*bg[k]));
 for(const bg of [[255,255,255],[217,199,163],[1,42,170]]){const p=mix([1,30,120],.78,bg);ok(cr([255,243,220],p)>=4.5,'box text contrast >=4.5 over '+bg+': '+cr([255,243,220],p).toFixed(2));ok(cr([246,220,168],p)>=4.5,'box link contrast >=4.5 over '+bg+': '+cr([246,220,168],p).toFixed(2));ok(cr([207,230,251],p)>=4.5,'ext note contrast over '+bg)}
 for(const c of ['broome','tioga','jefferson']){const d=path.join(P,'02_files',c,'topics');for(const f of fs.readdirSync(d)){const s=fs.readFileSync(path.join(d,f),'utf8');const o=fs.readFileSync(path.join(process.argv[5]||path.join(P,'03_check/r67'),c,'topics',f),'utf8');
  const m=s.match(/<style id="topic-r71">[\s\S]*?<\/style>/);ok(m&&s.split('topic-r71').length===2,c+' '+f+': one r71 style');if(!m)continue;ok(s.replace(m[0],'')===o,c+' '+f+': rest of page = SQ-M5 (r67) file');
  ok(s.indexOf(m[0])<s.search(/<\/head>/i),c+' '+f+': in head');ok(!/brh-quick-exit|#qx|\.qx/.test(m[0]),c+' '+f+': style never touches Quick Exit');}}
 console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,12)}));process.exit(F.length?1:0)})();
