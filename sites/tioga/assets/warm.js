/* warm.js: "Where to be warm, hour by hour" (Sarge, Dec 17; Dan's idea from experience: shelters put you out in the morning,
   so where can you be during the day: free meals, libraries, drop-in centers, the mall, the bus station).
   Data: /data/warm-places.json (tools/warm_build.py). Times only from each place's own listing; no time = call first. */
(function () {
  var root = document.getElementById('wm-root'); if (!root) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var tel = function (s) { var m = /(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(String(s || '')); return m ? '+1' + m[1] + m[2] + m[3] : ''; };
  function ny() { var f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short', month: 'numeric' }), o = {};
    f.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; }); return { dow: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday], min: (+o.hour % 24) * 60 + +o.minute, month: +o.month }; }
  function mins(t) { var x = /^(\d{1,2}):(\d{2})/.exec(t || ''); return x ? +x[1] * 60 + +x[2] : null; }
  function clock(m) { var h = Math.floor(m / 60) % 24, mm = m % 60, ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + ' ' + ap; }
  var NOW = ny(), WINTER = NOW.month >= 11 || NOW.month <= 3, DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var ORDER = ['warm', 'drop', 'library', 'meal', 'transit', 'mall', 'night'];
  var st = { day: NOW.dow, at: NOW.min, town: '' };
  /* OVERNIGHT_FIX (Dec 25 Sarge, Tally U5): hours that run past midnight count on both sides of it, and nightly
     hours written only in words ("8:00 PM - 8:00 AM every night", "check-in from 5 PM, checkout by 9 AM") are read too */
  function hm(s) { var x = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m/i.exec(s); if (!x) return null; var h = +x[1] % 12 + (/p/i.test(x[3]) ? 12 : 0); return (h < 10 ? '0' : '') + h + ':' + (x[2] || '00'); }
  function nightly(x) { if ((x.d || []).length) return x.d; var h = String(x.h || ''); if (!/every night|nightly|7 nights|each night|seven nights/i.test(h)) return [];
    var ts = h.match(/\d{1,2}(?::\d{2})?\s*[ap]\.?m/ig) || []; if (ts.length < 2) return []; var a = hm(ts[0]), b = hm(ts[1]); if (!a || !b) return [];
    return [0, 1, 2, 3, 4, 5, 6].map(function (d) { return [d, a, b]; }); }
  function slot(x, day, at) { var hit = null; nightly(x).forEach(function (s) { var a = mins(s[1]), b = mins(s[2]); if (a == null || b == null) return;
      if (b <= a && a !== 0) { if (s[0] === day && at >= a) hit = [a, b + 1440]; else if (s[0] === (day + 6) % 7 && at < b) hit = [a - 1440, b]; return; }
      if (s[0] !== day) return; if (at >= a && at < b) hit = [a, b]; }); return hit; }
  function render(D) {
    var off = (st.day - NOW.dow + 7) % 7, hd = (function () { var o = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).formatToParts(new Date(Date.now() + off * 864e5)).forEach(function (q) { o[q.type] = q.value; }); return o.month + '-' + o.day; })();
    /* HOLI (Dec 24, Tally ALL-20): on these days libraries, malls, drop-in centers and offices are usually closed; never call them open */
    var HOLI = { '12-24': 'Christmas Eve', '12-25': 'Christmas Day', '12-26': 'the day after Christmas', '12-31': "New Year's Eve", '1-1': "New Year's Day", '11-26': 'Thanksgiving', '7-4': 'the Fourth of July' }[hd];
    var items = D.items.filter(function (x) { return !(WINTER && /cooling cent/i.test(x.n) && !/warming/i.test(x.n)) && !/resid(ential)? ?tr(ea)?t|treatment unit|\bcredo\b|detox|inpatient/i.test(x.n); });
    var held = [];
    if (HOLI) { items = items.filter(function (x) { if (/^(library|mall|drop|transit)$/.test(x.k)) { held.push(x); return false; } return true; }); }
    var KL = {}; D.kinds.forEach(function (k) { KL[k[0]] = k[1]; });
    var towns = {}; items.forEach(function (x) { var t = String(x.t || '').replace(/\s*\d{5}.*$/, '').replace(/[.,\s]+$/, ''); if (t.length > 2 && !/phone|statewide|other|online/i.test(t)) towns[t] = 1; });
    var inTown = function (x) { return !st.town || (x.t || '').indexOf(st.town) === 0; };
    var open = items.filter(function (x) { return inTown(x) && slot(x, st.day, st.at); }).sort(function (a, b) { return ORDER.indexOf(a.k) - ORDER.indexOf(b.k); });
    var h = '<div class="wm-pick"><label>Day <select id="wm-day">' + [0, 1].map(function (i) { var d = (NOW.dow + i) % 7; return '<option value="' + d + '"' + (d === st.day ? ' selected' : '') + '>' + (i ? 'Tomorrow' : 'Today') + ' (' + DAYS[d] + ')</option>'; }).join('') + '</select></label>' +
      '<label>Time <select id="wm-at"><option value="' + NOW.min + '">Right now</option>' + [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map(function (hr) { return '<option value="' + hr * 60 + '"' + (st.at === hr * 60 ? ' selected' : '') + '>' + clock(hr * 60) + '</option>'; }).join('') + '</select></label>' +
      '<label>Town <select id="wm-town"><option value="">All towns</option>' + Object.keys(towns).sort().map(function (t) { return '<option' + (t === st.town ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label></div>';
    // the day at a glance: how many listed warm places are open each hour
    h += '<div class="wm-strip" aria-label="Open places through the day">' + [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].map(function (hr) {
      var n = items.filter(function (x) { return inTown(x) && x.k !== 'night' && slot(x, st.day, hr * 60); }).length;
      return '<button type="button" data-at="' + hr * 60 + '" class="' + (Math.floor(st.at / 60) === hr ? 'on' : '') + (n ? '' : ' none') + '"><b>' + clock(hr * 60).replace(':00', '') + '</b><span>' + n + ' open</span></button>'; }).join('') + '</div>';
    if (HOLI) h += '<p class="wm-empty" style="font-weight:600">Holiday hours (' + esc(HOLI) + '): libraries, malls, drop-in centers and many offices are closed or close early, so they are not shown as open. Call first before you go. If it is dangerously cold and you have nowhere to go, call 2-1-1 or use the after-hours shelter line below.</p>';
    h += '<section class="wm-sec"><h2>Open ' + (st.day === NOW.dow && st.at === NOW.min ? 'right now' : 'at ' + clock(st.at) + ' ' + (st.day === NOW.dow ? 'today' : 'tomorrow')) + '</h2>';
    h += open.length ? '<ul class="wm-list">' + open.map(function (x) { var s = slot(x, st.day, st.at), t = tel(x.p);
      return '<li class="wm-item"><span class="wm-k">' + esc(KL[x.k]) + '</span><b>' + esc(x.n) + '</b><span class="wm-loc">' + esc(x.a || x.t) + '</span><span class="wm-time">Open until ' + clock(s[1]) + '</span><span class="wm-acts">' + (t ? '<a href="tel:' + t + '">Call</a>' : '') + '<a href="/place/' + esc(x.id) + '">Full page</a></span></li>'; }).join('') + '</ul>'
      : '<p class="wm-empty">No listed warm place shows hours for this time. Try another hour above, or call 2-1-1. If it\'s dangerously cold and you have nowhere to go, use the after-hours line on the <a href="/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html">Shelter &amp; warming</a> page.</p>';
    h += '</section>';
    // places with no listed hours, by kind
    var noh = items.filter(function (x) { return inTown(x) && !nightly(x).length; });
    h += '<section class="wm-sec"><h2>Also warm, but call first</h2><p class="wm-sub">These don\'t list hours we can read. Many are open most days: call before you walk.</p>' + ORDER.map(function (k) {
      var g = noh.filter(function (x) { return x.k === k; }); if (!g.length) return '';
      return '<details class="wm-grp"><summary>' + esc(KL[k]) + ' (' + g.length + ')</summary><ul class="wm-list">' + g.map(function (x) { var t = tel(x.p);
        return '<li class="wm-item"><b>' + esc(x.n) + '</b><span class="wm-loc">' + esc(x.a || x.t) + '</span>' + (x.h ? '<span class="wm-time">Listing says: ' + esc(x.h) + '</span>' : '') + '<span class="wm-acts">' + (t ? '<a href="tel:' + t + '">Call</a>' : '') + '<a href="/place/' + esc(x.id) + '">Full page</a></span></li>'; }).join('') + '</ul></details>'; }).join('') + '</section>';
    h += '<p class="wm-note">Overnight shelters usually have a check-in time and a time you have to leave in the morning: ask when you call. Times here come from each place\'s own listing. Places change: call first. <a href="/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html">Shelter &amp; warming</a> · <a href="/today/">Food &amp; Basics Today</a> · <a href="/weather.html">Weather</a></p>';
    root.innerHTML = h;
    root.querySelector('#wm-day').onchange = function (e) { st.day = +e.target.value; render(D); };
    root.querySelector('#wm-at').onchange = function (e) { st.at = +e.target.value; render(D); };
    root.querySelector('#wm-town').onchange = function (e) { st.town = e.target.value; render(D); };
    [].forEach.call(root.querySelectorAll('.wm-strip button'), function (b) { b.onclick = function () { st.at = +b.getAttribute('data-at'); render(D); }; });
  }
  fetch('/data/warm-places.json?v=20261217a').then(function (r) { return r.json(); }).then(render).catch(function () { root.innerHTML = '<p class="wm-empty">The list could not load. Call 2-1-1, or see <a href="/door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html">Shelter &amp; warming</a>.</p>'; });
})();
