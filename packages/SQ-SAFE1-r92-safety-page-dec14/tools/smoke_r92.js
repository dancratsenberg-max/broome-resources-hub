// smoke_r92.js <packet dir>: runs the page's own card(), results(), renderStats() and renderShelves() with SR92 on each county's live Safety data.
const fs=require('fs'),path=require('path'),vm=require('vm');const P=process.argv[2];let n=0;const F=[];const ok=(c,m)=>{n++;if(!c)F.push(m)};
function grab(src,name){const i=src.indexOf('function '+name+'(');if(i<0)throw name;let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(!d)break}}return src.slice(i,j+1)}
for(const c of ['broome','tioga','jefferson']){
 const html=fs.readFileSync(path.join(P,'02_files',c,'topics/safety-and-crisis-help.html'),'utf8');
 const r92=html.match(/<script id="safety-r92-js">([\s\S]*?)<\/script>/)[1];const main=html.match(/<script>\n\{\nconst \$=([\s\S]*?)<\/script>/)[0];
 const els={};const $=s=>els[s]||(els[s]={innerHTML:'',textContent:'',value:''});
 const ctx={window:{},console,$,document:{querySelectorAll:()=>[],documentElement:{dataset:{cat:'safety-and-crisis-help'}}},BRHSchedule:{status:()=>({state:'unknown',text:''}),lines:()=>[]},
  st:{q:'',town:'',day:'',tod:'',local:false,phone:false,shelf:'',sort:'rel',openId:null},openShelves:new Set(),DATA:{category:{slug:'safety-and-crisis-help'}},
  esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),hl:s=>String(s??''),terms:q=>q?[q]:[],score:()=>1,when:()=>({}),picHTML:()=>'',fillList:()=>{},wirePics:()=>{},normSch:it=>{it.sch=it.sch||[]},inShelf:{}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(r92,ctx);
 ['card','passes','results','renderStats','renderShelves','shelfItems'].forEach(f=>{let s=grab(main,f);if(f==='renderStats')s=s.replace(/^function renderStats\(\)\{[^;]*?;/,'function renderStats(){const r=results();');vm.runInContext(s,ctx)});
 const SH=JSON.parse(fs.readFileSync(path.join(P,'03_check',c+'-safety-shelves-dec14.json'),'utf8'));
 ctx.SHELVES=SH;ctx.SR92.prep(SH);ctx.ALL=ctx.SR92.uniq(SH.flatMap(s=>s.items));ctx.ALL.forEach(ctx.normSch);
 const r=vm.runInContext('results()',ctx);ok(r.length===ctx.ALL.length,c+': results() lists every card ('+r.length+')');
 ok(/hotline|crisis|24/i.test(r[0].n+' '+r[0].p),c+': first listing is a crisis line: '+r[0].n);
 let faces=0;for(const it of r){const h=vm.runInContext('card',ctx)(it);if(/sr92-face/.test(h)&&/(href="(tel|sms):|sr92-none)/.test(h))faces++;
  ok(!/<button[^>]*>(?:(?!<\/button>)[\s\S])*<a /.test(h),c+' '+it.id+': no link nested inside the card button')}
 ok(faces===r.length,c+': every card face has a call link or where-to-turn line ('+faces+'/'+r.length+')');
 try{vm.runInContext('renderStats()',ctx)}catch(e){ok(false,c+': renderStats '+e.message)}
 const stats=$('#stats').innerHTML;const m=stats.match(/<b>(\d+)<\/b>topics/);vm.runInContext('renderShelves()',ctx);const rail=$('#shelves').innerHTML;
 const rows=(rail.match(/class="shelf/g)||[]).length;ok(m&&+m[1]===rows,c+': stats topics ('+(m&&m[1])+') = rail rows ('+rows+')');
 const sa=SH.find(s=>s.slug==='sexual-assault-support');ctx.st.shelf=sa.no;const rs=vm.runInContext('results()',ctx);ctx.st.shelf='';
 ok(rs.length===sa.items.length&&rs.every(it=>ctx.SR92.inShelf(it,sa.no)),c+': picking Sexual assault support shows all its cards, including ones also on another topic ('+rs.length+')');
 const li=vm.runInContext('shelfItems',ctx)(sa.no);ok(li.length===sa.items.length&&li.every((x,i)=>!i||ctx.SR92.rank(li[i-1],x)<=0),c+': topic list in the rail is urgent first, not A-Z');
 ok(!/We don.t have/.test(rail),c+': rail has no dead end');ok(SH.filter(s=>!s.items.length).every(s=>rail.includes('data-no="'+s.no+'"')),c+': empty topics still listed, with where to turn');
 ok((rail.match(/Where to turn/g)||[]).length===SH.filter(s=>!s.items.length).length,c+': "Where to turn" under each empty topic');
}
console.log(JSON.stringify({checks:n,FAIL:F.length,fails:F.slice(0,10)}));process.exit(F.length?1:0);
