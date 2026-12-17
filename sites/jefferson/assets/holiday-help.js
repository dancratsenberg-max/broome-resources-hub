/* holiday-help.js: everything for the holidays on one page (Sarge, Dec 17). Data: /data/holiday-help.json (tools/holiday_build.py).
   Only what each listing and the Community Calendar say. Every place: call first. */
(function () {
  var main = document.querySelector('main'); if (!main) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tel(s) { var m = /(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(String(s || '')); return m ? '+1' + m[1] + m[2] + m[3] : ''; }
  function card(x) { var t = tel(x.p);
    return '<li class="hh-item"><b>' + esc(x.n) + '</b>' + (x.t ? '<span class="hh-loc">' + esc(x.t) + '</span>' : '') + (x.w ? '<span class="hh-w">' + esc(x.w) + '</span>' : '') +
      (x.h ? '<span class="hh-loc">Hours listed: ' + esc(x.h) + '</span>' : '') + '<span class="hh-acts">' + (t ? '<a href="tel:' + t + '">Call ' + esc(x.p.split(/[;,]/)[0]) + '</a>' : '') +
      '<a href="/place/' + esc(x.id) + '">Full page</a></span></li>'; }
  fetch('/data/holiday-help.json?v=20261217a').then(function (r) { return r.json(); }).then(function (D) {
    var h = '<section class="hh-box" id="holiday-help"><h2>Holiday help, all in one place</h2><p class="hh-sub">From the Hub\'s listings and Community Calendar. Programs fill up and dates change: call first.</p>';
    if (D.dated && D.dated.length) h += '<h3>Free holiday meals coming up</h3><ul class="hh-list">' + D.dated.map(function (e) {
      return '<li class="hh-item"><b>' + esc(e.title) + '</b><span class="hh-loc">' + esc(new Date(e.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })) + (e.loc ? ' · ' + esc(e.loc) : '') + '</span><span class="hh-acts">' + (e.url ? '<a href="' + esc(e.url) + '" target="_blank" rel="noopener">Details</a>' : '') + '<a href="/calendar/?d=' + esc(e.date) + '">On the calendar</a></span></li>'; }).join('') + '</ul>';
    D.groups.forEach(function (g) {
      var now = g.items.filter(function (x) { return !x.past; }), was = g.items.filter(function (x) { return x.past; });
      h += '<h3>' + esc(g.label) + '</h3>' + (now.length ? '<ul class="hh-list">' + now.map(card).join('') + '</ul>' : '') +
        (was.length ? '<details class="hh-past"><summary>Already happened this season (' + was.length + '): check for next year</summary><ul class="hh-list">' + was.map(card).join('') + '</ul></details>' : '') + (g.items.length ? '' :
        '<p class="hh-empty">Nothing listed here yet for this county. Call 2-1-1 and ask what\'s running this season, or <a href="/tools/contact.html">tell us about a program</a>.</p>');
    });
    h += '<p class="hh-sub">Also: <a href="/today/">Food &amp; Basics Today</a> · <a href="/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html">Shelter &amp; warming</a> · <a href="/specials/volunteering/index.html">Volunteer this season</a></p></section>';
    var tiles = main.querySelector('.tiles'); if (tiles) tiles.insertAdjacentHTML('afterend', h); else main.insertAdjacentHTML('beforeend', h);
  }).catch(function () {});
})();
