/* Dec 24 (Tally ALL-25): every guide, organization, health topic and Plan Your Day page gets the same Quick Exit as shelf pages.
   Leaves the site at once and swaps this page out of the back history. Uses the page's own button if it already has one. */
(function () {
  function go() { try { history.replaceState(null, '', '/'); } catch (e) {} location.replace('https://www.weather.gov/'); }
  function add() {
    var b = document.getElementById('brh-quick-exit');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button'; b.id = 'brh-quick-exit';
      b.setAttribute('aria-label', 'Quick exit — leave this site immediately');
      b.textContent = '✕ Quick Exit';
      b.style.cssText = 'position:fixed;bottom:calc(8px + env(safe-area-inset-bottom,0px));right:8px;z-index:9999;background:#7a1f1f;color:#fff;border:2px solid #fff;border-radius:999px;padding:10px 18px;min-height:44px;font:700 15px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)';
      document.body.appendChild(b);
      b.addEventListener('click', go);
    }
    var esc = 0, t = 0;
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var n = Date.now(); esc = n - t < 900 ? esc + 1 : 1; t = n; if (esc >= 3) go(); });
  }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
