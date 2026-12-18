/* guide-fallbacks.js: "If it doesn't work out" + "Don't forget" on every guide (Sarge, Dec 17; Dan: guide the whole day).
   From Maxine's fallback and overlooked-needs workbook (tools/fallbacks/build_fallbacks.py -> /data/guide-fallbacks.json).
   General next-step advice only: no phone numbers, hours or promises. */
(function () {
  var m = /\/situations\/guide\/([a-z0-9-]+?)(?:\.html)?$/.exec(location.pathname); if (!m) return;
  var slug = m[1];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  fetch('/data/guide-fallbacks.json?v=20261217a').then(function (r) { return r.json(); }).then(function (D) {
    var g = D[slug]; if (!g || (!g.t.length && !g.o.length)) return;
    var sec = document.createElement('section'); sec.id = 'if-not'; sec.className = 'gf-box';
    var h = '';
    if (g.t.length) h += '<h2>If it doesn\'t work out</h2><p class="gf-sub">Tap what happened. These are general next steps, not promises: every place is different, so ask.</p>' +
      '<div class="gf-list">' + g.t.map(function (x) { return '<details class="gf-item"><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; }).join('') + '</div>';
    if (g.o.length) h += '<h2 class="gf-h2b">Don\'t forget</h2><p class="gf-sub">Things people in this spot often need too.</p><ul class="gf-dont">' +
      g.o.map(function (x) { return '<li><a href="' + esc(x[1]) + '">' + esc(x[0]) + '</a></li>'; }).join('') + '</ul>';
    sec.innerHTML = h;
    var at = document.getElementById('related') || document.getElementById('sources');
    if (at && at.parentNode) at.parentNode.insertBefore(sec, at); else (document.querySelector('main') || document.body).appendChild(sec);
    var toc = document.querySelector('nav.toc ul, nav.toc ol, nav.toc');
    var rel = toc && toc.querySelector('a[href="#related"]');
    if (rel) { var li = rel.closest('li'); var a = document.createElement(li ? 'li' : 'span'); a.innerHTML = '<a href="#if-not">If it doesn\'t work out</a>'; (li || rel).parentNode.insertBefore(a, li || rel); }
  }).catch(function () {});
})();
