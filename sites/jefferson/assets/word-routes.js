/* r18 c9 (Otis): "Places for that" on the Hub search page, from Vinny's word library (ask/words.js, loaded first as window.HUBWORDS).
   Routes everyday sentences (haircut, wash my clothes, hospital bill...) to the right topic and a search term, with no AI call and no wait.
   Crisis and safety sentences are NOT routed here: the 988 panel (crisis-seat.js) answers those and the library's places are left out.
   Writes no storage and sends nothing. Rollback: remove this script tag and the ask/words.js tag from search.html. */
(function () {
  'use strict';
  var W = window.HUBWORDS, q = document.getElementById('q'), out = document.getElementById('results');
  if (!W || !q || !out) return;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var box = document.createElement('section');
  box.id = 'wl-box'; box.className = 'sp-box'; box.setAttribute('aria-live', 'polite'); box.setAttribute('aria-label', 'Places for that');
  out.parentNode.insertBefore(box, out);
  function draw() {
    var v = q.value.trim(), html = '';
    if (v && !W.crisis(v) && !W.safety(v)) {
      var p = W.places(v);
      if (p.length) {
        html = '<p class="sp-head">Places for that</p>' + p.map(function (x) {
          return '<div class="sp-card"><b>' + esc(x.door) + '</b><p><a href="/search.html?q=' + encodeURIComponent(x.term) + '">Search the Hub for “' + esc(x.term) + '” ›</a>' +
            (x.page ? ' · <a href="/' + esc(x.page) + '">Open the topic page ›</a>' : '') + '</p></div>';
        }).join('');
      }
    }
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  var t = null;
  q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(draw, 120); });
  draw(); window.addEventListener("load", draw);
})();
