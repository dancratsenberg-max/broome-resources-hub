/* go-there.js: on the Search page, shows "Go straight to" links to the Hub's own category pages that match the words.
   Runs on the phone only: nothing is sent anywhere, no AI. Changes no search results. */
(function(){'use strict';
if(!/^\/search(\.html)?$/.test(location.pathname))return;
/* everyday words that are not in a category name. Left: what people say. Right: category page names. */
var SAY=[
 [/fish (sandwich|fry|dinner)|burger|pizza|\b(lunch|dinner|breakfast)\b|place to eat|wings\b/,['Restaurants','Diners']],
 [/tooth|teeth/,['Dentists','Low-cost dental clinics']],
 [/hair ?cut/,['Haircuts','Barbers','Hair salons']],
 [/food bank|free food|groceries for free|out of food/,['Food pantries','Mobile food pantries']],
 [/\b(leak|leaking|toilet|drain|clogged|water heater)\b/,['Plumbing']],
 [/shut ?off|shutoff|power (is |was |got )?(off|out|cut)|disconnect|electric bill|heat(ing)? bill|\bheap\b/,['Utility & heating help']],
 [/no heat|furnace/,['HVAC']],
 [/car (broke|won'?t start)|flat tire|\bbrakes\b|mechanic/,['Auto repair']],
 [/glasses|eye exam|eye doctor/,['Optometry & ophthalmology','Eyewear']],
 [/electrician|wiring/,['Electrical']],
 [/lawyer|attorney/,['Legal aid','Attorneys']],
 [/child ?care|day ?care|babysit/,['Daycare','Childcare subsidies']]
];
var SKIP=/^(i|a|an|the|my|me|will|be|is|am|are|was|going|gonna|off|got|need|want|find|looking|for|to|of|in|on|and|or|near|get|some|someone|where|can|help|care|service|services|local|free|shop|shops|store|stores|center|centers|program|programs|support|home|new)$/;
var URGENT=/suicid|kill (my ?self|myself)|want to die|end my life|overdos|hurt(ing)? myself|(hits|beats|chok\w*) me|abus|quiero morir/i;
function stem(w){return w.replace(/ies$/,'y').replace(/(ing|ers|er|s)$/,'')}
function words(s){return s.toLowerCase().replace(/[^a-z0-9' ]+/g,' ').split(/\s+/).filter(function(w){return w&&!SKIP.test(w)}).map(stem).filter(function(w){return w.length>2})}
function find(q,list){
  q=q.toLowerCase();if(!q.trim()||URGENT.test(q))return[];
  var names=[];SAY.forEach(function(r){if(r[0].test(q))names=names.concat(r[1])});
  var out=[];names.forEach(function(n){list.forEach(function(t){if(t.t.toLowerCase()===n.toLowerCase()&&!out.some(function(o){return o.t===t.t}))out.push(t)})});
  if(out.length)return out.slice(0,4);
  var w=words(q);if(!w.length)return[];
  return list.map(function(t){var l=words(t.t),hit=l.filter(function(x){return w.indexOf(x)>=0}).length;return{t:t,score:hit?hit+hit/l.length:0}})
    .filter(function(x){return x.score}).sort(function(a,b){return b.score-a.score}).slice(0,4).map(function(x){return x.t});
}
fetch('/assets/go-there.json').then(function(r){return r.ok?r.json():null}).then(function(list){
  if(!list)return;
  var box=document.createElement('nav'),last=null;box.id='go-there';box.setAttribute('aria-label','Go straight to a category');
  box.style.cssText='box-sizing:border-box;margin:12px auto;max-width:1100px;padding:12px 16px;border:2px solid #f1d6a2;border-radius:18px;background:#071a5e;color:#fff';
  var anchor=document.querySelector('main')||document.body;anchor.insertBefore(box,anchor.firstChild);
  function show(q){
    if(q===last)return;last=q;var found=find(q,list);box.textContent='';box.hidden=!found.length;if(!found.length)return;
    var h=document.createElement('strong');h.textContent='Go straight to';box.appendChild(h);
    found.forEach(function(t){var a=document.createElement('a');a.href=t.u;a.textContent=t.t+' › '+t.c;
      a.style.cssText='display:block;margin-top:8px;padding:10px 14px;border-radius:999px;background:#f1d6a2;color:#102746;font-weight:700;text-decoration:none';box.appendChild(a)});
  }
  show(new URLSearchParams(location.search).get('q')||'');
  document.addEventListener('input',function(e){var i=e.target;if(i&&i.tagName==='INPUT'&&i.type==='search')show(i.value)});
}).catch(function(){});
})();
