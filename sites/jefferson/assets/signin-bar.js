/* Sign-in / Support bar — sits at the very top of every page (desk, Dec 8, 2026).
   Left: gold Sign in pill (or your name + Sign out when signed in).
   Right: Support the Hub — skipped when the page already carries one up top. */
(function () {
  var GOLD = 'display:inline-flex;align-items:center;box-sizing:border-box;background:#f1d6a2;color:#102746;font-weight:800;text-decoration:none;border-radius:9999px;padding:9px 20px;min-height:40px;line-height:1;border:1px solid rgba(241,214,162,.55);cursor:pointer;font:inherit';
  var SUPPORTPILL = 'display:inline-flex;align-items:center;box-sizing:border-box;background:rgba(16,39,70,.65);color:#fff3dc;font-weight:700;text-decoration:none;border-radius:9999px;padding:9px 20px;min-height:40px;line-height:1;border:1px solid rgba(255,255,255,.28);cursor:pointer;font:inherit';
  var PLAIN = 'display:inline-flex;align-items:center;box-sizing:border-box;line-height:1;background:transparent;color:#fff3dc;font-weight:700;text-decoration:none;border-radius:9999px;padding:9px 10px;min-height:40px;border:0;cursor:pointer;font:inherit';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function build(user) {
    if (!document.body) return;
    /* Dec 10: a page may already carry the bar in its HTML (shown before this script runs). Fill it in place,
       so a signed-in name still shows there, instead of skipping it. */
    var bar = document.getElementById('brh-acctbar');
    if (bar && bar.getAttribute('data-filled')) return;
    var existing = !!bar;
    var brand = document.querySelector('.sh-brand'); /* Dec 16 (Dan): the Hub name + logo sit in the top bar, centered between Sign in and Support */
    if (existing) { while (bar.firstChild) bar.removeChild(bar.firstChild); } else { bar = document.createElement('div'); }
    bar.id = 'brh-acctbar';
    bar.setAttribute('data-filled', '1');
    bar.setAttribute('style', 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px max(2.4vw,12px);background:transparent;border-bottom:0;font:14px/1.4 "Schibsted Grotesk",system-ui,sans-serif;position:relative;z-index:60');
    var isHome = /^\/(index\.html)?$/.test(location.pathname);
    /* r71 (Dan, Dec 14): Sign in LEFT corner, Support top RIGHT, one Support only. */
    var left = document.createElement('span');
    left.setAttribute('style', 'display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap');
    var home = (!isHome && !document.querySelector('.sh-btns #speakBtn') && !document.querySelector('a.home')) ? '<a href="/" style="' + SUPPORTPILL + '">&#8962; Home</a> ' : '';
    if (user && user.username) {
      left.innerHTML = home + '<a href="/account/" style="' + GOLD + '">&#128100; ' + esc(user.username) + '</a> <button type="button" id="brh-signout" style="' + PLAIN + '">Sign out</button>';
    } else {
      left.innerHTML = home + '<a href="/account/" style="' + GOLD + '">Sign in</a>';
    }
    bar.appendChild(left);
    var right = document.createElement('span');
    right.innerHTML = '<a href="/support.html" style="' + SUPPORTPILL + '">&#10084; Support the Hub</a>';
    if (brand) bar.appendChild(brand);
    bar.appendChild(right);
    try { document.querySelectorAll('.sh-btns a.sh-support, .tr-top a.sup').forEach(function (e) { e.remove(); }); } catch (e) {}
    if (!existing) document.body.insertBefore(bar, document.body.firstChild);
    var so = document.getElementById('brh-signout');
    if (so) so.addEventListener('click', function () {
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).then(function () { location.reload(); }).catch(function () { location.reload(); });
    });
  }
  function go() {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { build(d && d.user); })
      .catch(function () { build(null); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
;(function(){try{var x=document.createElement('script');x.src='/assets/site-extras.js';x.defer=true;document.head.appendChild(x)}catch(e){}})();
;(function(){try{var x=document.createElement('script');x.src='/assets/translate-cover.js';x.defer=true;document.head.appendChild(x)}catch(e){}})();
;(function(){try{var x=document.createElement('script');x.src='/assets/offline-boot.js';x.defer=true;document.head.appendChild(x)}catch(e){}})();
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
