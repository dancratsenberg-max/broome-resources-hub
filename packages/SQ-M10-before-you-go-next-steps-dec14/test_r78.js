// test_r78.js <packet> <SQ-M8 folder>
const fs=require('fs'),path=require('path');const P=process.argv[2],M8=process.argv[3];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
function run(c,search,checked){const s=fs.readFileSync(path.join(P,'02_files',c,'apps/tools/before-you-go.html'),'utf8');
 const code=[...s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(x=>x.indexOf('byg-next')>=0);
 const els={};const el=id=>els[id]||(els[id]={id,innerHTML:'',textContent:'',onclick:null,querySelectorAll:()=>[]});
 const LS={};global.localStorage={getItem:k=>LS[k]||null,setItem:(k,v)=>{LS[k]=v}};global.location={search,href:''};global.URLSearchParams=URLSearchParams;
 global.document={getElementById:el,createElement:()=>({set textContent(v){this._t=v},get innerHTML(){return String(this._t).replace(/&/g,'&amp;').replace(/</g,'&lt;')}}),querySelectorAll:()=>[]};
 global.window={SIXCFG:JSON.parse(fs.readFileSync('/tmp/sixcfg.json','utf8'))};
 eval(code);if(checked!=null){const id=new URLSearchParams(search).get('place');const st={};st[id]={};st[id][checked]=true;LS['brh_byg_v1']=JSON.stringify(st);}
 eval(code);el('byg-next').onclick();return {st:JSON.parse(LS['brh_four_bucket_sorter_v1']),href:global.location.href}}
global.window={};eval(fs.readFileSync(path.join(M8,'01_shared/apps/tools/six-config.js'),'utf8'));fs.writeFileSync('/tmp/sixcfg.json',JSON.stringify(window.SIXCFG));
for(const c of ['broome','tioga','jefferson']){
 const r=run(c,'?place=Valley+Food+Pantry&sub=Food+pantries&lane=Food+Assistance&phone=607-565-8718&addr=1+Main+St&hours=Tue+4-6+PM',0);
 ok(r.st.must.length===1&&r.st.must[0]==='Contact Valley Food Pantry — call 607-565-8718 — 1 Main St — Hours: Tue 4-6 PM',c+': contact line in Must '+JSON.stringify(r.st.must));
 ok(r.st.should.length===4&&r.st.should.every(x=>x.startsWith('Valley Food Pantry: ')),c+': 4 unchecked tips go to Should '+JSON.stringify(r.st.should));
 ok(!r.st.should.some(x=>/Bring photo ID if you have one/.test(x)),c+': checked item left out');
 ok(/needs-wants-musts-shoulds\.html/.test(r.href),c+': goes to Next Steps');
 const s=fs.readFileSync(path.join(P,'02_files',c,'apps/tools/before-you-go.html'),'utf8'),o=fs.readFileSync(path.join(M8,'02_files',c,'apps/tools/before-you-go.html'),'utf8');
 ok(s.split('/*r78*/').length===2&&s.length-o.length<400,c+': small change only');}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F}));process.exit(F.length?1:0);
