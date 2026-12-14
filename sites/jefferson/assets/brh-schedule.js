/* brh-schedule.js — one day-and-time search for every category with schedules.
   Zero dependencies. Works on the schedule shape the site already bakes into every
   listing: data-schedule='[{"day":0-6 (Sun=0),"start":"HH:MM","end":"HH:MM"}]'.
   "end" may be left out for things that only have a start time (most meetings).

   Used by: the category template (Open hours view + day/time filters) and
   schedule-demo.html (food, support groups, AA). Load it before the page script:
     <script src="/assets/brh-schedule.js"></script>
   Then everything is on window.BRHSchedule. Clock is always Jefferson County time. */
(function () {
  'use strict';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var SHORT = DAYS.map(function (d) { return d.slice(0, 3); });
  var TZ = 'America/New_York';
  var HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  var SOON = 90;       // "starting soon" = starts within this many minutes
  var MEETING = 60;    // a slot with no end time counts as running this long
  var PERIODS = { morning: [0, 720, 'Morning (before noon)'], afternoon: [720, 1020, 'Afternoon (noon to 5)'], evening: [1020, 1440, 'Evening (5 PM on)'] };

  function min(t) { if (!HHMM.test(t || '')) return NaN; var p = t.split(':'); return +p[0] * 60 + +p[1]; }

  // Jefferson County day and minute, whatever time zone the phone is set to.
  function clock(date) {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date || new Date());
      var get = function (k) { return parts.filter(function (x) { return x.type === k; })[0].value; };
      return { day: DAYS.indexOf(get('weekday')), min: +get('hour') * 60 + +get('minute') };
    } catch (e) { var d = date || new Date(); return { day: d.getDay(), min: d.getHours() * 60 + d.getMinutes() }; }
  }

  /* Check a listing's schedule. If ANY slot is broken (a time like "74:00", an end before
     its start), none of that listing's times are trusted: it shows as "Hours need checking"
     instead of showing wrong hours. Returns { slots, check }. Cached on the array. */
  function clean(raw) {
    if (!Array.isArray(raw) || !raw.length) return { slots: [], check: false };
    if (raw._brh) return raw._brh;
    var bad = false, out = [];
    raw.forEach(function (s) {
      var d = Number(s && s.day), a = min(s && s.start), b = s && s.end != null && s.end !== '' ? min(s.end) : null;
      if (!(d >= 0 && d <= 6 && d % 1 === 0) || isNaN(a) || (b !== null && (isNaN(b) || b <= a))) { bad = true; return; }
      out.push({ day: d, start: s.start, end: b === null ? null : s.end, a: a, b: b === null ? a + MEETING : b, noEnd: b === null });
    });
    out.sort(function (x, y) { return x.day - y.day || x.a - y.a; });
    var r = bad ? { slots: [], check: true } : { slots: out, check: false };
    try { Object.defineProperty(raw, '_brh', { value: r }); } catch (e) {}
    return r;
  }

  function fmt(t) { var m = typeof t === 'number' ? t : min(t); if (isNaN(m)) return ''; var h = Math.floor(m / 60) % 24, mm = m % 60;
    if (m === 720) return 'Noon'; return (h % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function span(s) { return s.noEnd ? 'starts ' + fmt(s.a) : s.a === 0 && s.b >= 1439 ? 'open 24 hours' : fmt(s.a) + '–' + fmt(s.b); }

  function isOpen(s, c) { return s.day === c.day && s.a <= c.min && c.min < s.b; }
  function startsSoon(s, c) { return s.day === c.day && s.a > c.min && s.a - c.min <= SOON; }

  // One plain line for a card: "Open now until 3:00 PM", "Starts 7:00 PM today", "Next: Tue 9:30 AM".
  function status(raw, c) {
    var k = clean(raw); c = c || clock();
    if (k.check) return { state: 'check', text: 'Hours need checking. Call ahead.' };
    if (!k.slots.length) return { state: 'unknown', text: 'Hours not listed. Call ahead.' };
    var s, i;
    for (i = 0; i < k.slots.length; i++) { s = k.slots[i]; if (isOpen(s, c)) return { state: 'open', text: s.noEnd ? 'Started at ' + fmt(s.a) : 'Open now until ' + fmt(s.b) }; }
    for (i = 0; i < k.slots.length; i++) { s = k.slots[i]; if (startsSoon(s, c)) return { state: 'soon', text: (s.noEnd ? 'Starts ' : 'Opens ') + fmt(s.a) + ' today' }; }
    for (var add = 0; add < 8; add++) {
      var d = (c.day + add) % 7;
      for (i = 0; i < k.slots.length; i++) { s = k.slots[i]; if (s.day === d && (add > 0 || s.a > c.min))
        return { state: 'later', text: 'Next: ' + (add === 0 ? 'today' : add === 1 ? 'tomorrow' : DAYS[d]) + ' ' + fmt(s.a) }; }
    }
    return { state: 'unknown', text: 'Hours not listed. Call ahead.' };
  }

  // Group the same hours on different days: "Mon, Wed, Fri · 9:00 AM–12:30 PM".
  function lines(raw) {
    var k = clean(raw), g = {}, order = [];
    k.slots.forEach(function (s) { var key = span(s); if (!g[key]) { g[key] = []; order.push(key); } if (g[key].indexOf(s.day) < 0) g[key].push(s.day); });
    return order.map(function (key) { var ds = g[key]; return (ds.length === 7 ? 'Every day' : ds.length === 5 && ds.join() === '1,2,3,4,5' ? 'Mon–Fri' : ds.map(function (d) { return SHORT[d]; }).join(', ')) + ' · ' + key; });
  }

  /* The filter. f = { days: [0-6...] (empty = any day), today: bool, now: bool,
     period: '' | 'morning' | 'afternoon' | 'evening', unknown: bool }
     A listing matches if ONE of its slots fits every part that is set. */
  function blank() { return { days: [], today: false, now: false, period: '', unknown: false }; }
  function active(f) { return !!(f && (f.days.length || f.today || f.now || f.period)); }
  function matches(raw, f, c) {
    if (!active(f)) return true;
    var k = clean(raw); c = c || clock();
    if (!k.slots.length) return !!f.unknown && !f.now;
    var days = f.today ? [c.day] : f.days, r = f.period && PERIODS[f.period];
    return k.slots.some(function (s) {
      if (days.length && days.indexOf(s.day) < 0) return false;
      if (f.now && !(isOpen(s, c) || startsSoon(s, c))) return false;
      if (r && !(s.a < r[1] && s.b > r[0])) return false;
      return true;
    });
  }
  function describe(f) {
    if (!active(f)) return '';
    var p = [];
    if (f.now) p.push('Open now or soon'); else if (f.today) p.push('Today');
    else if (f.days.length) p.push(f.days.length === 7 ? 'Any day' : f.days.map(function (d) { return SHORT[d]; }).join(', '));
    if (f.period) p.push(PERIODS[f.period][2].split(' (')[0].toLowerCase());
    return p.join(', ');
  }
  // Compact form for a single <select>: '', 'now', 'today', '0'..'6'.
  function fromSelect(v, period, keep) { var f = blank(); if (keep) f.unknown = !!keep.unknown; if (v === 'now') f.now = true; else if (v === 'today') f.today = true; else if (v !== '' && v != null) f.days = [+v]; f.period = period || ''; return f; }
  function selectOptions(any) { var c = clock(); return '<option value="">' + (any || 'Any day or time') + '</option><option value="now">Open now or starting soon</option><option value="today">Today (' + DAYS[c.day] + ')</option>' + DAYS.map(function (d, i) { return '<option value="' + i + '">' + d + '</option>'; }).join(''); }
  function periodOptions() { return '<option value="">Any time of day</option>' + Object.keys(PERIODS).map(function (k) { return '<option value="' + k + '">' + PERIODS[k][2] + '</option>'; }).join(''); }

  // Full filter bar (pills). Calls onChange(f) on every change. Uses hub-glass classes.
  function bar(el, f, onChange) {
    var c = clock();
    function draw() {
      el.innerHTML = '<div class="brhs-row" role="group" aria-label="Day">' +
        '<button type="button" class="brhg-pill" data-w="now" aria-pressed="' + f.now + '">Open now or soon</button>' +
        '<button type="button" class="brhg-pill" data-w="today" aria-pressed="' + (f.today && !f.now) + '">Today</button>' +
        DAYS.map(function (d, i) { return '<button type="button" class="brhg-pill" data-d="' + i + '" aria-pressed="' + (!f.today && !f.now && f.days.indexOf(i) >= 0) + '" aria-label="' + d + '">' + SHORT[i] + (i === c.day ? ' ·' : '') + '</button>'; }).join('') +
        '</div><div class="brhs-row"><label class="brhs-lab">Time of day <select class="brhg-input" data-p>' + periodOptions() + '</select></label>' +
        '<label class="brhs-chk"><input type="checkbox" data-u' + (f.unknown ? ' checked' : '') + '> Include places with no hours listed</label>' +
        (active(f) ? '<button type="button" class="brhg-pill" data-w="clear">Any day or time</button>' : '') + '</div>';
      el.querySelector('[data-p]').value = f.period;
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.w === 'now') { f.now = !f.now; f.today = false; f.days = []; }
      else if (b.dataset.w === 'today') { f.today = !f.today; f.now = false; f.days = []; }
      else if (b.dataset.w === 'clear') { var u = f.unknown; Object.assign(f, blank()); f.unknown = u; }
      else if (b.dataset.d != null) { var d = +b.dataset.d, i = f.days.indexOf(d); f.now = f.today = false; if (i < 0) f.days.push(d); else f.days.splice(i, 1); }
      draw(); onChange(f);
    });
    el.addEventListener('change', function (e) {
      if (e.target.matches('[data-p]')) f.period = e.target.value;
      if (e.target.matches('[data-u]')) f.unknown = e.target.checked;
      draw(); onChange(f);
    });
    draw();
    return { set: function (n) { Object.assign(f, n); draw(); }, state: f };
  }

  /* Open hours view: one row per listing, bars from 6 AM to 10 PM, today's "now" line.
     items: [{ id, name, sch }]. Returns HTML. */
  function timeline(items, day, opt) {
    opt = opt || {}; var c = clock(), S = 6 * 60, E = 22 * 60;
    var p = function (v) { return Math.max(0, Math.min(100, (v - S) / (E - S) * 100)); };
    var esc = opt.esc || function (s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
    var rows = items.map(function (it) { return { it: it, s: clean(it.sch).slots.filter(function (s) { return s.day === day; }) }; })
      .filter(function (r) { return r.s.length; }).sort(function (x, y) { return x.s[0].a - y.s[0].a || String(x.it.name).localeCompare(y.it.name); });
    if (!rows.length) return '<p class="brhs-empty">Nothing listed for ' + DAYS[day] + (opt.empty ? '. ' + opt.empty : '.') + '</p>';
    return '<div class="brhs-wk brhg-panel">' + rows.map(function (r) {
      return '<button type="button" class="brhs-nm" data-id="' + esc(r.it.id) + '" title="' + esc(r.it.name) + '">' + esc(r.it.name) + '</button><div class="brhs-tr" aria-label="' + esc(r.s.map(span).join(', ')) + '">' +
        r.s.map(function (s) { var on = day === c.day && (isOpen(s, c) || startsSoon(s, c)); return '<s class="' + (on ? 'now' : '') + (s.noEnd ? ' start' : '') + '" style="left:' + p(s.a) + '%;width:' + Math.max(1.5, p(s.b) - p(s.a)) + '%" title="' + esc(span(s)) + '"></s>'; }).join('') +
        (day === c.day && c.min > S && c.min < E ? '<u style="left:' + p(c.min) + '%"></u>' : '') + '</div>';
    }).join('') + '<div class="brhs-axis"><span>6 AM</span><span>9</span><span>Noon</span><span>3 PM</span><span>6</span><span>9 PM</span></div></div>';
  }

  window.BRHSchedule = { DAYS: DAYS, SHORT: SHORT, PERIODS: PERIODS, clock: clock, clean: clean, fmt: fmt, status: status, lines: lines,
    blank: blank, active: active, matches: matches, describe: describe, fromSelect: fromSelect, selectOptions: selectOptions, periodOptions: periodOptions,
    bar: bar, timeline: timeline };
})();
