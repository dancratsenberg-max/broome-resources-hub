// test_r85.js <packet> — Access settings carry between homepage-style and shelf-style pages, and onto pages with no Access panel
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const full=fs.readFileSync(path.join(P,'01_shared/assets/signin-bar.js'),'utf8'),t1=fs.readFileSync(path.join(P,'03_check/sq-t1-signin-bar.js'),'utf8');
const BR=full.slice(full.indexOf(';/*r85 acc-bridge*/'));
const SHELF=fs.readFileSync(path.join(P,'03_check/live-dec14/shelf-a11y-inline.js'),'utf8');
const SHELL=fs.readFileSync(path.join(P,'03_check/live-dec14/shell-access-part.js'),'utf8');
function mkStore(init,throws){const m=new Map(Object.entries(init||{}));return {m,getItem:k=>{if(throws)throw new Error('x');return m.has(k)?m.get(k):null},setItem:(k,v)=>{if(throws)throw new Error('x');m.set(k,String(v))}}}
function page(kind,ls){const T=[];const els={};const cls=new Set();const head=[];
 const box=id=>({id,checked:false,L:[],addEventListener(t,f){if(t==='change')this.L.push(f)},dispatchEvent(e){this.L.forEach(f=>f.call(this,e));return true}});
 if(kind!=='bare')['bigText','smallText','hiContrast','nightView','calmMotion'].forEach(i=>els[i]=box(i));
 const document={getElementById:i=>els[i]||(i==='calmStyle'?(head.find(h=>h.id==='calmStyle')||null):null),body:{style:{}},head:{appendChild:x=>head.push(x)},createElement:t=>({tag:t,id:'',textContent:'',remove(){const k=head.indexOf(this);if(k>=0)head.splice(k,1)}}),
  documentElement:{classList:{toggle:(c,on)=>{on?cls.add(c):cls.delete(c)},remove:c=>cls.delete(c)}}};
 const ctx={document,localStorage:ls,setTimeout:f=>T.push(f),Event:function(t){this.type=t},JSON,Object,String,Array,window:{},console,alert(){}};
 vm.createContext(ctx);
 if(kind==='shelf')vm.runInContext(SHELF,ctx);
 if(kind==='shell')vm.runInContext("var store=function(k,v){if(v===undefined){try{return JSON.parse(localStorage.getItem(k))}catch(_){return null}}try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};var $=function(s){return null};"+SHELL,ctx);
 vm.runInContext(BR,ctx);
 const flush=()=>{while(T.length)T.shift()()};flush();
 return {els,cls,head,body:document.body,flush,toggle(id){els[id].checked=!els[id].checked;els[id].dispatchEvent({type:'change'});flush()}}}
const J=(ls,k)=>JSON.parse(ls.getItem(k)||'null');
let ls,p;
// 1 Maxine: Bigger text on home (pre-bridge data only in brh-acc) -> shelf carries
ls=mkStore({'brh-acc':JSON.stringify({big:true})});p=page('shelf',ls);ok(p.body.style.fontSize==='125%'&&p.els.bigText.checked,'home Bigger text carries to shelf');ok(J(ls,'brh_a11y').big===true&&J(ls,'brh-acc').big===true,'both keys now agree');
// 2 Plainer colors on shelf (only brh_a11y) -> homepage
ls=mkStore({'brh_a11y':JSON.stringify({plain:true})});p=page('shell',ls);ok(p.cls.has('a-plain')&&p.els.hiContrast.checked,'shelf Plainer colors carries to homepage');ok(J(ls,'brh-acc').plain===true,'stored for homepage');
// 3 full round trip after the bridge is live: set on home, read on shelf, turn off on shelf, home follows
ls=mkStore({});p=page('shell',ls);p.toggle('bigText');ok(p.cls.has('a-big')&&J(ls,'brh_a11y').big===true,'home change mirrored to shelf key');
p=page('shelf',ls);ok(p.body.style.fontSize==='125%','shelf shows it');p.toggle('bigText');ok(J(ls,'brh-acc').big===false&&J(ls,'brh_a11y').big===false,'turning off on shelf mirrored');
p=page('shell',ls);ok(!p.cls.has('a-big')&&!p.els.bigText.checked,'homepage follows the turn-off');
p.toggle('hiContrast');p.toggle('calmMotion');p=page('shelf',ls);ok(/grayscale/.test(p.body.style.filter)&&p.head.some(h=>h.id==='calmStyle'),'plain + calm carry to shelf');
// 4 page with no Access panel (weather, bus planner, Before You Go, events)
ls=mkStore({'brh-acc':JSON.stringify({big:true,plain:true,calm:true})});p=page('bare',ls);ok(p.body.style.fontSize==='125%'&&/grayscale/.test(p.body.style.filter)&&p.head.some(h=>h.id==='calmStyle'),'applied on a page with no Access panel');
ls=mkStore({'brh_a11y':JSON.stringify({small:true,night:true})});p=page('bare',ls);ok(p.body.style.fontSize==='87.5%'&&/brightness/.test(p.body.style.filter),'smaller + night on bare page');
// 5 nothing saved -> nothing happens
ls=mkStore({});for(const k of ['shelf','shell','bare']){p=page(k,ls);ok(!p.body.style.fontSize&&!p.body.style.filter&&!p.head.length,k+': nothing saved, nothing changed')}ok(ls.m.size===(ls.m.has('brh_a11y')?1:0),'no keys invented (shelf page writes its own as before)');
// 6 pre-bridge conflict big vs small -> homepage choice wins, never both
ls=mkStore({'brh-acc':JSON.stringify({big:true}),'brh_a11y':JSON.stringify({small:true,plain:true})});p=page('shelf',ls);ok(p.els.bigText.checked&&!p.els.smallText.checked&&p.els.hiContrast.checked,'conflict: big wins, plain kept');ok(J(ls,'brh-acc').small===false&&J(ls,'brh_a11y').small===false,'small cleared in both');
// 7 after sync stamp, a divergence resolves to brh-acc (turn-offs on home carry)
ls=mkStore({'brh-acc':JSON.stringify({big:false}),'brh_a11y':JSON.stringify({big:true}),'brh_acc_sync':'1'});p=page('shelf',ls);ok(!p.els.bigText.checked&&p.body.style.fontSize==='','stamped: homepage turn-off wins');
// 8 storage blocked
let threw=false;try{page('shelf',mkStore({},true));page('bare',mkStore({},true));page('shell',mkStore({},true))}catch(e){threw=true}ok(!threw,'storage blocked: no errors');
// 9 file
ok(full.startsWith(t1.replace(/\n+$/,''))&&full.split('/*r85 acc-bridge*/').length===2,'signin-bar.js = SQ-T1 file + bridge, once');
ok(!/location\.replace|weather\.com|988|741741|911/.test(BR),'bridge touches no Quick Exit or crisis');
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);
