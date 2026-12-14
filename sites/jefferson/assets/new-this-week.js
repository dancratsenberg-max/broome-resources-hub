/* new-this-week.js (Otis, R31): "New this week" strip on the homepage.
   Reads /data/new-this-week.json: {"items":[{"t":"Title","u":"/sub/page.html#r-P-1234","n":"one short line","d":"2026-12-09"}]}
   Shows items added in the last 7 days, newest first, at most 6. If the file is missing, empty or all old, the strip stays hidden.
   Text is set as plain text. Links must start with / or ./ or https://. Nothing is stored or sent. No crisis numbers. */
(function () {
  'use strict';
  var box = document.getElementById('brh-new'); if (!box) return;
  function ok(u) { return /^(\/(?!\/)|\.\/|https:\/\/)/.test(u || ''); }
  function days(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]); var n = new Date(); var today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((today - t) / 86400000); }
  var o = ''; try { o = new URLSearchParams(location.search).get('newdate') || ''; } catch (e) {}
  fetch('/data/new-this-week.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    var items = (j && j.items || []).filter(function (x) { var a = days(x.d); return x && x.t && a !== null && a >= 0 && a <= 7; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 6);
    if (!items.length) return;
    var h = document.createElement('h2'); h.textContent = 'New this week';
    var ul = document.createElement('ul'); ul.style.cssText = 'margin:6px 0 0;padding-left:20px';
    items.forEach(function (x) {
      var li = document.createElement('li'); li.style.margin = '4px 0';
      if (ok(x.u)) { var a = document.createElement('a'); a.href = x.u; a.textContent = x.t; li.appendChild(a); } else li.appendChild(document.createTextNode(x.t));
      if (x.n) li.appendChild(document.createTextNode(' — ' + x.n));
      ul.appendChild(li);
    });
    box.style.cssText = 'margin:14px 0;padding:14px 16px;border-radius:14px';
    h.style.cssText = 'margin:0 0 4px;font-size:1.15rem';
    box.appendChild(h); box.appendChild(ul); box.hidden = false;
  }).catch(function () {});
})();
