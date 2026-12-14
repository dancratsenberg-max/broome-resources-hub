// test_r81.js <packet> — runs each county's new Weather script against stub page + stub network
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
const tick=()=>new Promise(r=>setImmediate(r));
const optsOf=(html,id)=>{const m=html.match(new RegExp('<select[^>]*id="'+id+'"[^>]*>([\\s\\S]*?)</select>'));return [...m[1].matchAll(/<option([^>]*)>([^<]*)<\/option>/g)].map(o=>{const a={};for(const x of o[1].matchAll(/(data-\w+)="([^"]*)"/g))a[x[1]]=x[2];return {text:o[2],a}})};
async function run(c,{saved=null,alertMode='none',fcFail=false,pickAfter=null}={}){
 const html=fs.readFileSync(path.join(P,'02_files',c,'weather.html'),'utf8');
 const i=html.indexOf('<script>\nvar WMO'),j=html.indexOf('</script>',i);const js=html.slice(i+8,j);
 const els={};const el=id=>els[id]||(els[id]={innerHTML:'',textContent:'',id});
 const opts=optsOf(html,'wx-town').map(o=>({text:o.text,getAttribute:k=>o.a[k]==null?null:o.a[k]}));
 const sel=el('wx-town');sel.options=opts;sel.selectedIndex=0;sel.l={};sel.addEventListener=(e,f)=>{sel.l[e]=f};
 const ifr={src:(html.match(/<iframe[^>]+src="([^"]+)"/)||[])[1]};
 const store={};if(saved)store.brh_home_town=saved;const urls=[];
 const fetch=u=>{urls.push(u);if(/open-meteo/.test(u)){if(fcFail)return Promise.reject(new Error('x'));const T=[...Array(30)].map((_,k)=>new Date(Date.now()+k*36e5).toISOString().slice(0,13)+':00');return Promise.resolve({ok:true,json:()=>({current:{temperature_2m:0,relative_humidity_2m:50,apparent_temperature:-3,weather_code:71,wind_speed_10m:10},hourly:{time:T,temperature_2m:T.map(()=>0),weather_code:T.map(()=>71)},daily:{time:['2026-12-14','2026-12-15'],weather_code:[71,3],temperature_2m_max:[1,2],temperature_2m_min:[-5,-4],precipitation_probability_max:[60,null]}})})}
  if(alertMode==='fail')return Promise.reject(new Error('x'));if(alertMode==='500')return Promise.resolve({ok:false,json:()=>({})});
  return Promise.resolve({ok:true,json:()=>({features:alertMode==='one'?[{properties:{event:'Winter Storm Warning',headline:'<b>Heavy snow</b> until Tue',ends:'2026-12-16T18:00:00-05:00'}}]:[]})})};
 const ctx={document:{getElementById:el,querySelector:q=>/rainviewer/.test(q)?ifr:null},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}},fetch,Date,Math,String,Promise,console};
 vm.createContext(ctx);vm.runInContext(js,ctx);for(let k=0;k<5;k++)await tick();
 if(pickAfter!=null){sel.selectedIndex=pickAfter;sel.l.change();for(let k=0;k<5;k++)await tick()}
 return {els,urls,store,ifr,opts,html}}
(async()=>{for(const c of ['broome','tioga','jefferson']){
 const home=fs.readFileSync(path.join(P,'03_check/live-dec14',c,'index.html'),'utf8');const live=fs.readFileSync(path.join(P,'03_check/live-dec14',c,'weather.html'),'utf8');
 const H=optsOf(home,'home-town-select');
 let r=await run(c);
 ok(JSON.stringify(r.opts.map(o=>[o.text,o.getAttribute('data-lat'),o.getAttribute('data-lon')]))===JSON.stringify(H.map(o=>[o.text,o.a['data-lat'],o.a['data-lon']])),c+': town list = homepage list');
 const seat=H[0];ok(r.urls.length===2&&r.urls.every(u=>u.includes(seat.a['data-lat'])&&u.includes(seat.a['data-lon'])),c+': default uses '+seat.a['data-name']+' point: '+r.urls.join(' '));
 ok(/Showing .+ · checked \d/.test(r.els['wx-for'].textContent),c+': says town + time: '+r.els['wx-for'].textContent);
 ok(/No active National Weather Service alerts for /.test(r.els.alerts.innerHTML),c+': zero alerts stated');
 ok(/°F/.test(r.els.now.innerHTML),c+': forecast renders');
 const t2=H[2];r=await run(c,{saved:t2.text,alertMode:'one'});
 ok(r.urls.every(u=>u.includes(t2.a['data-lat'])&&u.includes(t2.a['data-lon'])),c+': saved homepage town '+t2.text+' carried');
 ok(r.els['wx-for'].textContent.startsWith('Showing '+t2.text),c+': names saved town');
 ok(/Winter Storm Warning/.test(r.els.alerts.innerHTML)&&!/<b>Heavy/.test(r.els.alerts.innerHTML)&&/&lt;b&gt;Heavy/.test(r.els.alerts.innerHTML),c+': alert shown, escaped');
 ok(r.ifr.src.includes('loc='+t2.a['data-lat']+','+t2.a['data-lon']+',8&'),c+': radar follows town: '+r.ifr.src.slice(0,80));
 const t3=H[H.length-1];r=await run(c,{pickAfter:H.length-1});
 ok(r.store.brh_home_town===t3.text,c+': pick saves for homepage');ok(r.urls.length===4&&r.urls.slice(2).every(u=>u.includes(t3.a['data-lat'])),c+': pick refetches '+t3.text);
 r=await run(c,{alertMode:'fail'});ok(/Weather alerts did not load/.test(r.els.alerts.innerHTML)&&/MapClick\.php\?lat=/.test(r.els.alerts.innerHTML),c+': alert failure stated with NWS point link');
 r=await run(c,{alertMode:'500'});ok(/did not load/.test(r.els.alerts.innerHTML),c+': HTTP error treated as failure');
 r=await run(c,{fcFail:true});ok(/did not answer/.test(r.els.now.innerHTML)&&/MapClick/.test(r.els.now.innerHTML)&&!/weather\.gov\/bgm/.test(r.els.now.innerHTML),c+': forecast failure uses point link, not fixed office');
 r=await run(c,{saved:'Nowhere Town'});ok(r.urls[0].includes(seat.a['data-lat']),c+': unknown saved town falls back to county');
 const nw=r.html;const qe=s=>(s.match(/<button[^>]*id="brh-quick-exit"[^>]*>[^<]*<\/button>/)||[''])[0];ok(qe(nw)===qe(live)&&qe(live),c+': Quick Exit unchanged');
 ok(!/988|741741|911/.test(nw.replace(live,''))&&(nw.match(/988|741741/g)||[]).length===(live.match(/988|741741/g)||[]).length,c+': no crisis numbers added');
 ok(nw.split('/*r81*/').length===2,c+': one patch');}
 console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0)})();
