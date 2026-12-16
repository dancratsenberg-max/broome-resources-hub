// The desk's review page, served at /desk. Plain HTML so it runs anywhere.
// The desk key is kept in this browser tab only (sessionStorage), never in the page.
export const DESK_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Event feed — desk review</title>
<style>
:root{--navy:#102746;--blue:#0038bb;--cream:#fff3dc;--gold:#f1d6a2;--ok:#1d6b3a;--no:#8a1c1c}
*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui,Segoe UI,Arial,sans-serif;background:var(--navy);color:#fff}
header{padding:18px 20px;border-bottom:1px solid #ffffff22}h1{margin:0;font-size:22px}h2{font-size:18px;margin:22px 0 10px}
main{max-width:1100px;margin:0 auto;padding:10px 20px 60px}
.pill,button,select,input,textarea{font:inherit;border-radius:9999px;border:1px solid #ffffff44;background:#012aaa;color:#fff;padding:8px 14px}
textarea{border-radius:16px;width:100%;min-height:70px}input,select{background:#0b1f3d}
button{cursor:pointer}button.ok{background:var(--ok)}button.no{background:var(--no)}button.ghost{background:transparent}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.card{background:#ffffff10;border:1px solid #ffffff22;border-radius:18px;padding:14px 16px;margin:10px 0}
.card h3{margin:0 0 4px;font-size:17px}.meta{color:var(--gold);font-size:14px}.warn{background:#7a5200;border-radius:12px;padding:6px 10px;margin:8px 0;font-size:14px}
.lead{background:#5b2a86}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px}
label{font-size:13px;color:var(--gold);display:block}label input,label select{width:100%;margin-top:3px}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:6px;border-bottom:1px solid #ffffff22;text-align:left;vertical-align:top}
.msg{min-height:1.4em;color:var(--gold)}a{color:var(--gold)}.hide{display:none}
</style></head><body>
<header><h1>Event feed — desk review</h1><div>Nothing shows on the public calendar until it is approved here.</div></header>
<main>
<section id="login" class="card"><div class="bar">
  <input id="key" type="password" placeholder="Desk key" autocomplete="off">
  <input id="who" placeholder="Your name" maxlength="40">
  <button id="go">Open the queue</button></div><div class="msg" id="lmsg"></div></section>
<div id="app" class="hide">
  <div class="bar">
    <select id="status"><option value="pending">Waiting for a check</option><option value="approved">Approved (public)</option><option value="rejected">Turned down</option><option value="expired">Past</option><option value="all">Everything</option></select>
    <select id="source"><option value="">All sources</option></select>
    <button id="reload" class="ghost">Refresh</button><button id="runnow" class="ghost">Fetch sources now</button>
    <span class="msg" id="msg"></span>
  </div>
  <h2>Queue</h2><div id="queue"></div>
  <h2>Enter a flyer or lead by hand</h2>
  <form id="flyer" class="card">
    <div class="grid">
      <label>Event name<input name="title" required maxlength="160"></label>
      <label>Date<input name="date" type="date"></label>
      <label>Ends (multi-day)<input name="end_date" type="date"></label>
      <label>Starts<input name="start" type="time"></label>
      <label>Ends at<input name="end" type="time"></label>
      <label>County<select name="county"><option>broome</option><option>tioga</option><option>jefferson</option></select></label>
      <label>Town<input name="town"></label>
      <label>Place / address<input name="loc"></label>
      <label>Free?<select name="free"><option value="">Not sure</option><option value="1">Free</option><option value="0">Costs money</option></select></label>
      <label>Topic<select name="topic"><option value="">Guess for me</option><option>festive</option><option>shows</option><option>family</option><option>library</option><option>sports</option><option>meals</option><option>faith</option><option>history</option><option>seniors</option><option>veterans</option><option>civic</option><option>volunteer</option></select></label>
      <label>Organization's web page (if known)<input name="url" placeholder="https://"></label>
      <label>Where it was seen<input name="seen_where" placeholder="Flyer at Weis, Main St, Dec 5"></label>
    </div>
    <label style="margin-top:8px">What the flyer says<textarea name="descr" maxlength="1200"></textarea></label>
    <div class="bar" style="margin-top:8px"><button>Save as a lead</button><span class="msg" id="fmsg"></span></div>
    <div class="meta">A lead stays off the public calendar until someone checks it against the organization's own site and approves it.</div>
  </form>
  <h2>Sources</h2><div class="card"><table id="sources"></table></div>
</div>
<script>
const $=s=>document.querySelector(s);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let KEY=sessionStorage.getItem('feedDeskKey')||'',WHO=sessionStorage.getItem('feedDeskWho')||'';
async function api(path,body){const r=await fetch(path,{method:body?'POST':'GET',headers:{'authorization':'Bearer '+KEY,'x-desk-name':WHO,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});const j=await r.json().catch(()=>({error:'Bad reply'}));if(!r.ok)throw new Error(j.error||('Error '+r.status));return j}
function when(e){if(!e.date)return'No date yet';const d=new Date(e.date+'T12:00:00');let s=d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});if(e.end_date)s+=' – '+new Date(e.end_date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});if(e.start)s+=' · '+t12(e.start)+(e.end?'–'+t12(e.end):'');return s}
function t12(t){let[h,m]=t.split(':').map(Number);const ap=h>=12?'PM':'AM';h=h%12||12;return h+(m?':'+String(m).padStart(2,'0'):'')+' '+ap}
function card(e){const f=(n,l,type='text',v=e[n])=>'<label>'+l+'<input name="'+n+'" type="'+type+'" value="'+esc(v)+'"></label>';
return '<div class="card" data-id="'+e.id+'"><h3>'+esc(e.title)+'</h3><div class="meta">'+esc(when(e))+' · '+esc(e.town||'?')+', '+esc(e.county)+' · '+esc(e.topic)+' · from '+esc(e.source_name)+(e.also_from?' (also on '+esc(e.also_from)+')':'')+'</div>'
+(e.is_lead?'<div class="warn lead">Lead'+(e.lead_note?': '+esc(e.lead_note):'')+'. Check it on the organization\\'s own site and paste that link below before approving.</div>':'')
+(e.changed?'<div class="warn">'+esc(e.changed)+'</div>':'')
+'<div>'+esc(e.loc)+'</div><div style="opacity:.85;font-size:14px;margin-top:4px">'+esc(e.descr)+'</div>'
+(e.url?'<div style="margin-top:4px"><a href="'+esc(e.url)+'" target="_blank" rel="noopener">Open the source page</a></div>':'')
+'<details style="margin-top:8px"><summary>Fix details</summary><div class="grid">'+f('title','Name')+f('date','Date','date')+f('end_date','Ends','date')+f('start','Starts','time')+f('end','Ends at','time')+f('town','Town')+f('loc','Place')+f('topic','Topic')+'</div></details>'
+'<div class="grid">'+f('verified_url','Checked on the organization\\'s page','url',e.verified_url||(e.is_lead?'':e.url))+'<label>Note<input name="note" value="'+esc(e.review_note)+'"></label></div>'
+(e.status==='expired'?'':'<div class="bar" style="margin-top:8px"><button class="ok" data-act="approve">Approve</button><button class="no" data-act="reject">Turn down</button><span class="msg"></span></div>')+'</div>'}
async function load(){$('#msg').textContent='Loading…';try{const q=await api('/api/desk/queue?status='+$('#status').value+'&source='+$('#source').value);$('#queue').innerHTML=q.events.length?q.events.map(card).join(''):'<div class="card">Nothing here.</div>';$('#msg').textContent=q.events.length+' shown';}catch(e){$('#msg').textContent=e.message}}
async function sources(){const s=await api('/api/desk/sources');$('#source').innerHTML='<option value="">All sources</option><option value="flyer">Flyers and leads</option>'+s.sources.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');
$('#sources').innerHTML='<tr><th>Source</th><th>County</th><th>How</th><th>On</th><th>Last fetch</th><th>Waiting</th></tr>'+s.sources.map(x=>'<tr><td><a href="'+esc(x.home||x.url)+'" target="_blank" rel="noopener">'+esc(x.name)+'</a><div style="opacity:.7">'+esc(x.checked)+'</div></td><td>'+esc(x.county)+'</td><td>'+esc(x.kind)+'</td><td>'+(x.on?'Yes':'No')+'</td><td>'+(x.last_run?(x.last_run.ok?'OK, '+x.last_run.found+' found, '+x.last_run.added+' new':'Failed: '+esc(x.last_run.error))+'<div style="opacity:.7">'+esc(x.last_run.at)+'</div>':'Never')+'</td><td>'+x.pending+'</td></tr>').join('')}
$('#queue').addEventListener('click',async ev=>{const b=ev.target.closest('button[data-act]');if(!b)return;const c=b.closest('.card');const body={};c.querySelectorAll('input').forEach(i=>{if(i.value!==''||i.name==='note')body[i.name]=i.value});const m=c.querySelector('.msg');
try{await api('/api/desk/events/'+c.dataset.id+'/'+b.dataset.act,body);c.style.opacity=.4;m.textContent=b.dataset.act==='approve'?'Approved. It is on the public calendar.':'Turned down.';}catch(e){m.textContent=e.message}});
$('#flyer').addEventListener('submit',async ev=>{ev.preventDefault();const fd=Object.fromEntries(new FormData(ev.target));if(fd.free==='')delete fd.free;else fd.free=fd.free==='1';fd.sent_by=WHO;
try{const r=await api('/api/desk/flyer',fd);$('#fmsg').textContent='Saved as lead #'+r.id+(r.possible_duplicate?'. Looks like the same event as #'+r.possible_duplicate.id+' ('+r.possible_duplicate.source+').':'.');ev.target.reset();load()}catch(e){$('#fmsg').textContent=e.message}});
$('#status').onchange=load;$('#source').onchange=load;$('#reload').onclick=()=>{load();sources()};
$('#runnow').onclick=async()=>{$('#msg').textContent='Fetching…';try{const r=await api('/api/desk/run',{});$('#msg').textContent=r.results.map(x=>x.source+': '+(x.ok?x.added+' new':'failed')).join(' · ');load();sources()}catch(e){$('#msg').textContent=e.message}};
async function start(){try{await sources();$('#login').classList.add('hide');$('#app').classList.remove('hide');load()}catch(e){$('#lmsg').textContent=e.message}}
$('#go').onclick=()=>{KEY=$('#key').value;WHO=$('#who').value||'desk';sessionStorage.setItem('feedDeskKey',KEY);sessionStorage.setItem('feedDeskWho',WHO);start()};
if(KEY)start();
</script></body></html>`;
