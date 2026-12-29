/* refine-sub.js: "Narrow it down" on every subfolder page (Sarge, Dec 17; Dan's idea).
   Chips fit the folder: a park can be "Playground" or "Swimming", a plumber "24/7 emergency", a pantry "No ID needed".
   Plus day open (from each place's own hours) and town. Data: /data/refine/<folder>.json (tools/refine/build_refine.py).
   Nothing is guessed: a place shows under a chip only if its own listing says so. */
(function () {
  'use strict';
  var m = /\/sub\/([a-z0-9-]+?)(?:\.html)?$/.exec(location.pathname); if (!m) return;
  var slug = m[1], anchor = document.getElementById('su-count') || document.querySelector('.su-band');
  if (!anchor) return;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function ny() { var f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }), o = {};
    f.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; }); return { dow: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday], min: (+o.hour % 24) * 60 + +o.minute }; }
  function mins(t) { var x = /^(\d{1,2}):(\d{2})/.exec(t || ''); return x ? +x[1] * 60 + +x[2] : null; }
  fetch('/data/refine/' + slug + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (D) {
    var rows = [].slice.call(document.querySelectorAll('details.lrow[id^="r-"]'));
    if (rows.length < 4) return;
    var towns = {}; rows.forEach(function (r) { var t = (r.getAttribute('data-town') || '').replace(/\s*\d{5}.*$/, '').trim(); if (t) towns[t] = (towns[t] || 0) + 1; r._town = t; r._id = r.id.slice(2); });
    var hasDays = Object.keys(D.d || {}).length >= 2, tl = Object.keys(towns).sort();
    if (!D.f.length && !hasDays && tl.length < 2) return;
    var DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], now = ny();
    var box = document.createElement('section'); box.className = 'rf-box'; box.setAttribute('aria-label', 'Narrow it down');
    var h = '<div class="rf-head"><b>Narrow it down</b><span class="rf-n" aria-live="polite"></span><button type="button" class="rf-clear" hidden>Clear</button></div><div class="rf-row">';
    if (hasDays) h += '<label>When: <select class="rf-day"><option value="">Any day</option><option value="now">Open right now</option><option value="' + now.dow + '">Today</option>' +
      DN.map(function (d, i) { return '<option value="' + i + '">' + d + '</option>'; }).join('') + '</select></label>';
    if (tl.length > 1) h += '<label>Town: <select class="rf-town"><option value="">All towns</option>' + tl.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></label>';
    h += '</div>';
    if (D.f.length) h += '<div class="rf-chips">' + D.f.map(function (f) { return '<button type="button" aria-pressed="false" data-k="' + esc(f[0]) + '">' + esc(f[1]) + '</button>'; }).join('') + '</div>';
    h += '<label class="rf-nohrs" hidden><input type="checkbox" class="rf-keep"> Also show places with no hours listed (call first)</label>';
    box.innerHTML = h; anchor.parentNode.insertBefore(box, anchor.nextSibling);
    var daySel = box.querySelector('.rf-day'), townSel = box.querySelector('.rf-town'), keep = box.querySelector('.rf-keep'), nohrs = box.querySelector('.rf-nohrs');
    function apply() {
      var on = [].slice.call(box.querySelectorAll('.rf-chips [aria-pressed="true"]')).map(function (b) { return b.getAttribute('data-k'); });
      var dv = daySel ? daySel.value : '', tv = townSel ? townSel.value : '', n = 0, noh = 0, any0 = !!(on.length || dv || tv);
      rows.forEach(function (r) {
        var ok = true, ks = D.p[r._id] || [], sc = D.d[r._id];
        on.forEach(function (k) { if (ks.indexOf(k) < 0) ok = false; });
        if (ok && tv && r._town !== tv) ok = false;
        if (ok && dv) {
          if (!sc) { noh++; ok = keep && keep.checked; }
          else ok = sc.some(function (x) { if (dv === 'now') { var s = mins(x[1]), e = mins(x[2]); return x[0] === now.dow && s != null && e != null && now.min >= s && now.min < e; } return x[0] === +dv; });
        }
        r.classList.toggle('rf-hide', !ok); if (ok) n++;
      });
      // the older Refine panel shows 25 at a time; while these filters are on, show every match instead
      var more = document.getElementById('p14-more');
      if (any0) { rows.forEach(function (r) { r.hidden = false; }); if (more) more.style.display = 'none'; }
      else if (box._was) { if (more) more.style.display = ''; var q14 = document.querySelector('#p14 input[type=search]'); if (q14) q14.dispatchEvent(new Event('input', { bubbles: true })); }
      box._was = any0;
      if (nohrs) nohrs.hidden = !dv || !noh;
      var any = on.length || dv || tv; box.querySelector('.rf-clear').hidden = !any;
      box.querySelector('.rf-n').textContent = any ? n + ' of ' + rows.length + ' places' : rows.length + ' places';
      /* Dec 28 Sarge (Tally U19): the count line under the older filter box says the same thing */
      var st14 = document.querySelector('#p14 [role=status]'); if (st14 && any0) st14.textContent = 'Showing ' + n + ' of ' + rows.length + ' listings (narrowed by the choices above)';
    }
    box.addEventListener('click', function (e) { var b = e.target.closest('.rf-chips button'); if (b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); apply(); }
      if (e.target.closest('.rf-clear')) { [].forEach.call(box.querySelectorAll('[aria-pressed="true"]'), function (x) { x.setAttribute('aria-pressed', 'false'); }); if (daySel) daySel.value = ''; if (townSel) townSel.value = ''; apply(); } });
    box.addEventListener('change', apply); apply();
  }).catch(function () {});
})();
