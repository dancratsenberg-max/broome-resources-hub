/* asked.js (Sarge, Dec 30 2026): "What people ask" on listing cards and on a listing's Full page.
   Reads /data/asked/<shelf page>.json, built by tools/asked_build.py from CHECKED question-fill answers.
   Shows the place's own words (already found on its own website by the check), a link to that page, and the
   questions its website does not answer ("ask when you call"). Nothing is sent anywhere. No file = nothing happens. */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function css() {
    if (document.getElementById('asked-css')) return;
    var s = document.createElement('style'); s.id = 'asked-css';
    s.textContent = '.asked{margin:12px 0;padding:12px 14px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.08)}' +
      '.asked h2,.asked h4{margin:0 0 8px;font-size:1.05em}.asked dl{margin:0}.asked dt{font-weight:700;margin:10px 0 2px}.asked dt:first-child{margin-top:0}' +
      '.asked dd{margin:0}.asked blockquote{margin:0;padding:0 0 0 10px;border-left:3px solid rgba(127,127,127,.5)}' +
      '.asked .asked-src{display:block;font-size:.92em;margin-top:2px}.asked .asked-src a{display:inline-block;padding:6px 0}' +
      '.asked ul{margin:4px 0 0;padding-left:20px}.asked li{margin:3px 0}.asked .asked-ask{margin:12px 0 4px;font-weight:700}' +
      '.asked .asked-when{margin:10px 0 0;font-size:.92em}.asked-n{white-space:nowrap}#asked-shelf-rules summary{cursor:pointer;min-height:44px;display:flex;align-items:center}#asked-shelf-rules dl{margin-top:8px}';
    document.head.appendChild(s);
  }
  /* one box: C = {a: [[question index, their words, page address]], n: [question index]} */
  function box(D, C, tag) {
    var a = C.a || [], n = C.n || [], rl = (C.r || []).filter(function (x) { return D.rules && D.rules[x[1]] && D.q[x[0]]; }), h = '<' + tag + '>What people ask</' + tag + '>';
    if (!a.length && !n.length && !rl.length) return null;
    if (a.length) {
      h += '<dl>' + a.map(function (x) {
        var q = D.q[x[0]], u = String(x[2] || ''); if (!q || !/^https?:\/\//.test(u)) return '';
        return '<dt>' + esc(q) + '</dt><dd><blockquote>' + esc(x[1]) + '</blockquote><span class="asked-src">Their own website says this. <a href="' + esc(u) + '" rel="noopener noreferrer">See it on ' + esc(host(u)) + '</a></span></dd>';
      }).join('') + '</dl>';
    }
    if (rl.length) {   /* a rule is answered once, from the official text, and shown on every place it applies to */
      h += '<p class="asked-ask">The rule, the same at every place:</p><dl>' + rl.map(function (x) {
        var R = D.rules[x[1]], u = String(R.u || ''); if (!/^https:\/\//.test(u)) return '';
        return '<dt>' + esc(D.q[x[0]]) + '</dt><dd><blockquote>' + esc(R.w) + '</blockquote><span class="asked-src">From ' + esc(R.s) + (R.p ? ' (' + esc(R.p) + ')' : '') + '. <a href="' + esc(u) + '" rel="noopener noreferrer">See it on ' + esc(host(u)) + '</a></span></dd>';
      }).join('') + '</dl>';
    }
    if (n.length) {
      h += '<p class="asked-ask">' + (a.length ? 'Their website doesn\'t say. Ask when you call:' : 'Their website doesn\'t answer these. Ask when you call:') + '</p><ul>' +
        n.map(function (i) { return D.q[i] ? '<li>' + esc(D.q[i]) + '</li>' : ''; }).join('') + '</ul>';
    }
    h += '<p class="asked-when">Checked against their own website on ' + esc(D.when || '') + '. Things change, so call ahead.</p>';
    var el = document.createElement('div'); el.className = 'asked'; el.innerHTML = h; return el;
  }
  /* filter buttons: only for things a place's own website plainly says yes to. Not flagged = "their website doesn't say". */
  var LABEL = { free: 'Free', medicaid: 'Takes Medicaid', newpt: 'Taking new patients', video: 'Video or phone visits', walkin: 'Walk in, no sign-up', wheelchair: 'Wheelchair accessible', noid: 'No ID needed' };
  function chips(yes) {
    var keys = Object.keys(LABEL).filter(function (k) { return yes[k]; }); if (!keys.length || document.getElementById('asked-chips')) return;
    var first = document.querySelector('details.lrow'); if (!first || !first.parentNode) return;
    var st = document.createElement('style'); st.textContent = '.asked-hide{display:none!important}#asked-chips{margin:10px 0 14px;padding:10px 12px;border-radius:14px;border:1px solid rgba(127,127,127,.35)}#asked-chips p{margin:0 0 8px}#asked-chips button{min-height:44px;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;cursor:pointer}#asked-chips button[aria-pressed="true"]{background:#f2c96b;color:#111;border-color:#f2c96b;font-weight:700}#asked-chips .asked-st{margin:4px 0 0;font-size:.95em}';
    document.head.appendChild(st);
    var bar = document.createElement('div'); bar.id = 'asked-chips';
    bar.innerHTML = '<p><b>Their own website says:</b></p>' + keys.map(function (k) { return '<button type="button" aria-pressed="false" data-k="' + k + '">' + esc(LABEL[k]) + ' (' + yes[k] + ')</button>'; }).join('') + '<p class="asked-st" role="status" aria-live="polite"></p>';
    first.parentNode.insertBefore(bar, first);
    var on = null, status = bar.querySelector('.asked-st');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-k]') : null; if (!b) return;
      var k = b.getAttribute('data-k'); on = (on === k) ? null : k;
      bar.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-k') === on)); });
      var all = document.querySelectorAll('details.lrow'), shown = 0;
      all.forEach(function (c) {
        var ok = !on || (' ' + (c.getAttribute('data-asked-yes') || '') + ' ').indexOf(' ' + on + ' ') >= 0; c.classList.toggle('asked-hide', !ok);
        /* the shelf page shows 25 cards at a time (the rest carry "hidden"): a match further down is brought up, and put back when the button is released */
        if (on && ok && c.hidden) { c.hidden = false; c.setAttribute('data-asked-up', '1'); }
        else if ((!on || !ok) && c.getAttribute('data-asked-up')) { c.hidden = true; c.removeAttribute('data-asked-up'); }
        var row = c.nextElementSibling;   /* the Call / Directions row belongs to the card above it */
        if (row && row.classList && row.classList.contains('cp-row')) row.classList.toggle('asked-hide', !ok);
        if (on && ok) shown++;
      });
      status.textContent = on ? ('Showing ' + shown + (shown === 1 ? ' place' : ' places') + ' whose own website says: ' + LABEL[on] + '. The other ' + (all.length - shown) + ' may too. Their websites don\'t say, so call and ask. Tap the button again to show all.') : '';
    });
  }
  function load(shelf) { return fetch('/data/asked/' + shelf + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (D) { if (!D || !D.c || !Array.isArray(D.q)) throw 0; return D; }); }

  /* 1. a shelf page: every card that has a file entry */
  var m = /\/sub\/([a-z0-9-]+?)(?:\.html)?\/?$/.exec(location.pathname);
  if (m) {
    load(m[1]).then(function (D) {
      css();
      var yes = {};
      Object.keys(D.c).forEach(function (id) {
        var card = document.getElementById('r-' + id); if (!card || card.querySelector('.asked')) return;
        var body = card.querySelector('.lrowbody') || card, C = D.c[id], el = box(D, C, 'h4'); if (!el) return;
        var full = null, ps = body.querySelectorAll('p');
        for (var i = 0; i < ps.length; i++) if (ps[i].querySelector('a[href^="/place/"]')) { full = ps[i]; break; }
        if (full && full.parentNode === body) body.insertBefore(el, full); else body.appendChild(el);
        if (C.f && C.f.length) { card.setAttribute('data-asked-yes', C.f.join(' ')); C.f.forEach(function (k) { yes[k] = (yes[k] || 0) + 1; }); }
        var a = C.a || [];
        if (a.length) {
          var sum = card.querySelector('summary');
          if (sum && !sum.querySelector('.asked-n')) { var t = document.createElement('span'); t.className = 'asked-n'; t.textContent = ' · ' + a.length + (a.length === 1 ? ' answer inside' : ' answers inside'); sum.appendChild(t); }
        }
      });
      chips(yes);
      /* rules that are the same for every place on this shelf: shown once, above the list, folded shut */
      var sr = (D.sr || []).map(function (i) { return D.rules && D.rules[i]; }).filter(function (R) { return R && R.q && /^https:\/\//.test(String(R.u || '')); });
      var first = document.querySelector('details.lrow');
      if (sr.length && first && first.parentNode && !document.getElementById('asked-shelf-rules')) {
        var d = document.createElement('details'); d.id = 'asked-shelf-rules'; d.className = 'asked';
        d.innerHTML = '<summary><b>Rules that are the same at every place here (' + sr.length + ')</b></summary><dl>' + sr.map(function (R) {
          return '<dt>' + esc(R.q) + '</dt><dd><blockquote>' + esc(R.w) + '</blockquote><span class="asked-src">From ' + esc(R.s) + (R.p ? ' (' + esc(R.p) + ')' : '') + '. <a href="' + esc(R.u) + '" rel="noopener noreferrer">See it on ' + esc(host(R.u)) + '</a></span></dd>';
        }).join('') + '</dl>';
        var anchor = document.getElementById('asked-chips') || first; anchor.parentNode.insertBefore(d, anchor);
      }
    }).catch(function () {});
    return;
  }

  /* 2. a listing's Full page (/place/<id>): the same box, under the quick facts */
  var pm = /\/place\/([A-Za-z]+-[A-Za-z0-9]+)/.exec(location.pathname), id = pm ? decodeURIComponent(pm[1]) : (new URLSearchParams(location.search).get('id') || '');
  if (!id || !/^[A-Za-z]+-[A-Za-z0-9]+$/.test(id)) return;
  var digits = id.replace(/\D/g, ''), shard = digits ? String(Math.floor(parseInt(digits, 10) / 100)) : 'x';
  fetch('/place/d/' + shard + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (P) {
    var rec = P && P[id], shelves = rec && Array.isArray(rec.shelves) ? rec.shelves.filter(function (s) { return /^[a-z0-9-]+$/.test(s); }).slice(0, 4) : [];
    if (!shelves.length) return;
    var i = 0;
    (function next() {
      if (i >= shelves.length) return;
      load(shelves[i++]).then(function (D) {
        var C = D.c[id]; if (!C) return next();
        var el = box(D, C, 'h2'); if (!el) return;
        css();
        (function put(tries) {
          var h1 = document.querySelector('.wk h1');
          if (!h1 || !h1.textContent.trim()) { if (tries < 40) setTimeout(function () { put(tries + 1); }, 150); return; }
          if (document.querySelector('.asked') || document.querySelector('.wk dl.qa') || document.getElementById('questions')) return;   /* the Full page already has its own "Questions people ask" section from the card data: never show two */
          var facts = h1.parentNode.querySelector('.wk-box') || h1.parentNode.querySelector('dl.basic');
          if (facts && facts.parentNode) facts.parentNode.insertBefore(el, facts.nextSibling); else h1.parentNode.appendChild(el);
        })(0);
      }).catch(next);
    })();
  }).catch(function () {});
})();
