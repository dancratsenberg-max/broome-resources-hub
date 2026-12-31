/* today-basics.js: "Food & Basics Today" (Dan's idea Dec 14-16, built by Sarge Dec 16, 2026).
   One live spot for what is happening TODAY: free meals and pantries open today, clothing closets,
   showers and other basics open today, free meals coming up (church suppers, holiday meals), and
   county events today. Reads the same data the Community Calendar uses (data/community-calendar.json),
   so both always agree. Optional: data/free-stuff.json (dated free-stuff posts) shows only when filed.
   Nothing is guessed: no time in the listing = "hours not listed"; every place says call before you go. */
(function () {
  'use strict';
  var TZ = 'America/New_York';
  var root = document.getElementById('tb-root');
  if (!root) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tel = function (s) { var m = /(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(String(s || '')); return m ? '+1' + m[1] + m[2] + m[3] : ''; };
  function nyParts(d) {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
    var o = {}; f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday];
    return { iso: o.year + '-' + o.month + '-' + o.day, dow: wd, min: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
  }
  var NOW = nyParts(new Date());
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function toMin(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function clock(t) { var m = toMin(t); if (m == null) return ''; var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + ' ' + ap; }
  function span(a, b) { var x = clock(a), y = clock(b); if (x && y && !(a === '00:00' && b === '23:59')) return x + ' to ' + y; if (a === '00:00' && b === '23:59') return 'All day'; return x ? 'From ' + x : 'Hours not listed'; }
  function dayName(iso) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }); }

  var SEL_OFF = 0, TOWN = '';
  function selDow() { return (NOW.dow + SEL_OFF) % 7; }
  function townOk(t) { return !TOWN || String(t || '').toLowerCase().indexOf(TOWN.toLowerCase()) >= 0; }
  // Dec 25 Sarge (Tally U1): on holidays weekly hours are not proof a place is open
  var HOLIDAY_DAYS = { '12-24': 'Christmas Eve', '12-25': 'Christmas Day', '12-26': 'the day after Christmas', '12-31': "New Year's Eve", '01-01': "New Year's Day", '07-04': 'the Fourth of July' };
  function holi(iso) { return HOLIDAY_DAYS[String(iso).slice(5, 10)] || ''; }
  function todayRows(D, cat) {
    var out = [];
    (D.weekly || []).forEach(function (w) {
      if (w.cat !== cat || !townOk(w.town || w.addr)) return;
      // Dec 17 Sarge: monthly slots ("3rd Wednesday") count only on that date; n = -1 means the last one in the month
      var iso = addDays(NOW.iso, SEL_OFF), dom = +iso.slice(8, 10), nth = Math.floor((dom - 1) / 7) + 1, isLast = addDays(iso, 7).slice(5, 7) !== iso.slice(5, 7);
      (w.days || []).concat((w.mdays || []).filter(function (x) { return x.n === nth || (x.n === -1 && isLast); })).forEach(function (x) {
        if (x.d !== selDow()) return;
        var s = toMin(x.start), e = toMin(x.end), st = 'later';
        // Dec 16 Sarge (Maxine audit): drop impossible slots (66:00, end before start); an all-day 00:00-23:59 slot is a
        // placeholder, not proof a place is open, so it shows as "Call for times".
        if ((s != null && (s < 0 || s >= 1440)) || (e != null && (e > 1440 || (s != null && e <= s)))) return;
        var allday = s === 0 && e != null && e >= 1439;
        if (allday && /24\s*\/\s*7|24 hours/i.test(w.hoursText || '')) { out.push({ w: w, x: x, st: 'now', s: -1 }); return; }
        if (allday) { s = null; e = null; }
        if (s != null && e != null) st = SEL_OFF ? 'later' : (NOW.min >= e ? 'done' : (NOW.min >= s ? 'now' : 'later'));
        else if (s == null) st = 'unknown';
        if (holi(iso) && (st === 'now' || st === 'later')) st = 'holiday';
        out.push({ w: w, x: x, st: st, s: s == null ? 9999 : s });
      });
    });
    var rank = { now: 0, later: 1, holiday: 2, unknown: 2, done: 3 };
    out.sort(function (a, b) { return rank[a.st] - rank[b.st] || a.s - b.s; });
    var seen = {};
    // same meal filed twice (same street address, same start): show it once
    return out.filter(function (r) { var k2 = String(r.w.addr || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 7) + '|' + r.x.start; if (seen[r.w.id] || (r.w.addr && seen[k2])) return false; seen[r.w.id] = 1; if (r.w.addr) seen[k2] = 1; return true; });
  }
  function badge(st) {
    if (st === 'tmr') return '<span class="tb-badge">Tomorrow</span>';
    if (st === 'holiday') return '<span class="tb-badge">Holiday: call first</span>';
    return st === 'now' ? '<span class="tb-badge tb-now">Open now</span>' : st === 'later' ? '<span class="tb-badge">' + (SEL_OFF ? esc(dayName(addDays(NOW.iso, SEL_OFF)).split(',')[0]) : 'Later today') + '</span>' :
      st === 'done' ? '<span class="tb-badge tb-done">Done for today</span>' : '<span class="tb-badge">Call for times</span>';
  }
  function placeCard(r) {
    var w = r.w, t = tel(w.phone), loc = [w.addr, w.town].filter(Boolean).join(', ');
    return '<li class="tb-item' + (r.st === 'done' ? ' is-done' : '') + '"><div class="tb-top">' + badge(r.st) + '<span class="tb-time">' + esc(span(r.x.start, r.x.end)) + '</span></div>' +
      '<b class="tb-name">' + esc(w.name) + '</b>' + (loc ? '<span class="tb-loc">' + esc(loc) + '</span>' : '') +
      '<span class="tb-acts">' + (t ? '<a href="tel:' + t + '">Call ' + esc(w.phone.split(/[;,]/)[0]) + '</a>' : '') +
      (w.page ? '<a href="/' + esc(w.page) + '">See the listing</a>' : '') +
      '<a href="/place/' + esc(w.id) + '">Full page</a></span></li>';
  }
  function noHoursCard(n) {
    var t = tel(n.phone);
    return '<li class="tb-item"><div class="tb-top"><span class="tb-badge">Call for hours</span></div><b class="tb-name">' + esc(n.name) + '</b>' +
      (n.town ? '<span class="tb-loc">' + esc(n.town) + '</span>' : '') + (n.hours ? '<span class="tb-loc tb-htxt">Their listing says: ' + esc(n.hours) + '</span>' : '') +
      '<span class="tb-acts">' + (t ? '<a href="tel:' + t + '">Call ' + esc(n.phone.split(/[;,]/)[0]) + '</a>' : '') + (n.page ? '<a href="/' + esc(n.page) + '">See the listing</a>' : '') +
      '<a href="/place/' + esc(n.id) + '">Full page</a></span></li>';
  }
  function moreBox(D, cat, label) {
    var m = (D.nohours || []).filter(function (n) { return n.cat === cat && townOk(n.town); });
    return m.length ? '<details class="tb-closed tb-moreplaces"><summary>' + label + ' (' + m.length + '): hours not listed, call first</summary><ul class="tb-list">' + m.map(noHoursCard).join('') + '</ul></details>' : '';
  }
  function eventCard(e) {
    var when = (e.date === NOW.iso ? 'Today' : e.date === addDays(NOW.iso, 1) ? 'Tomorrow' : '') ;
    return '<li class="tb-item"><div class="tb-top"><span class="tb-badge">' + (e.date < NOW.iso ? 'Today · still running' : esc(dayName(e.date)) + (when ? ' · ' + when : '')) + '</span>' +
      '<span class="tb-time">' + esc(e.start ? clock(e.start) + (e.end ? ' to ' + clock(e.end) : '') : (e.end_date && e.end_date > e.date ? 'Runs through ' + dayName(e.end_date) : 'Time not listed')) + '</span></div>' +
      '<b class="tb-name">' + esc(e.title) + '</b>' + (e.loc ? '<span class="tb-loc">' + esc(e.loc) + '</span>' : '') +
      '<span class="tb-acts">' + (e.url ? '<a href="' + esc(e.url) + '" target="_blank" rel="noopener">Details</a>' : '') +
      '<a href="/calendar/?d=' + esc(e.date) + '">On the calendar</a></span></li>';
  }
  function placeList(rows) {
    var open = rows.filter(function (r) { return r.st !== 'done'; }).map(placeCard), done = rows.filter(function (r) { return r.st === 'done'; }).map(placeCard);
    if (!done.length) return open;
    return open.concat(['</ul><details class="tb-closed"><summary>Already closed for today (' + done.length + ')</summary><ul class="tb-list">' + done.join('') + '</ul></details><ul class="tb-list">']);
  }
  function section(id, title, sub, items, empty) {
    return '<section class="tb-sec" id="' + id + '"><h2>' + title + '</h2>' + (sub ? '<p class="tb-sub">' + sub + '</p>' : '') +
      (items.length ? '<ul class="tb-list">' + items.join('') + '</ul>' : '<p class="tb-empty">' + empty + '</p>') + '</section>';
  }
  var LAST;
  function render(D, free) {
    LAST = [D, free];
    var dayIso = addDays(NOW.iso, SEL_OFF), dayLbl = SEL_OFF ? esc(dayName(dayIso)) : 'today';
    var food = todayRows(D, 'Food & meals'), basics = todayRows(D, 'Clothing & basics');
    var soon = (D.events || []).filter(function (e) { return /^Food/.test(e.cat || '') && e.date >= NOW.iso && e.date <= addDays(NOW.iso, 14); });
    var evToday = (D.events || []).filter(function (e) { return !/^Food/.test(e.cat || '') && e.date <= NOW.iso && (e.end_date || e.date) >= NOW.iso; });
    var openNow = food.filter(function (r) { return r.st === 'now'; }).length;
    var laterN = food.filter(function (r) { return r.st === 'later'; }).length;
    var towns = {}; (D.weekly || []).concat(D.nohours || []).forEach(function (w) { var t = String(w.town || '').replace(/\s*\d{5}(-\d{4})?$/, '').replace(/,?\s*(NY|PA)$/i, '').trim(); if (t && t.length < 30) towns[t] = 1; });
    var h = '<div class="tb-pick" role="group" aria-label="Pick a day">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var lbl = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayName(addDays(NOW.iso, i)).split(',')[0];
      return '<button type="button" data-off="' + i + '" aria-pressed="' + (i === SEL_OFF) + '">' + lbl + '</button>'; }).join('') + '</div>';
    var tl = Object.keys(towns).sort();
    if (tl.length > 1) h += '<label class="tb-town">Town: <select id="tb-town"><option value="">All towns</option>' + tl.map(function (t) { return '<option' + (t === TOWN ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>';
    h += '<p class="tb-date">' + esc(dayName(dayIso)) + ' · ' + (SEL_OFF ? food.length + ' food place' + (food.length === 1 ? '' : 's') + ' with hours that day' : openNow ? openNow + ' food place' + (openNow > 1 ? 's' : '') + ' open right now' : laterN ? 'Nothing open this minute; ' + laterN + ' open later today' : 'Times below are for today') + '</p>';
    if (holi(dayIso)) h += '<p class="tb-date" style="font-weight:700">' + esc(holi(dayIso)) + ': many places are closed or keep different hours. Regular weekly hours are shown as "Holiday: call first", so call before you go. Holiday meals are listed first. For help finding food or a warm place, call 2-1-1.</p>';
    if (!SEL_OFF && !openNow && !laterN) {
      // Dec 17 Sarge (Dan, looking at Jefferson at 9 PM): when today is over, show tomorrow right here instead of an empty page
      SEL_OFF = 1; var tmr = todayRows(D, 'Food & meals'); SEL_OFF = 0;
      var tHol = holi(addDays(NOW.iso, 1)); tmr.forEach(function (r) { r.st = tHol ? 'holiday' : 'tmr'; });/*Dec31 Tally: tomorrow's holiday counts too*/
      h += '<p class="tb-211">No food place with listed hours is open the rest of today. <a href="tel:211">Call 211</a> and ask what may be open tonight.</p>';
      if (tmr.length) h += '<section class="tb-sec tb-tomorrow" id="tb-tomorrow"><h2>Open tomorrow, ' + esc(dayName(addDays(NOW.iso, 1))) + '</h2><p class="tb-sub">' + (tHol ? esc(tHol) + ': many places are closed or keep different hours. These are regular weekly hours, so call before you go.' : 'Food places with listed hours tomorrow. Call before you go.') + '</p><ul class="tb-list">' + tmr.sort(function (a, b) { return String(a.x.start).localeCompare(String(b.x.start)); }).map(placeCard).join('') + '</ul></section>';
    }
    h += '<nav class="tb-jump" aria-label="On this page"><a href="#tb-food">Food &amp; meals</a><a href="#tb-soon">Free meals coming up</a><a href="#tb-basics">Clothing &amp; basics</a><a href="#tb-events">Happening today</a></nav>';
    h += section('tb-food', 'Food &amp; meals open ' + dayLbl, 'Pantries, community meals and food boxes with hours for ' + dayLbl + ', from each place\'s own listing.',
      placeList(food), 'Nothing with listed hours today. Try <a href="/topics/food-assistance.html">Food Assistance</a> or <a href="/topics/community-meals.html">Community Meals</a> and call ahead.');
    h = h.replace(/<\/section>$/, moreBox(D, 'Food & meals', 'More food places') + '</section>');
    h += section('tb-soon', 'Free meals coming up', 'Church suppers, holiday meals and other free food on a set date in the next two weeks.',
      soon.map(eventCard), 'No dated free meals listed for the next two weeks yet.');
    if (free && free.length) {
      h += section('tb-free', 'Free stuff posted this week', 'Free things people and groups posted locally. Check the post before you go; things go fast.',
        free.filter(function (f) { return !f.until || f.until >= NOW.iso; }).slice(0, 12).map(function (f) {
          return '<li class="tb-item"><div class="tb-top"><span class="tb-badge">' + esc(f.date ? dayName(f.date) : 'This week') + '</span></div><b class="tb-name">' + esc(f.title) + '</b>' +
            (f.where ? '<span class="tb-loc">' + esc(f.where) + '</span>' : '') + (f.url ? '<span class="tb-acts"><a href="' + esc(f.url) + '" target="_blank" rel="noopener">See the post</a></span>' : '') + '</li>';
        }), '');
    }
    h += section('tb-basics', 'Clothing, showers &amp; basics open ' + dayLbl, 'Clothing closets, hygiene pantries, showers and laundry help with hours ' + dayLbl + '.',
      placeList(basics), 'Nothing with listed hours today. See <a href="/topics/everyday-essentials.html">Everyday Essentials</a>.');
    h = h.replace(/<\/section>$/, moreBox(D, 'Clothing & basics', 'More clothing and basics places') + '</section>');
    h += section('tb-events', 'Happening today in the county', 'Events from the county feeds the Hub checks.',
      evToday.slice(0, 10).map(eventCard), 'No county events listed for today.');
    h += '<div class="tb-more"><a class="brhg-pill" href="/calendar/?f=food">Pick another day</a><a class="brhg-pill" href="/door/holidays.html">Holiday help</a>' + (root.getAttribute('data-stretch') ? '<a class="brhg-pill" href="' + esc(root.getAttribute('data-stretch')) + '">Stretch Your Dollar</a>' : '') + '<a class="brhg-pill" href="/tools/contact.html">Something wrong? Tell us</a></div>';
    h += '<p class="tb-note">Times come from each place\'s own listing. Places change: call before you go. We never guess a time; if one is missing it says so.</p>';
    root.innerHTML = h;
    [].forEach.call(root.querySelectorAll('.tb-pick button'), function (b) { b.onclick = function () { SEL_OFF = +b.getAttribute('data-off'); render.apply(null, LAST); var f = document.getElementById('tb-food'); if (f) f.scrollIntoView({ block: 'nearest' }); }; });
    var ts = document.getElementById('tb-town'); if (ts) ts.onchange = function () { TOWN = ts.value; render.apply(null, LAST); };
  }
  Promise.all([
    fetch('/data/community-calendar.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
    fetch('/data/free-stuff.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
  ]).then(function (a) { render(a[0], Array.isArray(a[1]) ? a[1] : (a[1] && a[1].items) || []); })
    .catch(function () { root.innerHTML = '<p class="tb-empty">Today\'s list could not load. Try the <a href="/calendar/?f=food">Community Calendar</a>.</p>'; });
})();
