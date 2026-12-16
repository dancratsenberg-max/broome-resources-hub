/* sub-universal.js: find-in-this-folder box for the universal subfolder page (Sarge, Dec 16, 2026).
   Filters the listing cards already on the page by name, town, service or address. */
(function () {
  'use strict';
  var q = document.getElementById('su-q'), out = document.getElementById('su-count');
  if (!q) return;
  var t;
  q.addEventListener('input', function () {
    clearTimeout(t);
    t = setTimeout(function () {
      var v = q.value.trim().toLowerCase(), cards = document.querySelectorAll('.brh5-content details.lrow'), n = 0;
      cards.forEach(function (c) {
        var hit = !v || c.textContent.toLowerCase().indexOf(v) >= 0;
        c.style.display = hit ? '' : 'none';
        if (hit) n++;
      });
      out.textContent = v ? (n ? 'Showing ' + n + ' of ' + cards.length + ' listings' : 'Nothing here matches. Try the search at the top for the whole Hub.') : '';
    }, 150);
  });
})();
