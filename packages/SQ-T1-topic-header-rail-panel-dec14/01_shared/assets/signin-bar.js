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
