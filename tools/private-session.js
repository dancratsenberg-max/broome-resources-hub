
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
