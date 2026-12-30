/* private-search.js (Vinny, Dec 22, 2026; safety work, desk order): what someone types into a search never sits in the page address.
   Runs first on every page, before Google Analytics, Clarity or Sentry.
   - Hub search boxes, links and buttons hand the typed words to the next page inside the browser tab.
   - An old link or bookmark that still says ?q= works: the words are read, then wiped from the address before anything else runs.
   - Page scripts keep using new URLSearchParams(location.search).get('q'); it is answered from the private copy.
   In page scripts, never write location.href='...?q='+words. Write BRH_GO('...?q='+encodeURIComponent(words)). */
/* Dec 29 Sarge (Deeds filing: pages.dev -> canonical): the production pages.dev copy sends people to the county site. Query dropped on purpose (search words never travel in an address). Preview hosts are left alone. */
try{if(location.hostname==='jefferson-resources-hub.pages.dev'){location.replace('https://jefferson.resourcehubs.org'+location.pathname+location.hash)}}catch(e){}

(function (w, d, l, h) {
  'use strict';
  var Native = w.URLSearchParams;
  if (w.BRH_GO || !Native || !w.URL || !h.replaceState) return;
  var HIDE = ['q', 'was'], KEY = 'brh-private-search', LIFE = 30000, words = null;

  function pick(u) {            // take the typed words out of a URL object
    var out = null;
    HIDE.forEach(function (k) {
      if (!u.searchParams.has(k)) return;
      var v = u.searchParams.get(k);
      u.searchParams.delete(k);
      if (v) { out = out || {}; out[k] = v; }
    });
    return out;
  }
  function room(path) { return path.replace(/index(\.html)?$/, '').replace(/\.html$/, '').replace(/\/+$/, '') || '/'; }
  function leave(box, u, ws) { try { w[box].setItem(KEY, JSON.stringify({ p: room(u.pathname), t: Date.now(), w: ws })); return true; } catch (e) { return false; } }
  function collect(box) {
    try {
      var raw = w[box].getItem(KEY); if (!raw) return null;
      var n = JSON.parse(raw), old = Date.now() - n.t > LIFE, mine = n.p === room(l.pathname);
      if (old || mine || box === 'sessionStorage') w[box].removeItem(KEY);
      return !old && mine ? n.w : null;
    } catch (e) { return null; }
  }
  function mark(url) { var s = {}, k; for (k in (h.state || {})) s[k] = h.state[k]; s.brhWords = words || 0; h.replaceState(s, '', url); }

  /* arriving */
  try {
    var here = new URL(l.href), had = HIDE.some(function (k) { return here.searchParams.has(k); }), fromUrl = pick(here);
    var tab = collect('sessionStorage'), other = collect('localStorage');
    words = fromUrl || tab || other || (h.state && h.state.brhWords) || null;
    if (had) mark(here.pathname + here.search + here.hash);
    else if (words) mark(l.href);
  } catch (e) { /* the page still works without the private copy */ }

  function Params(init) {
    var o = arguments.length ? new Native(init) : new Native();
    if (words && typeof init === 'string' && init === l.search) Object.keys(words).forEach(function (k) { if (!o.has(k)) o.set(k, words[k]); });
    return o;
  }
  Params.prototype = Native.prototype;
  w.URLSearchParams = Params;

  /* leaving */
  function go(url, replace) {
    var u = new URL(url, d.baseURI);
    if (u.origin !== l.origin) { if (replace) l.replace(u.href); else l.assign(u.href); return; }
    var ws = pick(u);
    if (ws && u.pathname + u.search === l.pathname + l.search) {   // same page, new words
      if (!words && !(h.state && 'brhWords' in h.state)) mark(l.href);
      if (replace) h.replaceState({ brhWords: ws }, '', u.href); else h.pushState({ brhWords: ws }, '', u.href);
      l.reload(); return;
    }
    if (ws) leave('sessionStorage', u, ws);
    if (replace) l.replace(u.href); else l.assign(u.href);
  }
  w.BRH_GO = go;

  function link(e) { var a = e.target && e.target.closest && e.target.closest('a[href]'); return a && a.origin === l.origin && /[?&](q|was)=/.test(a.search) ? a : null; }
  function newTab(e, a) { return e.button === 1 || e.ctrlKey || e.metaKey || e.shiftKey || (a.target && a.target !== '_self'); }
  function clean(e) {
    if (e.button === 2) return;
    var a = link(e); if (!a) return;
    var raw = a.getAttribute('href'), u = new URL(a.href), ws = pick(u);
    e.brhRaw = raw;
    if (ws) leave(newTab(e, a) ? 'localStorage' : 'sessionStorage', u, ws);
    a.setAttribute('href', u.href);
    setTimeout(function () { a.setAttribute('href', raw); }, 0);
  }
  w.addEventListener('click', clean, true);
  w.addEventListener('auxclick', clean, true);
  w.addEventListener('click', function (e) {
    var a = e.brhRaw && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || newTab(e, a)) return;
    e.preventDefault(); go(e.brhRaw);
  });
  w.addEventListener('submit', function (e) {      // last in line: the crisis check and page handlers have already had their say
    var f = e.target, b = e.submitter;
    if (e.defaultPrevented || !f || ((b && b.getAttribute('formmethod')) || f.getAttribute('method') || 'get').toLowerCase() !== 'get') return;
    var u = new URL((b && b.getAttribute('formaction')) || f.getAttribute('action') || l.href, d.baseURI);
    if (u.origin !== l.origin) return;
    var fd = new FormData(f);
    if (!HIDE.some(function (k) { return fd.has(k); })) return;
    u.search = '';
    fd.forEach(function (v, k) { if (typeof v === 'string') u.searchParams.append(k, v); });
    if (b && b.name) u.searchParams.append(b.name, b.value);
    e.preventDefault(); go(u.href);
  });
  w.addEventListener('popstate', function (e) {
    var s = e.state;
    if (s && typeof s === 'object' && 'brhWords' in s) { if (JSON.stringify(s.brhWords || null) !== JSON.stringify(words)) l.reload(); }
    else if (words) mark(l.href);                  // a #jump on the same page: keep the words for a refresh
  });
})(window, document, location, history);

/* private session (Sarge, Dec 29 2026): "Don't save on this device", for a shared or borrowed phone or computer.
   Lives in private-search.js because that file already runs first on every page. When it is ON (this browser tab only):
   - nothing new is written to this device's lasting storage: saved places, calendar, tasks, notes and picks stay in this tab and are gone when the tab closes;
   - what was saved on this device before is hidden, not deleted, and comes back when it is turned off;
   - language, text-size and town settings still work as normal.
   Does not cover a signed-in Hub account, and does not hide browser history. No outside calls. */
(function (w, d) {
  'use strict';
  var FLAG = 'brh_private_session', PRE = 'brhp:', KEEP = /^(brh_page_lang|brh_i18n_|brh_a11y|brh-acc|brh_town|brh_home_town|brh_tour_seen_v1|brh_letter_reader_ready)/;
  var LS, SS; try { LS = w.localStorage; SS = w.sessionStorage; SS.getItem(FLAG); } catch (e) { return; }
  var P = Storage.prototype, get = P.getItem, set = P.setItem, del = P.removeItem;
  var on = get.call(SS, FLAG) === '1';
  w.BRHPrivate = {
    on: on,
    set: function (v) {
      try {
        if (v) set.call(SS, FLAG, '1');
        else { del.call(SS, FLAG); for (var i = SS.length - 1; i >= 0; i--) { var k = SS.key(i); if (k && k.indexOf(PRE) === 0) del.call(SS, k); } }
      } catch (e) {}
      w.location.reload();
    }
  };
  if (on) {
    P.getItem = function (k) { return (this === LS && !KEEP.test(String(k))) ? get.call(SS, PRE + k) : get.call(this, k); };
    P.setItem = function (k, v) { return (this === LS && !KEEP.test(String(k))) ? set.call(SS, PRE + k, v) : set.call(this, k, v); };
    P.removeItem = function (k) { return (this === LS && !KEEP.test(String(k))) ? del.call(SS, PRE + k) : del.call(this, k); };
  }
  function ui() {
    var css = d.createElement('style');
    css.textContent = '.brh-priv-pill{position:fixed;left:10px;bottom:10px;z-index:2147483000;max-width:calc(100vw - 20px);padding:8px 12px;border-radius:9999px;background:#14213d;color:#fff;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.35)}.brh-priv-pill button{min-height:44px;margin-left:8px;padding:6px 12px;border-radius:9999px;border:2px solid currentColor;background:transparent;color:inherit;font:inherit;cursor:pointer}';
    if (/^\/my-list(\/|$)/.test(w.location.pathname)) css.textContent += '.brh-priv-pill{bottom:84px}';   /* My List has its own bar along the bottom; sit above it */
    d.head.appendChild(css);
    if (on) {
      var pill = d.createElement('div'); pill.className = 'brh-priv-pill'; pill.setAttribute('role', 'status');
      pill.appendChild(d.createTextNode('Private: not saving on this device'));
      var off = d.createElement('button'); off.type = 'button'; off.textContent = 'Turn off'; off.setAttribute('aria-label', 'Turn off private mode and go back to saving on this device');
      off.addEventListener('click', function () { w.BRHPrivate.set(false); }); pill.appendChild(off); d.body.appendChild(pill);
    }
    else if (/^\/my-list(\/|$)/.test(w.location.pathname)) {
      /* My List is a windowed workspace that covers the page, so the offer sits in the same fixed pill (a box in the page was not tappable) */
      var ask = d.createElement('div'); ask.className = 'brh-priv-pill'; ask.appendChild(d.createTextNode('Shared phone or computer?'));
      var onb = d.createElement('button'); onb.type = 'button'; onb.textContent = "Don't save on this device";
      onb.setAttribute('aria-label', "Don't save on this device: use My List without leaving anything here. What is already saved is hidden, not deleted.");
      onb.addEventListener('click', function () { w.BRHPrivate.set(true); }); ask.appendChild(onb); d.body.appendChild(ask);
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', ui); else ui();
})(window, document);
