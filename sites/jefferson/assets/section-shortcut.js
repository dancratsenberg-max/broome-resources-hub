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
  function show(q){var b=box();if(!b)return;var hit=S.filter(function(s){return q&&s.re.test(q)});
    b.innerHTML=hit.map(function(s){return '<a class="brhg-pill" href="'+s.href+'" style="display:block;margin:0 0 10px;padding:12px 16px;text-decoration:none"><b>Go to the '+esc(s.label)+' section →</b><br><small>'+esc(s.sub)+'</small></a>'}).join('');}
  function cur(){var a=document.getElementById('q'),h=document.getElementById('hq');return (a&&a.value)||(h&&h.value)||new URLSearchParams(location.search).get('q')||'';}
  function wire(){['q','hq'].forEach(function(id){var e=document.getElementById(id);if(e){e.addEventListener('input',function(){show(e.value)});e.addEventListener('change',function(){show(e.value)});}});
    document.addEventListener('submit',function(){setTimeout(function(){show(cur())},0)},true);show(cur());}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire();
})();
