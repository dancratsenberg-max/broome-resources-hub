/* phone-home.js: the phone home screen Dan approved Dec 16, 2026 (built by Sarge into the real homepage).
   On phones (700px and narrower) the homepage gets:
   - a swipeable card row under the picture: Weather, Food & Basics Today, Today in the county, Yesterday's News,
     seasonal cards (Shelter & warming Nov-Mar, Holiday help mid-Nov to early Jan), then the specials this county has
   - a fixed bottom bar with four doors (Home, Find My Situation, Urgent, My List) that hides while you scroll down
     and comes back when you scroll up
   - a shorter button row (My List lives in the bottom bar; My stuff and the tour stay in the menus)
   Cards come from window.BRH_PHONE (set per county by the build), so a county only shows pages it has.
   Desktop is untouched. */
(function () {
  'use strict';
  var C = window.BRH_PHONE || {};
  if (document.body.getAttribute('data-page') !== 'home') return;
  var phone = window.matchMedia('(max-width:700px)').matches;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var now = new Date(), m = now.getMonth() + 1, d = now.getDate();
  var md = m * 100 + d;
  var inWinter = md >= 1101 || md <= 331, inHoliday = md >= 1115 || md <= 106;

  var cards = [{ k: 'wx', icon: '⛅', t: 'Weather', s: '', u: '/weather.html', img: C.wx_img || '' }];
  (C.cards || []).forEach(function (c) {
    if (c.season === 'winter' && !inWinter) return;
    if (c.season === 'holiday' && !inHoliday) return;
    cards.push(c);
  });
  var row = document.createElement('nav');
  row.className = 'ph-cards';
  row.setAttribute('aria-label', 'Quick looks');
  row.innerHTML = cards.map(function (c) {
    return '<a class="ph-card' + (c.img ? ' ph-has-pic' : '') + (c.season ? ' ph-season' : '') + '" href="' + esc(c.u) + '"' + (c.k ? ' data-k="' + esc(c.k) + '"' : '') + '>' +
      (c.img ? '<span class="ph-pic" aria-hidden="true" style="background-image:url(\'' + esc(c.img) + '\')"></span>' : '') + '<span class="ph-ic" aria-hidden="true">' + esc(c.icon) + '</span><b>' + esc(c.t) + '</b>' + (c.s ? '<small>' + esc(c.s) + '</small>' : '<small></small>') + '</a>';
  }).join('');
  // Dan's order: search, then the card row, then the big picture
  var pic = document.querySelector('header.top'), alt = document.querySelector('.crisiswrap');
  if (pic && pic.parentNode) pic.parentNode.insertBefore(row, pic);
  else if (alt && alt.parentNode) alt.parentNode.insertBefore(row, alt.nextSibling);

  // weather card mirrors the live weather pill (temperature only, like Google's card)
  var wxCard = row.querySelector('[data-k="wx"]');
  function wx() {
    var t = document.getElementById('wxtemp'), c = document.getElementById('wxcond'), s = document.getElementById('wxsym');
    if (!wxCard || !t || /--/.test(t.textContent)) return false;
    wxCard.querySelector('.ph-ic').textContent = s ? s.textContent : '⛅';
    wxCard.querySelector('b').textContent = t.textContent.trim();
    wxCard.querySelector('small').textContent = c ? c.textContent.trim() : '';
    return true;
  }
  var tries = 0, iv = setInterval(function () { if (wx() || ++tries > 40) clearInterval(iv); }, 500);

  // fixed bottom bar
  var bar = document.createElement('nav');
  bar.className = 'ph-bar';
  bar.setAttribute('aria-label', 'Main doors');
  bar.innerHTML = [
    ['/', '⌂', 'Home', ' aria-current="page"'],
    ['/situations/index.html', '🧭', 'Find My Situation', ''],
    ['/situations/index.html#urgent-needs', '❗', 'Urgent', ' class="ph-urg"'],
    ['/my-list/index.html', '☆', 'My List', '']
  ].map(function (b) { return '<a href="' + b[0] + '"' + b[3] + '><span aria-hidden="true">' + b[1] + '</span>' + b[2] + '</a>'; }).join('');
  document.body.appendChild(bar);
  document.documentElement.classList.add('ph-has-bar');

  var lastY = window.scrollY, ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY, dy = y - lastY;
      if (y < 80 || dy < -6) bar.classList.remove('ph-hide');
      else if (dy > 6) bar.classList.add('ph-hide');
      lastY = y; ticking = false;
    });
  }, { passive: true });

  // shorter button row on phones: tag the pills the bottom bar or menus already cover
  document.querySelectorAll('.sh-btns > *, .sh-btns a, .sh-btns button').forEach(function (el) {
    var t = (el.textContent || '').trim();
    if (el.id === 'sh-mylist' || el.id === 'stuffBtn' || /^Show me around/.test(t) || /Ask the Hub/.test(t) || /^⌂\s*Home$/.test(t)) el.classList.add('ph-tuck');
  });
})();
