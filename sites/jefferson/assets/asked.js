/* asked.js (Sarge, Dec 30 2026): "What people ask" on listing cards.
   Reads /data/asked/<this shelf page>.json, built by tools/asked_build.py from CHECKED question-fill answers.
   Shows the place's own words (already found on its own website by the check), a link to that page, and the
   questions its website does not answer ("ask when you call"). Nothing is sent anywhere. No file = nothing happens. */
(function () {
  'use strict';
  var m = /\/sub\/([a-z0-9-]+?)(?:\.html)?\/?$/.exec(location.pathname); if (!m) return;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function css() {
    if (document.getElementById('asked-css')) return;
    var s = document.createElement('style'); s.id = 'asked-css';
    s.textContent = '.asked{margin:12px 0;padding:12px 14px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.08)}' +
      '.asked h4{margin:0 0 8px;font-size:1.05em}.asked dl{margin:0}.asked dt{font-weight:700;margin:10px 0 2px}.asked dt:first-child{margin-top:0}' +
      '.asked dd{margin:0}.asked blockquote{margin:0;padding:0 0 0 10px;border-left:3px solid rgba(127,127,127,.5)}' +
      '.asked .asked-src{display:block;font-size:.92em;margin-top:2px}.asked .asked-src a{display:inline-block;padding:6px 0}' +
      '.asked ul{margin:4px 0 0;padding-left:20px}.asked li{margin:3px 0}.asked .asked-ask{margin:12px 0 0;font-weight:700}' +
      '.asked .asked-when{margin:10px 0 0;font-size:.92em}.asked-n{white-space:nowrap}';
    document.head.appendChild(s);
  }
  fetch('/data/asked/' + m[1] + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (D) {
    if (!D || !D.c || !Array.isArray(D.q)) return;
    css();
    Object.keys(D.c).forEach(function (id) {
      var card = document.getElementById('r-' + id); if (!card || card.querySelector('.asked')) return;
      var body = card.querySelector('.lrowbody') || card, C = D.c[id], a = C.a || [], n = C.n || [], h = '';
      if (!a.length && !n.length) return;
      h += '<h4>What people ask</h4>';
      if (a.length) {
        h += '<dl>' + a.map(function (x) {
          var q = D.q[x[0]], u = String(x[2] || ''); if (!q || !/^https?:\/\//.test(u)) return '';
          return '<dt>' + esc(q) + '</dt><dd><blockquote>' + esc(x[1]) + '</blockquote><span class="asked-src">Their own website says this. <a href="' + esc(u) + '" rel="noopener noreferrer">See it on ' + esc(host(u)) + '</a></span></dd>';
        }).join('') + '</dl>';
      }
      if (n.length) {
        h += '<p class="asked-ask">' + (a.length ? 'Their website doesn\'t say. Ask when you call:' : 'Their website doesn\'t answer these. Ask when you call:') + '</p><ul>' +
          n.map(function (i) { return D.q[i] ? '<li>' + esc(D.q[i]) + '</li>' : ''; }).join('') + '</ul>';
      }
      h += '<p class="asked-when">Checked against their own website on ' + esc(D.when || '') + '. Things change, so call ahead.</p>';
      var box = document.createElement('div'); box.className = 'asked'; box.innerHTML = h;
      var full = null, ps = body.querySelectorAll('p');
      for (var i = 0; i < ps.length; i++) if (ps[i].querySelector('a[href^="/place/"]')) { full = ps[i]; break; }
      if (full && full.parentNode === body) body.insertBefore(box, full); else body.appendChild(box);
      if (a.length) {
        var sum = card.querySelector('summary');
        if (sum && !sum.querySelector('.asked-n')) { var t = document.createElement('span'); t.className = 'asked-n'; t.textContent = ' · ' + a.length + (a.length === 1 ? ' answer inside' : ' answers inside'); sum.appendChild(t); }
      }
    });
  }).catch(function () {});
})();
