/* Read my letter (tools/read-my-letter/). Dan's go, Dec 6 2026.
   - The photo is read ON THE PHONE by Tesseract.js (self-hosted in /vendor/tesseract). No upload, nothing stored.
     The picture is only an in-memory object URL, revoked on Start over / page leave.
   - The words are matched to data/letter-kinds.json (plain-words guide) and to the 138 graded Real-Life Situations
     (data/situations-jefferson.json) for places. Ledger leads are never shown as places.
   - Places are saved ONLY through window.BRHMyList. Steps go to brh_workspace_tasks_v1 in its shipped shape.
   - No crisis content here (one-spot rule); the urgent first-step lane is linked for the eviction case only. */
(function(){'use strict';
var R=document.documentElement.dataset.root||'..',$=function(s){return document.querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var abs=function(p){return new URL(p,location.href).href.replace(/\/$/,'')};
var K=null,SITS=null,lang='eng',photoURL=null,lastText='',pick={who:'',wants:''},current=null;
function data(){if(K)return Promise.resolve();return Promise.all([fetch(R+'/data/letter-kinds.json').then(function(r){return r.json()}),
  fetch(R+'/data/situations-jefferson.json').then(function(r){return r.json()}).catch(function(){return {situations:[]}})])
 .then(function(a){K=a[0];SITS={};a[1].situations.forEach(function(s){SITS[s.t]=s})})}
function show(id,on){var e=$(id);if(e)e.classList.toggle('lt-hide',!on)}
function note(m){if(window.BRH_SHELL&&BRH_SHELL.note)BRH_SHELL.note(m);else alert(m)}

/* ---------- reading the photo on the phone ---------- */
function prep(file){return new Promise(function(ok,bad){var img=new Image();photoURL=URL.createObjectURL(file);img.onload=function(){
  var s=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
  var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.drawImage(img,0,0,w,h);
  try{var d=x.getImageData(0,0,w,h),p=d.data,lo=255,hi=0,i,g;for(i=0;i<p.length;i+=16){g=p[i]*.3+p[i+1]*.59+p[i+2]*.11;if(g<lo)lo=g;if(g>hi)hi=g}
   var k=hi-lo>40?255/(hi-lo):1;for(i=0;i<p.length;i+=4){g=(p[i]*.3+p[i+1]*.59+p[i+2]*.11-lo)*k;g=g<0?0:g>255?255:g;p[i]=p[i+1]=p[i+2]=g}x.putImageData(d,0,0)}catch(_){}
  ok(c)};img.onerror=function(){bad(new Error('That file is not a picture we can open.'))};img.src=photoURL;$('#shot').src=photoURL})}
function readPhoto(file){if(!file)return;clearOut();show('#start',false);show('#ask',false);show('#busy',true);bar(3);
 $('#busyMsg').innerHTML='<b>Reading your letter…</b>';
 var first=!localStorage.getItem('brh_letter_reader_ready');show('#firstNote',first);
 var worker;
 Promise.all([prep(file),data()]).then(function(a){
  if(!window.Tesseract)throw new Error('The reader did not load. Check your connection and try again.');
  return Tesseract.createWorker(lang,1,{workerPath:abs(R+'/vendor/tesseract/worker.min.js'),corePath:abs(R+'/vendor/tesseract/'),
    langPath:abs(R+'/vendor/tesseract/lang'),gzip:true,logger:function(m){if(m.status==='recognizing text')bar(40+m.progress*58);
     else if(/load|initializ/.test(m.status||''))bar(5+(m.progress||0)*30)}})
   .then(function(w){worker=w;return w.recognize(a[0])})})
 .then(function(r){try{localStorage.setItem('brh_letter_reader_ready','1')}catch(_){}bar(100);if(worker)worker.terminate();
  var t=(r&&r.data&&r.data.text||'').trim();show('#busy',false);
  if(t.replace(/\s/g,'').length<40){thin();return}explain(t,'photo')})
 .catch(function(e){if(worker)try{worker.terminate()}catch(_){}show('#busy',false);show('#start',true);
  $('#out').innerHTML='<section class="lt-card brhg-glass"><h2>We couldn\'t read that picture</h2><p>'+esc(e.message||e)+'</p><div class="lt-row"><button type="button" class="brhg-pill brhg-pill--gold" data-act="ask">Answer 2 questions instead</button><button type="button" class="brhg-pill" data-act="type">Type the words</button></div></section>'})}
function bar(p){$('#bar').style.width=Math.max(3,Math.min(100,p))+'%'}
function thin(){show('#start',true);$('#out').innerHTML='<section class="lt-card brhg-glass"><h2>We could only read a little of it</h2><p>Try again flat on a table, in good light, with the page filling the screen. Or skip the picture:</p><div class="lt-row"><label class="brhg-pill brhg-pill--gold" for="cam">Try the picture again</label><button type="button" class="brhg-pill" data-act="ask">Answer 2 questions</button><button type="button" class="brhg-pill" data-act="type">Type the words</button></div></section>'}

/* ---------- understanding the words ---------- */
function classify(t){var out=[];K.kinds.forEach(function(k,i){var sc=0,ok=k.must.every(function(rx){var m=t.match(new RegExp(rx,'gi'));if(m)sc+=Math.min(m.length,4);return !!m});
  if(ok)out.push({k:k,sc:k.must.length*10+sc-i*.05})});return out.sort(function(a,b){return b.sc-a.sc})}
var MON='jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
var MI={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function dates(t){var res=[],seen={},m,rx=new RegExp('\\b(?:('+MON+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)|(\\d{1,2})/(\\d{1,2})/((?:20)?\\d\\d)|(20\\d\\d)-(\\d\\d)-(\\d\\d))\\b','gi');
 while((m=rx.exec(t))){var d;if(m[1])d=new Date(+m[3],MI[m[1].slice(0,3).toLowerCase()],+m[2]);else if(m[4])d=new Date(+(m[6].length===2?'20'+m[6]:m[6]),+m[4]-1,+m[5]);else d=new Date(+m[7],+m[8]-1,+m[9]);
  if(isNaN(d)||d.getFullYear()<2020||d.getFullYear()>2035)continue;var key=d.toDateString();
  var before=t.slice(Math.max(0,m.index-90),m.index).toLowerCase(),lab='A date on the letter',kind='other';
  if(/effective|will (stop|end|close|be reduced)|take effect|starting/.test(before)){lab='Effective date: when the change happens';kind='key'}
  else if(/(appear|court|hearing|trial|calendar|return date|courtroom)/.test(before)){lab='Court or hearing date: go, even if you plan to pay or move';kind='key'}
  else if(/(interview|appointment|scheduled|report to)/.test(before)){lab='Appointment or interview';kind='key'}
  else if(/(due|by|before|no later than|deadline|must (be )?(return|receiv|submit|send|pay)|on or before|vacate|move out|surrender)/.test(before.slice(-45))){lab='Due by';kind='key'}
  else if(/(notice date|date of (this )?notice|dated|mail(ed|ing) date|date:)/.test(before.slice(-30))){lab='Date of the letter';kind='sent'}
  if(seen[key]){if(kind==='key'&&seen[key].kind!=='key'){seen[key].lab=lab;seen[key].kind=kind}continue}
  seen[key]={d:d,lab:lab,kind:kind};res.push(seen[key])}
 var today=new Date();today.setHours(0,0,0,0);res.sort(function(a,b){return a.d-b.d});
 var soon=res.filter(function(x){return x.kind==='key'&&x.d>=today})[0]||res.filter(function(x){return x.d>=today&&x.kind!=='sent'})[0];if(soon)soon.soon=true;
 var within=[];/*r80*/(t.match(/within\s+(\d{1,3}|ten|fourteen|thirty|sixty|ninety)\s+(calendar\s+|business\s+)?days?(?:\s+(?:of|from|after)\s+[^.;\n]{1,80})?/gi)||[]).forEach(function(w){if(within.indexOf(w.toLowerCase())<0)within.push(w.toLowerCase())});
 return {list:res,within:within}}
function phones(t){var out=[];(t.match(/(?:1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g)||[]).forEach(function(p){var n=p.replace(/\D/g,'');if(n.length===11)n=n.slice(1);if(n.length===10&&out.indexOf(n)<0)out.push(n)});return out.slice(0,4)}
var fmtD=function(d){return d.toLocaleDateString('en-US',{weekday:'short',month:'long',day:'numeric',year:'numeric'})};
var fmtP=function(n){return '('+n.slice(0,3)+') '+n.slice(3,6)+'-'+n.slice(6)};
function days(d){var t=new Date();t.setHours(0,0,0,0);return Math.round((d-t)/864e5)}

/* ---------- showing the answer ---------- */
function explain(t,src){lastText=t;var c=classify(t),ds=dates(t),ph=phones(t);render(c[0]?c[0].k:null,{src:src,alts:c.slice(1,3).map(function(x){return x.k}),ds:ds,ph:ph,text:t,sure:c[0]&&(c.length===1||c[0].sc-c[1].sc>=3)})}
function render(k,o){current={k:k,o:o};var h='',key=o.ds&&o.ds.list.filter(function(x){return x.soon})[0];
 h+='<section class="lt-card brhg-glass" id="res">';
 if(k){h+=(o.src==='photo'||o.src==='typed'?'<span class="lt-sure">'+(o.sure?'This looks like':'Our best guess, check it')+'</span>':'<span class="lt-sure">From your answers</span>')+
   '<h2 class="lt-kind">'+esc(k.name)+'</h2>';
  if(k.urgent)h+='<div class="lt-urgent">'+(k.id==='eviction-notice'?'Act today. This one cannot wait.':'Act soon. Letters like this have short deadlines, and doing nothing can cost you.')+'</div>';
  h+='<p class="lt-plain">'+esc(k.plain)+'</p>'}
 else h+='<h2 class="lt-kind">We couldn\'t tell what kind of letter this is</h2><p class="lt-plain">That\'s OK. Answer two quick questions and we\'ll point you the right way. The dates and phone numbers we found are below.</p><div class="lt-row"><button type="button" class="brhg-pill brhg-pill--gold" data-act="ask">Answer 2 questions</button></div>';
 if(o.ds&&(o.ds.list.length||o.ds.within.length)){h+='<h3>Dates on your letter</h3><ul class="lt-dates">'+o.ds.list.map(function(x){var n=days(x.d);
   return '<li'+(x.soon?' class="soon"':'')+'><b>'+esc(fmtD(x.d))+'</b>'+(x.kind!=='sent'&&n>=0?' · '+(n===0?'today':n===1?'tomorrow':'in '+n+' days'):'')+(x.soon?' · <b>the date to watch</b>':'')+'<small>'+esc(x.lab)+'</small></li>'}).join('')+
   o.ds.within.map(function(w){return '<li><b>It says “'+esc(w)+'”</b><small>'+(/\b(?:of|from|after)\b/.test(w)?'Count from what the letter says. If you are not sure when that was, call the number on the letter and ask.':'The letter does not say when to start counting. Call the number on the letter and ask. When in doubt, act sooner.')+'</small></li>'}).join('')+'</ul>'}
 if(o.ph&&o.ph.length)h+='<h3>Phone numbers on the letter</h3><div class="lt-phones">'+o.ph.map(function(n){return '<a class="brhg-pill" href="tel:'+n+'">Call '+fmtP(n)+'</a>'}).join('')+'</div>';
 if(k){h+='<h3>What to do</h3><ul class="lt-steps">'+k.steps.map(function(s){return '<li><span class="lt-tag '+s.p+'">'+(s.p==='must'?'Must':s.p==='need'?'Need':'Should')+'</span><span>'+esc(s.t)+'</span></li>'}).join('')+'</ul>';
  h+='<div class="lt-row"><button type="button" class="brhg-pill brhg-pill--gold" data-act="plan">Add these steps and places to My List</button><button type="button" class="brhg-pill" data-act="speak">Read it out loud</button></div>'}
 h+='</section>';
 if(k){var sits=k.sits.filter(function(t){return !o.text||!SITIF[t]||SITIF[t].test(o.text)}).map(function(t){return SITS[t]}).filter(Boolean),withPlaces=sits.filter(function(s){return s.options&&s.options.length}).slice(0,3);
  h+='<section class="lt-card brhg-glass"><h2>Who can help</h2>';
  if(withPlaces.length)h+=withPlaces.map(function(s){return '<div class="lt-sit"><h3>'+esc(s.t)+'</h3>'+s.options.slice(0,2).map(place).join('')+
    '<div class="lt-row"><a class="brhg-pill" href="'+R+'/situations/index.html?q='+encodeURIComponent(s.t)+'#find">Open this situation</a></div></div>'}).join('');
  else h+='<p>We don\'t have places for this one yet. These topics are the best next stop.</p>';
  var more=sits.filter(function(s){return withPlaces.indexOf(s)<0}).slice(0,4);
  if(more.length)h+='<p class="lt-small">More situations like this:</p><div class="lt-row">'+more.map(function(s){return '<a class="brhg-pill" href="'+R+'/situations/index.html?q='+encodeURIComponent(s.t)+'#find">'+esc(s.t)+'</a>'}).join('')+'</div>';
  h+='<p class="lt-small">Topics:</p><div class="lt-row">'+k.topics.map(function(t){return '<a class="brhg-pill" href="'+R+'/topics/'+t+'.html">'+esc(t.replace(/-/g,' ').replace(/\band\b/g,'&').replace(/^./,function(c){return c.toUpperCase()}))+'</a>'}).join('')+
   '<a class="brhg-pill" href="'+R+'/specials/peer-advocates/index.html">Someone to walk with you</a><a class="brhg-pill" href="'+R+'/ask/index.html">Ask the Hub</a></div>';
  if(k.id==='eviction-notice')h+='<div class="lt-row"><a class="brhg-pill brhg-pill--crimson" href="'+R+'/situations/index.html#first-step">Nowhere to go tonight? Where to turn</a></div>';
  if(o.alts&&o.alts.length)h+='<p class="lt-alt">Not right? It could also be: '+o.alts.map(function(a){return '<button type="button" class="lt-link" data-kind="'+a.id+'">'+esc(a.name)+'</button>'}).join(' · ')+' · or <button type="button" class="lt-link" data-act="ask">answer 2 questions</button>.</p>';
  h+='</section>'}
 if(o.text)h+='<section class="lt-card brhg-panel lt-words"><details><summary>See the words we read (you can fix them)</summary><textarea id="words" aria-label="Words read from your letter">'+esc(o.text)+'</textarea><div class="lt-row"><button type="button" class="brhg-pill" data-act="reread">Explain again with my changes</button></div></details></section>';
 h+='<div class="lt-row" style="margin-bottom:18px"><button type="button" class="brhg-pill brhg-pill--gold" data-act="reset">Start over with another letter</button><button type="button" class="brhg-pill" data-act="print">Print this</button></div>';
 $('#out').innerHTML=h;show('#start',false);show('#ask',false);$('#res').scrollIntoView({behavior:'smooth',block:'start'});var hd=$('#res h2');if(hd){hd.tabIndex=-1;hd.focus({preventScroll:true})}}
/* when the letter's own words say which program, only show the matching situation */
var SITIF={'SNAP, WIC and food benefit applications':/snap|food|wic/i,'Health coverage and medical bills':/medicaid|health|medical|essential plan|insurance|hospital/i};
function place(o){var saved=window.BRHMyList&&BRHMyList.isSaved(o.id);
 return '<div class="lt-place"><div><b>'+esc(o.n)+'</b><small>'+esc([o.d,o.a,o.h].filter(Boolean).join(' · '))+'</small></div><div class="lt-row" style="margin:0">'+
  (o.w?'<a class="brhg-pill" href="'+esc(o.w)+'" target="_blank" rel="noopener">Website</a>':'')+
  '<button type="button" class="brhg-pill" data-save="'+esc(o.id)+'">'+(saved?'★ Saved':'☆ Save')+'</button></div></div>'}

/* ---------- My List (store law: places only through BRHMyList) ---------- */
function addPlan(){var k=current&&current.k;if(!k)return;
 if(!window.BRHMyList){note('Saving works on the Hub itself. This preview cannot save.');return}
 var ids=[];k.sits.forEach(function(t){var s=SITS[t];if(s&&s.options)s.options.slice(0,2).forEach(function(o){if(o.id&&ids.indexOf(o.id)<0)ids.push(o.id)})});
 ids.forEach(function(id){try{BRHMyList.add(id)}catch(_){}});
 var key=current.o.ds&&current.o.ds.list.filter(function(x){return x.soon})[0],due=key?key.d.toISOString().slice(0,10):'';
 try{var T=JSON.parse(localStorage.getItem('brh_workspace_tasks_v1')||'[]');if(!Array.isArray(T))T=[];var have={};T.forEach(function(x){have[x.text]=1});
  k.steps.forEach(function(s,i){var text=s.t+' (letter: '+k.name+')';if(have[text])return;
   T.push({id:'letter-'+k.id+'-'+Date.now().toString(36)+'-'+i,text:text,done:false,due:s.p==='must'?due:'',priority:s.p,resourceId:''})});
  localStorage.setItem('brh_workspace_tasks_v1',JSON.stringify(T))}catch(_){}
 document.querySelectorAll('[data-save]').forEach(function(b){if(BRHMyList.isSaved(b.dataset.save))b.textContent='★ Saved'});
 note('Added to My List: '+k.steps.length+' steps'+(ids.length?' and '+ids.length+' places':'')+(due?'. Must-do steps are due '+fmtD(key.d)+'.':'.'))}
function speak(){var k=current&&current.k;if(!k||!('speechSynthesis' in window))return;speechSynthesis.cancel();
 var key=current.o.ds&&current.o.ds.list.filter(function(x){return x.soon})[0];
 var u=new SpeechSynthesisUtterance(k.name+'. '+k.plain+(key?' The date to watch is '+fmtD(key.d)+'. ':' ')+'What to do. '+k.steps.map(function(s){return s.t}).join(' '));u.lang='en-US';u.rate=.95;speechSynthesis.speak(u)}

/* ---------- two questions (no photo) ---------- */
function buildAsk(){data().then(function(){
 $('#who').innerHTML=K.who.map(function(w){return '<button type="button" class="brhg-pill" data-who="'+w[0]+'" aria-pressed="false">'+esc(w[1])+'</button>'}).join('');
 $('#wants').innerHTML=K.wants.map(function(w){return '<button type="button" class="brhg-pill" data-wants="'+w[0]+'" aria-pressed="false">'+esc(w[1])+'</button>'}).join('');
 show('#ask',true);clearOut();$('#ask').scrollIntoView({behavior:'smooth'})})}
function answered(){if(!pick.who||!pick.wants)return;var ks=K.kinds,k=ks.filter(function(x){return x.who===pick.who&&x.wants.indexOf(pick.wants)>=0})[0];
 if(!k&&pick.wants==='court')k=ks.filter(function(x){return x.who==='court'&&x.id==='court-summons'})[0];
 if(!k&&pick.who==='landlord'&&pick.wants==='court')k=ks.filter(function(x){return x.id==='housing-court'})[0];
 if(!k&&pick.wants==='stop'&&pick.who==='dss')k=ks[0];
 if(!k)k=ks.filter(function(x){return x.who===pick.who})[0];
 if(k){render(k,{src:'ask'});return}
 $('#out').innerHTML='<section class="lt-card brhg-glass" id="res"><h2 class="lt-kind">We don\'t have a guide for that kind of letter yet</h2><p class="lt-plain">Three things that always help: find the date on it, call the number on it and ask “what do I need to do, and by when?”, and keep the letter and envelope.</p><div class="lt-row"><a class="brhg-pill brhg-pill--gold" href="'+R+'/specials/peer-advocates/index.html">Find someone to help me read it</a><a class="brhg-pill" href="'+R+'/topics/legal-help-and-rights.html">Legal help</a><a class="brhg-pill" href="'+R+'/ask/index.html">Ask the Hub</a><a class="brhg-pill" href="tel:211">Call 211</a></div></section>'}

function clearOut(){$('#out').innerHTML='';current=null}
function reset(){clearOut();lastText='';pick={who:'',wants:''};if(photoURL){URL.revokeObjectURL(photoURL);photoURL=null}$('#shot').removeAttribute('src');
 ['#cam','#pick'].forEach(function(s){$(s).value=''});$('#typed').value='';show('#typeBox',false);show('#ask',false);show('#busy',false);show('#start',true);
 try{speechSynthesis.cancel()}catch(_){}window.scrollTo({top:0,behavior:'smooth'})}
window.addEventListener('pagehide',function(){if(photoURL)URL.revokeObjectURL(photoURL)});

document.addEventListener('change',function(e){if(e.target.id==='cam'||e.target.id==='pick')readPhoto(e.target.files&&e.target.files[0])});
document.addEventListener('click',function(e){var b=e.target.closest('button,[data-act]');if(!b)return;var a=b.dataset.act;
 if(b.id==='typeBtn'){show('#typeBox',true);show('#ask',false);$('#typed').focus()}
 else if(b.id==='askBtn'||a==='ask')buildAsk();
 else if(b.id==='langBtn'){lang=lang==='eng'?'spa':'eng';b.setAttribute('aria-pressed',lang==='spa');b.textContent=lang==='spa'?'Leyendo en español (tap for English)':'Leer en español'}
 else if(b.id==='typedGo'){var t=$('#typed').value.trim();if(t.length<10){$('#typed').focus();return}data().then(function(){explain(t,'typed')})}
 else if(a==='type'){show('#start',true);show('#typeBox',true);$('#typed').focus()}
 else if(a==='plan')addPlan();else if(a==='speak')speak();else if(a==='reset')reset();else if(a==='print')window.print();
 else if(a==='reread'){var w=$('#words');if(w)explain(w.value,'typed')}
 else if(b.dataset.kind){var k=K.kinds.filter(function(x){return x.id===b.dataset.kind})[0];if(k&&current)render(k,Object.assign({},current.o,{sure:false,alts:[]}))}
 else if(b.dataset.who||b.dataset.wants){var f=b.dataset.who?'who':'wants';pick[f]=b.dataset[f];b.parentNode.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)});answered()}
 else if(b.dataset.save){if(window.BRHMyList){if(BRHMyList.add(b.dataset.save))b.textContent='★ Saved'}else note('Saving works on the Hub itself. This preview cannot save.')}});
if(/[?&]ask=1/.test(location.search))buildAsk();
window.BRH_LETTER={classify:function(t){return data().then(function(){return classify(t).map(function(x){return x.k.id})})},explain:function(t){return data().then(function(){explain(t,'typed')})}};
})();
