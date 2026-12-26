"""Small named tools that the tools pages promised but had no page (Deeds ruling: B-40 Clean-Time Counter,
B-39 Printable Medicine List Card). Everything stays on the person's own device (localStorage), nothing is sent.
No crisis numbers on these pages (Method). Usage: python3 tools/small_tools.py all"""
import os, sys
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
SHELL = '''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{title} · {CN} County Resources Hub</title><link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"><style>main{{max-width:820px;margin:0 auto;padding:18px}}label{{display:block;margin:10px 0 4px;font-weight:700}}input,textarea{{font:inherit;padding:8px;border-radius:8px;border:1px solid var(--rule);width:100%;max-width:420px;box-sizing:border-box}}button{{font:inherit;padding:8px 14px;border-radius:999px;margin:8px 8px 0 0;cursor:pointer}}.big{{font-size:2.2rem;font-weight:800;margin:14px 0}}table{{border-collapse:collapse;width:100%;table-layout:fixed}}td,th{{border:1px solid var(--rule);padding:6px;text-align:left;overflow-wrap:anywhere;word-break:break-word}}@media print{{nav,.noprint{{display:none}}}}</style></head>
<body><nav class="hubbar" aria-label="Site"><a class="home" href="/index.html">{CN} Resources Hub</a><a href="/tools/community-tools.html">Tools</a><a href="/search.html">Search</a></nav>
<main><h1>{title}</h1><p class="lead">{lead}</p>{body}
<p class="checked">This stays on your phone or computer only. Nothing is sent to the Hub or anyone else. Clearing your browser data erases it.</p></main><script>{js}</script></body></html>'''
TOOLS = {
 'clean-time-counter': ('Clean-time counter', 'Enter your date and see how far you\'ve come, in days, weeks, months and years.',
  '''<label for="d">My date</label><input type="date" id="d"><div class="noprint"><button id="save">Save on this device</button><button id="clr">Clear</button></div><div class="big" id="out" aria-live="polite"></div><p id="det"></p>
<p>Looking for a meeting? The <a href="/finders/meeting-finder.html">meeting finder</a> lists local groups by day and time.</p>''',
  '''var K='hub-clean-date',d=document.getElementById('d');function show(){var v=d.value;if(!v){out.textContent='';det.textContent='';return}var s=new Date(v+'T00:00:00'),n=new Date();n.setHours(0,0,0,0);var days=Math.floor((n-s)/864e5);if(days<0){out.textContent='That date is in the future.';det.textContent='';return}out.textContent=days+(days==1?' day':' days');var y=n.getFullYear()-s.getFullYear(),m=n.getMonth()-s.getMonth(),dd=n.getDate()-s.getDate();if(dd<0){m--;dd+=new Date(n.getFullYear(),n.getMonth(),0).getDate()}if(m<0){y--;m+=12}det.textContent='That\\'s '+y+' year(s), '+m+' month(s) and '+dd+' day(s). About '+Math.floor(days/7)+' weeks.'}try{d.value=localStorage.getItem(K)||''}catch(e){}d.oninput=show;save.onclick=function(){try{localStorage.setItem(K,d.value)}catch(e){}};clr.onclick=function(){d.value='';try{localStorage.removeItem(K)}catch(e){}show()};show();'''),
 'medicine-list-card': ('Printable medicine list card', 'Write down your medicines once, then print a card for your wallet or show it at the doctor, pharmacy or ER.',
  '''<label for="nm">Name (optional)</label><input id="nm"><label for="al">Allergies</label><input id="al" placeholder="Or write: none known"><label for="dr">Doctor and pharmacy (optional)</label><input id="dr">
<h2>Medicines</h2><table><thead><tr><th>Medicine</th><th>Dose</th><th>When I take it</th><th class="noprint"></th></tr></thead><tbody id="rows"></tbody></table>
<div class="noprint"><button id="add">Add a medicine</button><button id="save">Save on this device</button><button onclick="print()">Print card</button><button id="clr">Clear all</button></div>
<p>Copy names and doses from the pharmacy label. Ask your pharmacist if you're not sure.</p>''',
  '''var K='hub-med-card';function row(a){a=a||['','',''];var tr=document.createElement('tr');tr.innerHTML='<td><input aria-label="Medicine"></td><td><input aria-label="Dose"></td><td><input aria-label="When"></td><td class="noprint"><button aria-label="Remove">×</button></td>';var i=tr.querySelectorAll('input');for(var j=0;j<3;j++)i[j].value=a[j];tr.querySelector('button').onclick=function(){tr.remove()};rows.appendChild(tr)}
function dump(){return{nm:nm.value,al:al.value,dr:dr.value,m:[].map.call(rows.rows,function(r){return[].map.call(r.querySelectorAll('input'),function(x){return x.value})})}}
var s=null;try{s=JSON.parse(localStorage.getItem(K)||'null')}catch(e){}if(s){nm.value=s.nm||'';al.value=s.al||'';dr.value=s.dr||'';(s.m||[]).forEach(row)}if(!rows.rows.length){row();row();row()}
add.onclick=function(){row()};save.onclick=function(){try{localStorage.setItem(K,JSON.stringify(dump()))}catch(e){}};clr.onclick=function(){try{localStorage.removeItem(K)}catch(e){}nm.value=al.value=dr.value='';rows.innerHTML='';row();row();row()};'''),
 'id-binder': ('ID binder checklist', 'Keep track of which papers you have, where they are, and how to replace the ones you\'re missing.',
  '''<p>Tick what you have. Write where you keep it (no ID numbers, just where it is).</p><table><thead><tr><th>Have it</th><th>Paper</th><th>Where I keep it</th><th>How to replace it</th></tr></thead><tbody id="rows"></tbody></table>
<div class="noprint"><button id="save">Save on this device</button><button onclick="print()">Print</button><button id="clr">Clear</button></div>
<p>No address, no ID, no phone? The <a href="/situations/index.html">Find My Situation</a> pages walk through starting from zero.</p>''',
  '''var K='hub-id-binder',D=[['Birth certificate','NYS Department of Health Vital Records, or the city or town clerk where you were born (if born in NY).','https://www.health.ny.gov/vital_records/'],['Social Security card','Social Security Administration. Many replacements can be requested online.','https://www.ssa.gov/number-card'],['NY State ID or driver license','NYS DMV. Bring proofs of identity; the DMV document guide lists what counts.','https://dmv.ny.gov/'],['Medicaid / benefit card','Your county DSS office.',''],['SNAP / EBT card','Call the number on the back of the card, or your county DSS.',''],['Health insurance card','The insurance company, or NY State of Health.','https://nystateofhealth.ny.gov/'],['Proof of address (bill, lease, letter)','Ask the company or landlord for a copy; a shelter or agency letter may count.',''],['Passport','U.S. Department of State.','https://travel.state.gov/'],['Military discharge (DD-214)','National Archives (veterans records).','https://www.archives.gov/veterans'],['Immunization or school records','Your doctor or the school district.','']];
var s={};try{s=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
D.forEach(function(d,i){var tr=document.createElement('tr');tr.innerHTML='<td><input type="checkbox" aria-label="Have it"></td><td>'+d[0]+'</td><td><input aria-label="Where I keep it"></td><td>'+d[1]+(d[2]?' <a href="'+d[2]+'" rel="noopener">Official site</a>':'')+'</td>';var c=tr.querySelectorAll('input');c[0].checked=!!(s[i]&&s[i][0]);c[1].value=(s[i]&&s[i][1])||'';rows.appendChild(tr)});
save.onclick=function(){var o={};[].forEach.call(rows.rows,function(r,i){var c=r.querySelectorAll('input');o[i]=[c[0].checked,c[1].value]});try{localStorage.setItem(K,JSON.stringify(o))}catch(e){}};
clr.onclick=function(){try{localStorage.removeItem(K)}catch(e){}[].forEach.call(rows.rows,function(r){var c=r.querySelectorAll('input');c[0].checked=false;c[1].value=''})};'''),
 'show-at-the-desk': ('Show at the desk card', 'Fill this in before you go, then hand your phone or the printout to the person at the desk. It helps when it\'s hard to explain out loud.',
  '''<label for="w">I\'m here for</label><input id="w" placeholder="Example: food pantry, apply for SNAP, see a nurse"><label for="n">Please know</label><textarea id="n" rows="3" placeholder="Example: I don\'t have ID with me. I need an interpreter. I have a hearing loss."></textarea><label for="l">Language I\'m most comfortable in</label><input id="l"><label for="q">My questions</label><textarea id="q" rows="3"></textarea>
<div class="noprint"><button id="show">Show big</button><button onclick="print()">Print</button><button id="save">Save on this device</button><button id="clr">Clear</button></div><div id="big" class="big" hidden></div>''',
  '''var K='hub-desk-card',F=['w','n','l','q'];var s={};try{s=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}F.forEach(function(f){document.getElementById(f).value=s[f]||''});
show.onclick=function(){var t=[['I\u2019m here for',w.value],['Please know',n.value],['Language',l.value],['My questions',q.value]].filter(function(x){return x[1].trim()}).map(function(x){return x[0]+': '+x[1]}).join('\\n');big.textContent=t||'Fill in at least one box.';big.style.whiteSpace='pre-line';big.hidden=false;big.scrollIntoView()};
save.onclick=function(){var o={};F.forEach(function(f){o[f]=document.getElementById(f).value});try{localStorage.setItem(K,JSON.stringify(o))}catch(e){}};clr.onclick=function(){try{localStorage.removeItem(K)}catch(e){}F.forEach(function(f){document.getElementById(f).value=''});big.hidden=true};'''),
}
def build(c):
    CN = NAMES[c]; os.makedirs(f'sites/{c}/tools', exist_ok=True)
    for slug, (t, lead, body, js) in TOOLS.items():
        open(f'sites/{c}/tools/{slug}.html', 'w', encoding='utf-8').write(SHELL.format(title=t, CN=CN, lead=lead, body=body, js=js))
    p = f'sites/{c}/tools/community-tools.html'
    if os.path.exists(p):
        h = open(p, encoding='utf-8').read()
        if 'id-binder.html' not in h:
            h = h.replace('<a href="/tools/medicine-list-card.html">Printable medicine list card</a>', '<a href="/tools/medicine-list-card.html">Printable medicine list card</a> · <a href="/tools/id-binder.html">ID binder checklist</a> · <a href="/tools/show-at-the-desk.html">Show at the desk card</a>', 1)
        if 'clean-time-counter.html' not in h:
            add = '<p><a href="/tools/clean-time-counter.html">Clean-time counter</a> · <a href="/tools/medicine-list-card.html">Printable medicine list card</a> · <a href="/tools/id-binder.html">ID binder checklist</a> · <a href="/tools/show-at-the-desk.html">Show at the desk card</a></p>'
            h = h.replace('</main>', add + '</main>', 1) if '</main>' in h else h.replace('</body>', add + '</body>', 1)
            open(p, 'w', encoding='utf-8').write(h)
    return len(TOOLS)
if __name__ == '__main__':
    for c in (NAMES if sys.argv[1:] in ([], ['all']) else sys.argv[1:]): print(c, build(c))
