/* card-plus.js (Otis, R31): four things on every listing card.
   1 "Open right now" filter + status chip (from the card's own hours, only when they can be read with no guessing)
   2 "Often asked to bring" line by kind of place (not confirmed for the place: call to check)
   3 "Report a wrong listing" (opens the visitor's own email, addressed to the county inbox)
   4 one-tap Call, Directions, Text this
   Nothing is stored, logged or sent by this file. No crisis numbers here. */
(function () {
  'use strict';
  var DAYN = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var REJECT = /\b(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|last|every other|except|appointment|appt|varies|vary|call|seasonal|holiday|holidays|closed|summer|winter|school|dusk|dawn|sunset|sunrise|approximately|approx|about|until|after|before|then|or|if|when|weather|by|each|month|monthly|weekly|biweekly|year)\b/;
  var MONTH = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/;

  function tmin(tok) {
    tok = tok.trim();
    if (tok === 'noon') return { m: 720, mer: 'pm', has: true };
    if (tok === 'midnight') return { m: 1440, mer: 'am', has: true };
    var r = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(tok);
    if (!r) return null;
    var h = +r[1], mi = r[2] ? +r[2] : 0;
    if (h < 1 || h > 12 || mi > 59) return null;
    return { h: h, mi: mi, mer: r[3] || '', has: !!r[3] };
  }
  function toMin(t, mer) { if (t.m != null) return t.m; var h = t.h % 12; if (mer === 'pm') h += 12; return h * 60 + t.mi; }
  function parseRange(piece) {
    var r = /^(noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:-|to)\s*(noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)?)$/.exec(piece.trim());
    if (!r) return null;
    var a = tmin(r[1]), b = tmin(r[2]);
    if (!a || !b) return null;
    var bm = b.m != null ? b.mer : b.mer, aMer = a.mer;
    if (!b.has) return null;                       // end must say am/pm (or be noon)
    if (!a.has) { aMer = bm; }
    var s = toMin(a, aMer), e = toMin(b, bm);
    if (!a.has && s >= e && bm === 'pm') { s = toMin(a, 'am'); }
    if (!(s < e)) return null;
    return [s, e];
  }
  function parseDays(str) {
    str = str.trim();
    if (!str) return null;
    if (/^(daily|every day|7 days( a week)?)$/.test(str)) return [0, 1, 2, 3, 4, 5, 6];
    if (/^weekdays$/.test(str)) return [1, 2, 3, 4, 5];
    var out = [], rest = str.replace(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*(?:\s*-\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*)?/g, function (all, a, b) {
      var i = DAYN[a];
      if (b) { var j = DAYN[b], k = i; for (var n = 0; n < 7; n++) { out.push(k); if (k === j) break; k = (k + 1) % 7; } }
      else out.push(i);
      return '';
    });
    if (!out.length || /[a-z0-9]/.test(rest.replace(/\band\b/g, ''))) return null;
    return out;
  }
  // Returns [{day,a,b}] or null. null = cannot be read without guessing.
  function parseHours(text) {
    var t = String(text || '').toLowerCase().replace(/[–—−]/g, '-').replace(/\./g, '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 170) return null;
    t = t.replace(/^open\s+/, '').replace(/^hours:?\s*/, '');
    if (/^24 ?(hours|hrs)( a day)?(,? ?(7 days( a week)?|daily|every day))?$/.test(t)) {
      return [0, 1, 2, 3, 4, 5, 6].map(function (d) { return { day: d, a: 0, b: 1439 }; });
    }
    if (REJECT.test(t) || MONTH.test(t)) return null;
    var segs = t.split(';'), slots = [];
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i].trim(); if (!s) continue;
      var k = s.search(/\d|noon|midnight/);
      if (k < 1) return null;
      var days = parseDays(s.slice(0, k).replace(/[:,]\s*$/, '').replace(/[,\s]+$/, ''));
      if (!days) return null;
      var pieces = s.slice(k).split(/\s*(?:,|&|\band\b)\s*/);
      for (var p = 0; p < pieces.length; p++) {
        var rg = parseRange(pieces[p]); if (!rg) return null;
        for (var d = 0; d < days.length; d++) slots.push({ day: days[d], a: rg[0], b: rg[1] });
      }
    }
    return slots.length ? slots : null;
  }
  function clock() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      var g = function (k) { return parts.filter(function (x) { return x.type === k; })[0].value; };
      return { day: DAYS.indexOf(g('weekday')), min: +g('hour') * 60 + +g('minute') };
    } catch (e) { var d = new Date(); return { day: d.getDay(), min: d.getHours() * 60 + d.getMinutes() }; }
  }
  function fmt(m) { var h = Math.floor(m / 60) % 24, mi = m % 60, ap = h >= 12 ? 'PM' : 'AM', h12 = h % 12 || 12; return h12 + (mi ? ':' + (mi < 10 ? '0' : '') + mi : '') + ' ' + ap; }
  function status(slots, c) {
    var i, s;
    for (i = 0; i < slots.length; i++) { s = slots[i]; if (s.day === c.day && s.a <= c.min && c.min < s.b) return { state: 'open', text: s.b >= 1439 && s.a === 0 ? 'Open now (24 hours)' : 'Open now until ' + fmt(s.b) }; }
    for (i = 0; i < slots.length; i++) { s = slots[i]; if (s.day === c.day && s.a > c.min && s.a - c.min <= 90) return { state: 'soon', text: 'Opens ' + fmt(s.a) + ' today' }; }
    for (var add = 0; add < 8; add++) {
      var d = (c.day + add) % 7, best = null;
      for (i = 0; i < slots.length; i++) { s = slots[i]; if (s.day === d && (add > 0 || s.a > c.min) && (!best || s.a < best.a)) best = s; }
      if (best) return { state: 'later', text: 'Next: ' + (add === 0 ? 'today' : add === 1 ? 'tomorrow' : DAYS[d]) + ' ' + fmt(best.a) };
    }
    return { state: 'closed', text: '' };
  }

  var BRING = [
    [/food-assistance|food-and-community-meals|community-meals|groceries/, 'photo ID, something showing your address, and the number of people in your household. Many pantries and meals ask for none of these.'],
    [/dental|vision|medication|healthcare|rehabilitation|mental-health/, 'your insurance or Medicaid card, a photo ID, and a list of your medicines. Some places see people without insurance.'],
    [/addiction|meetings-and-support/, 'nothing is needed at many meetings. For a program, a photo ID and your insurance card help.'],
    [/emergency-shelter/, ''],
    [/housing/, 'photo ID, Social Security card, proof of income, and any lease or eviction papers you have.'],
    [/legal/, 'any court papers, notices or letters, a photo ID, and proof of income.'],
    [/employment|working/, 'a photo ID, a resume if you have one, and your work history and contact numbers.'],
    [/money-bills|banking|utilities/, 'photo ID, proof of income, your latest bill or notice, and your Social Security number if asked.'],
    [/seniors/, 'photo ID, your Medicare or insurance card, and proof of income if you are applying for help.'],
    [/veterans/, 'your discharge papers (DD-214) if you have them, a photo ID, and your VA card if you have one.'],
    [/child-care|pregnancy|young-people/, 'photo ID, the child’s birth certificate, shot records, and proof of income.'],
    [/education/, 'a photo ID, past school records if you have them, and proof of address.'],
    [/new-to-the-us/, 'any ID or papers you have, such as a passport or work card. Ask whether an interpreter is available.'],
    [/disability/, 'photo ID, benefit letters, and any paperwork about your condition or needs.']
  ];
  function bringFor() {
    var p = location.pathname.replace(/^.*\//, '') + ' ' + location.pathname;
    for (var i = 0; i < BRING.length; i++) if (BRING[i][0].test(p)) return BRING[i][1];
    return '';
  }
  function which() { var h = location.hostname, t = document.title || ''; return /^tioga\./.test(h) || (!/\.resourcehubs\.org$/.test(h) && /Tioga/.test(t)) ? 'tioga' : /^jefferson\./.test(h) || (!/\.resourcehubs\.org$/.test(h) && /Jefferson/.test(t)) ? 'jefferson' : 'broome'; }
  function inbox() { return which() + '@resourcehubs.org'; }
  function countyName() { var w = which(); return w === 'tioga' ? 'Tioga County, NY' : w === 'jefferson' ? 'Jefferson County, NY' : 'Broome County, NY'; }
  var HOURS_P = /(mon|tue|wed|thu|fri|sat|sun|daily|weekdays|24)/i;
  var ADDR = /^\d{1,5}[a-z]?\s+[A-Za-z0-9.' -]+?(\b(St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Boulevard|Ln|Lane|Way|Pl|Place|Ct|Court|Hwy|Highway|Pkwy|Route|Rte|Sq|Square|Cir|Circle|Terrace|Ter)\b|\bRoute\b)/i;

  function info(card) {
    var body = card.querySelector('.lrowbody') || card;
    var name = (card.querySelector('summary b') || card.querySelector('b') || {}).textContent || 'this listing';
    var ps = [].slice.call(body.querySelectorAll('p'));
    var tel = card.querySelector('summary a[href^="tel:"]') || body.querySelector('a[href^="tel:"]'), addr = '', slots = null, hoursText = '';
    var sched = card.getAttribute('data-schedule');
    if (sched && sched !== '[]') {
      try { var arr = JSON.parse(sched); var sl = []; arr.forEach(function (x) { var a = /^(\d\d):(\d\d)$/.exec(x.start || ''), b = /^(\d\d):(\d\d)$/.exec(x.end || ''); if (a && b && +x.day >= 0 && +x.day <= 6) { var A = +a[1] * 60 + +a[2], B = +b[1] * 60 + +b[2]; if (A < B) sl.push({ day: +x.day, a: A, b: B }); } }); if (sl.length === arr.length) slots = sl; } catch (e) {}
    }
    ps.forEach(function (p) {
      var t = (p.textContent || '').trim();
      if (!addr && ADDR.test(t) && t.length < 160) addr = t;
      if (!slots && !hoursText && HOURS_P.test(t) && t.length < 170 && !p.querySelector('a,button')) { var s = parseHours(t); if (s) { slots = s; hoursText = t; } }
    });
    return { name: name.trim(), id: (card.id || card.getAttribute('data-resource-id') || '').replace(/^r-/, '') /*R32*/, tel: tel ? tel.getAttribute('href') : '', addr: addr, slots: slots, body: body, text: body.textContent || '' };
  }

  var CSS = '[data-resource-card]{scroll-margin-top:8px}.cp-row{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 10px;padding:0 4px}html body div.cp-row>a,html body div.cp-row>button{font-family:"Schibsted Grotesk",Inter,system-ui,sans-serif!important;-webkit-text-fill-color:#14406e!important;font-weight:600;font-size:13.5px;line-height:1.2;min-height:36px;padding:8px 13px;border-radius:999px;border:1.5px solid #14406e;background:#fff!important;color:#14406e!important;text-decoration:none!important;cursor:pointer}html body div.cp-row>a:hover,html body div.cp-row>a:focus-visible{background:#14406e!important;color:#fff!important;-webkit-text-fill-color:#fff!important}.cp-chip{display:inline-block;margin-left:8px;padding:1px 9px;border-radius:999px;font-family:inherit;font-weight:700;font-size:12.5px;line-height:1.6;background:#e8f1fb;color:#0b3a73;white-space:nowrap}.cp-chip.open{background:#d9f3de;color:#0b5a21}.cp-chip.soon{background:#fff0cc;color:#6b4a00}.cp-bring{font-size:.92em;margin:.5em 0;padding:6px 10px;border-left:4px solid #e0b64a;background:rgba(255,243,220,.92);color:#222!important}.cp-bring b,.cp-bring small,html body .cp-bring small,html body .cp-bring b,html body p.cp-bring{color:#222!important;opacity:1!important}.cp-bar,.cp-bar label,.cp-bar .cp-note{font-family:"Schibsted Grotesk",Inter,system-ui,sans-serif!important}.cp-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:8px 0 12px;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.92);color:#14406e;border:1.5px solid #14406e}.cp-bar label{font-weight:700;color:#14406e!important;display:flex;gap:8px;align-items:center;cursor:pointer}.cp-bar input{width:20px;height:20px}.cp-note{flex:1 1 260px;font-size:.9em}.cp-hide{display:none!important}@media print{.cp-row,.cp-bar{display:none}}';

  function run() {
    var cards = [].slice.call(document.querySelectorAll('details[data-resource-card],[data-resource-card]')).filter(function (c) { return !c.getAttribute('data-cp'); });
    if (!cards.length) return;
    if (!document.getElementById('cp-style')) { var st = document.createElement('style'); st.id = 'cp-style'; st.textContent = CSS; document.head.appendChild(st); }
    var bring = bringFor(), clk = clock();
    cards.forEach(function (card) {
      card.setAttribute('data-cp', '1');
      var d = info(card);
      // chip + state
      var st = d.slots ? status(d.slots, clk) : null;
      card.setAttribute('data-cp-state', st ? st.state : 'unknown');
      var sum = card.querySelector('summary');
      if (st && st.text && sum) { var chip = document.createElement('span'); chip.className = 'cp-chip ' + st.state; chip.textContent = st.text; sum.appendChild(chip); }
      // what to bring
      if (bring && d.body && !/\bbring\b/i.test(d.text) && !/\bno (documentation|documents|paperwork|application|prescription|referral|id required|proof)|without (an? )?(application|paperwork|documentation|referral)|nothing to bring/i.test(d.text)) {
        var pb = document.createElement('p'); pb.className = 'cp-bring';
        pb.innerHTML = '<b>Often asked to bring:</b> ' + bring + ' <small>Not confirmed for this place. Call to check.</small>';
        var save = d.body.querySelector('button'); var host = save && save.closest('p') ? save.closest('p') : null;
        if (host && host.parentNode === d.body) d.body.insertBefore(pb, host); else d.body.appendChild(pb);
      }
      // quick row
      var row = document.createElement('div'); row.className = 'cp-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Quick actions for ' + d.name);
      if (d.tel) { var a = document.createElement('a'); a.href = d.tel; a.textContent = '☎ Call'; a.setAttribute('aria-label', 'Call ' + d.name); row.appendChild(a); }
      if (d.addr) { var m = document.createElement('a'); m.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d.addr + (/\b(NY|New York)\b/i.test(d.addr) ? '' : ', ' + countyName())); m.target = '_blank'; m.rel = 'noopener'; m.textContent = '➔ Directions'; m.setAttribute('aria-label', 'Directions to ' + d.name + ' (opens a map in a new tab)'); row.appendChild(m); }
      var link = location.origin + location.pathname + (d.id ? '#r-' + d.id : '');
      var tx = document.createElement('a'); tx.href = 'sms:?&body=' + encodeURIComponent(d.name + (d.addr ? ', ' + d.addr : '') + (d.tel ? ' ' + d.tel.replace('tel:', '') : '') + ' ' + link); tx.textContent = '✉ Text this'; tx.setAttribute('aria-label', 'Text the details of ' + d.name + ' to a phone'); row.appendChild(tx);
      var rp = document.createElement('a'); rp.href = 'mailto:' + inbox() + '?subject=' + encodeURIComponent('Hub listing correction: ' + d.name) + '&body=' + encodeURIComponent('Listing: ' + d.name + '\nListing ID: ' + d.id + '\nPage: ' + link + '\n\nWhat looks wrong (phone, address, hours, closed, other)?\n\n'); rp.textContent = '⚠ Report a wrong listing'; rp.setAttribute('aria-label', 'Report a wrong listing: ' + d.name + ' (opens your email)'); row.appendChild(rp);
      card.parentNode.insertBefore(row, card.nextSibling);
      card.setAttribute('data-cp-row', '1');
    });
    // a linked card (#r-...) must stay in view after rows and chips were added above it
    try { var hh = decodeURIComponent(location.hash.slice(1)); if (/^r-[A-Za-z0-9_-]+$/.test(hh) && !window.__cpScrolled) { var te = document.getElementById(hh); if (te) { window.__cpScrolled = 1; te.scrollIntoView({ block: 'start' }); } } } catch (e) {}
    // filter bar
    var first = cards[0];
    var known = cards.filter(function (c) { return c.getAttribute('data-cp-state') !== 'unknown'; }).length; /* Dec 24 audit F-035: no Open-now control when no hours can be read (search page) */
    if (cards.length >= 3 && known > 0 && !document.getElementById('cp-bar')) {
      var bar = document.createElement('div'); bar.className = 'cp-bar'; bar.id = 'cp-bar';
      bar.innerHTML = '<label><input type="checkbox" id="cp-open"> Open right now</label><span class="cp-note" id="cp-note" role="status" aria-live="polite">Hours can be read for ' + known + ' of ' + cards.length + ' places here. For the rest, call ahead.</span>';
      first.parentNode.insertBefore(bar, first);
      var cb = bar.querySelector('#cp-open'), note = bar.querySelector('#cp-note'), unhid = [];
      cb.addEventListener('change', function () {
        var all = [].slice.call(document.querySelectorAll('[data-resource-card][data-cp]'));
        if (cb.checked) {
          var n = 0;
          all.forEach(function (c) {
            var s = c.getAttribute('data-cp-state'), ok = s === 'open' || s === 'soon', row = c.nextSibling;
            if (ok) { n++; if (c.hidden) { c.hidden = false; unhid.push(c); } c.classList.remove('cp-hide'); if (row && row.classList) row.classList.remove('cp-hide'); }
            else { c.classList.add('cp-hide'); if (row && row.classList && row.classList.contains('cp-row')) row.classList.add('cp-hide'); }
          });
          note.textContent = n ? n + ' open or opening within 90 minutes, by the hours listed. Hours are listed for only ' + known + ' of ' + all.length + ' places here, so call ahead. Need help finding something? Call 211.' : 'Nothing here is listed as open right now. Hours are listed for only ' + known + ' of ' + all.length + ' places here, so others may be open: turn this off and call ahead. Need help finding something? Call 211.';
        } else {
          all.forEach(function (c) { c.classList.remove('cp-hide'); var r = c.nextSibling; if (r && r.classList) r.classList.remove('cp-hide'); });
          unhid.forEach(function (c) { c.hidden = true; }); unhid = [];
          note.textContent = 'Hours can be read for ' + known + ' of ' + all.length + ' places here. For the rest, call ahead.';
        }
      });
    }
  }
  window.BRHCardPlus = { parseHours: parseHours, status: status, run: run };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  window.addEventListener('load', function () { setTimeout(run, 400); });
  var timer = 0;
  if (window.MutationObserver) new MutationObserver(function () { if (timer) return; timer = setTimeout(function () { timer = 0; run(); }, 400); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
})();

/* R32: the 'Find a folder' box only looks at topic names. Tell people how to find a business by name. */
(function(){'use strict';
  function go(){var f=document.getElementById('brh6-folder-search');if(!f||f.getAttribute('data-r32'))return;f.setAttribute('data-r32','1');
    var n=document.createElement('p');n.className='cp-folder-note';n.hidden=true;n.setAttribute('role','status');
    n.style.cssText='margin:6px 0;font:inherit';
    f.insertAdjacentElement('afterend',n);
    f.addEventListener('input',function(){var v=f.value.trim();if(v.length<2){n.hidden=true;return}
      n.hidden=false;n.textContent='';n.appendChild(document.createTextNode('This box finds topics. To find a business or place by name, '));
      var a=document.createElement('a');a.href='/search.html?q='+encodeURIComponent(v);a.textContent='search every listing for \u201c'+v+'\u201d';n.appendChild(a);n.appendChild(document.createTextNode('.'))})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
/* Dec 28 Sarge (Tally U9): on phones, folders and filters fold into closed rows so the first listing is on the first screen */
(function(){try{if(!matchMedia('(max-width:760px)').matches)return;
function fold(el,label){if(!el||el.closest('details.u9-fold'))return;var d=document.createElement('details');d.className='u9-fold';d.style.cssText='margin:6px 0;border:1px solid rgba(255,255,255,.3);border-radius:12px;padding:6px 10px';var s=document.createElement('summary');s.textContent=label;s.style.cssText='cursor:pointer;font-weight:700;min-height:40px;display:flex;align-items:center';el.parentNode.insertBefore(d,el);d.appendChild(s);d.appendChild(el)}
function go(){fold(document.querySelector('aside.brh5-left'),'Other folders in this section');fold(document.getElementById('p14'),'Filter by town, day or keyword')}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()}catch(e){}})();
