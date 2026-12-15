/* Section shortcut (Dec 14): a search that names older adults or veterans also offers the whole section,
   so nobody has to guess the word. Standalone; touches no search logic. */
(function(){
  var S=[
    {re:/\b(senior|seniors|elder|elderly|older adults?|aging|ageing|aged|retiree|retirees|grandparents?|office for aging|meals on wheels|medicare)\b/i,
     href:'/topics/seniors.html',label:'Older Adults & Seniors',sub:'Every senior service in one place: senior centers, meals, rides, housing, benefits, caregiver help'},
    {re:/\b(veteran|veterans|vet|vets|military|service ?members?|soldiers?|va|v\.a\.|gi bill|american legion|vfw|fort drum)\b/i,
     href:'/topics/veterans.html',label:'Veterans & Military Families',sub:'Every veteran service in one place: VA care, claims, jobs, housing, posts and military families'}];
  function box(){var r=document.getElementById('results');if(!r)return null;var b=document.getElementById('sec-shortcut');
    if(!b){b=document.createElement('div');b.id='sec-shortcut';b.setAttribute('role','navigation');b.setAttribute('aria-label','Matching sections');r.parentNode.insertBefore(b,r);}return b;}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]});}
  var A=[],STOP={'i':1,'my':1,'me':1,'a':1,'an':1,'the':1,'and':1,'or':1,'to':1,'of':1,'in':1,'on':1,'for':1,'is':1,'it':1,'do':1,'how':1,'what':1,'can':1,'i\'m':1,'am':1,'at':1,'with':1,'but':1,'be':1,'that':1,'this':1,'get':1,'help':1,'need':1};
  function tk(s){return (s||'').toLowerCase().replace(/[^a-z0-9' ]+/g,' ').split(/\s+/).filter(function(w){return w.length>1&&!STOP[w]})}
  try{fetch('/data/answers.json').then(function(r){return r.ok?r.json():[]}).then(function(d){A=(d||[]).map(function(a){return {slug:a.slug,title:a.title,qs:(a.queries||[]).concat([a.title]).map(tk)}});show(cur())}).catch(function(){})}catch(_e){}
  function answers(q){var t=tk(q);if(t.length<2)return [];var T={};t.forEach(function(w){T[w]=1});
    return A.map(function(a){var best=0;a.qs.forEach(function(p){if(!p.length)return;var h=p.filter(function(w){return T[w]}).length;var sc=Math.min(h/p.length,h/t.length*1.2);if((h>=3||(h>=2&&p.length<=2))&&sc>best)best=sc});return {a:a,sc:best}}).filter(function(x){return x.sc>=0.5}).sort(function(x,y){return y.sc-x.sc}).slice(0,2)}
  function show(q){var b=box();if(!b)return;var hit=S.filter(function(s){return q&&s.re.test(q)});
    var ans=answers(q);b.innerHTML=ans.map(function(x){return '<a class="brhg-pill" href="/answers/'+x.a.slug+'.html" style="display:block;margin:0 0 10px;padding:12px 16px;text-decoration:none"><b>Step-by-step: '+esc(x.a.title)+' →</b><br><small>What to do first and who to contact</small></a>'}).join('')+hit.map(function(s){return '<a class="brhg-pill" href="'+s.href+'" style="display:block;margin:0 0 10px;padding:12px 16px;text-decoration:none"><b>Go to the '+esc(s.label)+' section →</b><br><small>'+esc(s.sub)+'</small></a>'}).join('');}
  function cur(){var a=document.getElementById('q'),h=document.getElementById('hq');return (a&&a.value)||(h&&h.value)||new URLSearchParams(location.search).get('q')||'';}
  function wire(){['q','hq'].forEach(function(id){var e=document.getElementById(id);if(e){e.addEventListener('input',function(){show(e.value)});e.addEventListener('change',function(){show(e.value)});}});
    document.addEventListener('submit',function(){setTimeout(function(){show(cur())},0)},true);show(cur());}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire();
})();
