
;/*r85 acc-bridge*/(function(){try{
/* Bigger text / Plainer colors / Night view / Calm motion follow the resident across the whole Hub (Maxine MX-105, MX-209, MX-210).
   Homepage and tool pages save these in 'brh-acc'; shelf, category, door and search pages save them in 'brh_a11y'.
   This keeps the two in step, applies the setting on pages that have no Access panel, and never adds anything else. */
var K1='brh-acc',K2='brh_a11y',F=['big','small','plain','night','calm'],IDS={big:'bigText',small:'smallText',plain:'hiContrast',night:'nightView',calm:'calmMotion'},ST='brh_acc_sync';
function rd(k){try{var o=JSON.parse(localStorage.getItem(k)||'null');return o&&typeof o==='object'?o:null}catch(_){return null}}
function norm(o,pref){var r={};F.forEach(function(f){r[f]=!!(o&&o[f])});if(r.big&&r.small){if(pref&&pref.small&&!pref.big)r.big=false;else r.small=false}return r}
function same(a,b){return !!a&&!!b&&F.every(function(f){return !!a[f]===!!b[f]})}
function wr(s){try{[K1,K2].forEach(function(k){var o=rd(k)||{};F.forEach(function(f){o[f]=!!s[f]});localStorage.setItem(k,JSON.stringify(o))});localStorage.setItem(ST,'1')}catch(_){}}
var a=rd(K1),b=rd(K2),s;
if(a&&b){if(same(a,b))s=norm(a);else if(localStorage.getItem(ST))s=norm(a);else{var u={};F.forEach(function(f){u[f]=!!a[f]||!!b[f]});s=norm(u,a)}}
else if(a||b)s=norm(a||b);
var boxes=F.map(function(f){return document.getElementById(IDS[f])}),has=boxes.some(Boolean);
function on(o){return !!o&&F.some(function(f){return !!o[f]})}
if(s){if((on(s)||on(a)||on(b))&&(!same(a,s)||!same(b,s)))wr(s);
  if(has){var ch=[];F.forEach(function(f,i){var el=boxes[i];if(el&&el.checked!==s[f]){el.checked=s[f];ch.push(el)}});
    ch.forEach(function(el){try{el.dispatchEvent(new Event('change',{bubbles:true}))}catch(_){}})}
  else{var bd=document.body;if(bd){if(s.big)bd.style.fontSize='125%';else if(s.small)bd.style.fontSize='87.5%';
    var fl=[];if(s.plain)fl.push('grayscale(1) contrast(1.15)');if(s.night)fl.push('brightness(.72)');if(fl.length)bd.style.filter=fl.join(' ');
    if(s.calm&&!document.getElementById('calmStyle')){var m=document.createElement('style');m.id='calmStyle';m.textContent='*{animation:none!important;transition:none!important;scroll-behavior:auto!important}';document.head.appendChild(m)}}}}
if(has)boxes.forEach(function(el){if(el)el.addEventListener('change',function(){setTimeout(function(){var c={};F.forEach(function(f,i){c[f]=boxes[i]?!!boxes[i].checked:!!(s&&s[f])});wr(c);s=c},0)})});
}catch(_){}})();
