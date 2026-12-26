/* Broome Resources Hub — page translation wiring (r176, Nov 27 2026; Dec 16 fix by Sarge: retries when Google is busy,
   one run at a time, viewport first, a failed piece no longer throws the whole page back to English).
   The language pick used to set only the search/voice language; this wires
   it to full-page translation of the visible wording through the existing
   Gemini back end (functions/api/translate.js, POST /api/translate).
   Design rules:
   - Only text a visitor can actually see gets sent (hidden card bodies are
     skipped until they open; a MutationObserver picks up popups, tiles and
     search results as they render).
   - Originals are kept in a WeakMap, so picking English restores the page
     exactly. Translations are cached in localStorage per language.
   - If the back end is not configured (staging has no GEMINI_API_KEY) or
     any call fails, the page simply stays in English, a short status note
     shows the back end's own message, and nothing throws or sticks. */
(function () {
  'use strict';
  var SEP = '\n\u27E6BRH-SEP\u27E7\n';
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, SELECT: 1, OPTION: 1, TEXTAREA: 1, SVG: 1, PATH: 1 };
  var cache = {};           // lang -> { sourceString: translatedString }
  var originals = new WeakMap(); // textNode -> original string
  var current = 'en';
  var applying = false;
  var queue = Promise.resolve();

  function backendCode(locale) {
    if (locale === 'zh' || locale === 'zh-CN') return 'zh-CN';
    return String(locale || 'en').split('-')[0];
  }
  function loadCache(lang) {
    if (cache[lang]) return cache[lang];
    try { cache[lang] = JSON.parse(localStorage.getItem('brh_i18n_' + lang) || '{}'); }
    catch (e) { cache[lang] = {}; }
    return cache[lang];
  }
  function saveCache(lang) {
    try { localStorage.setItem('brh_i18n_' + lang, JSON.stringify(cache[lang])); } catch (e) {}
  }
  function pill(msg, sticky) {
    var el = document.getElementById('brh-i18n-pill');
    if (!msg) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'brh-i18n-pill';
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;background:#102746;color:#fff3dc;border:1px solid #f1d6a2;border-radius:999px;padding:9px 18px;font:600 14.5px system-ui,sans-serif;box-shadow:0 10px 30px rgba(4,24,48,.4);max-width:92vw;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    if (!sticky) setTimeout(function () { if (el.parentNode) el.remove(); }, 5000);
  }
  function visible(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.hidden) return false;
    var st = window.getComputedStyle ? getComputedStyle(el) : null;
    if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
    return true;
  }
  function collect() {
    var out = [];
    if (!document.body) return out;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentElement;
        if (!p || SKIP_TAGS[p.tagName] || p.isContentEditable) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('script,style,select,.notranslate,[translate="no"],#brh-i18n-pill,[contenteditable],textarea,input')) return NodeFilter.FILTER_REJECT;
        var s = node.nodeValue;
        if (!s || !/[A-Za-z]{2,}/.test(s)) return NodeFilter.FILTER_REJECT;
        if (!visible(p)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) out.push(n);
    return out;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Dec 16 (Sarge): Google rate-limits bursts (429) and sometimes hiccups (502). Retry those with a pause
  // instead of giving up on the whole page.
  function callApi(text, target, tries) {
    tries = tries || 0;
    return callApiOnce(text, target).catch(function (err) {
      if (err && err.retryable && tries < 4) return wait(1500 * Math.pow(2, tries)).then(function () { return callApi(text, target, tries + 1); });
      throw err;
    });
  }
  function callApiOnce(text, target) {
    return fetch('/api/translate', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, source: 'en', target: target })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.result) {
          var err = new Error(j.error || (r.status === 405 ? 'Translation is not enabled on this deployment. Try your browser translation feature.' : 'Translation unavailable.'));
          err.notConfigured = r.status === 503;
          err.retryable = r.status === 429 || r.status === 502 || r.status === 504;
          throw err;
        }
        return j.result;
      });
    });
  }
  function translateStrings(strings, target) {
    // Chunk into <=3400-char joined calls; verify the separator survives,
    // otherwise fall back to one call per string for that chunk.
    var chunks = [], cur = [], len = 0;
    strings.forEach(function (s) {
      var add = s.length + SEP.length;
      if (len + add > 1800 && cur.length) { chunks.push(cur); cur = []; len = 0; }
      cur.push(s); len += add;
    });
    if (cur.length) chunks.push(cur);
    var failed = 0, lastErr = null;
    return chunks.reduce(function (p, chunk, ci) {
      return p.then(function () { return ci ? wait(250) : null; }).then(function () {
        if (chunk.length === 1) {
          return callApi(chunk[0], target).then(function (r) { loadCache(target)[chunk[0]] = r; });
        }
        return callApi(chunk.join(SEP), target).then(function (r) {
          var parts = r.split(SEP);
          if (parts.length !== chunk.length) {
            return chunk.reduce(function (p2, s) {
              return p2.then(function () {
                return callApi(s, target).then(function (r1) { loadCache(target)[s] = r1; }).catch(function () {});
              });
            }, Promise.resolve());
          }
          chunk.forEach(function (s, i) { loadCache(target)[s] = parts[i]; });
        }).catch(function (err) { failed++; lastErr = err; if (err && err.notConfigured) throw err; });
      });
    }, Promise.resolve()).then(function () {
      if (failed && failed === chunks.length) throw lastErr || new Error('Translation unavailable.');
      return { failed: failed, total: chunks.length };
    });
  }
  var _enBtn = null;
  function enBtn(show) {
    if (!show) { if (_enBtn) _enBtn.remove(); _enBtn = null; return; }
    if (_enBtn) return;
    _enBtn = document.createElement('button');
    _enBtn.id = 'brh-en-btn';
    _enBtn.className = 'notranslate';
    _enBtn.setAttribute('translate', 'no');
    _enBtn.textContent = 'Back to English';
    _enBtn.style.cssText = 'position:fixed;right:16px;bottom:18px;z-index:10001;background:#f1d6a2;color:#102746;border:2px solid #102746;border-radius:999px;padding:11px 20px;font:700 15px system-ui,sans-serif;box-shadow:0 10px 30px rgba(4,24,48,.45);cursor:pointer';
    _enBtn.addEventListener('click', function () {
      try { localStorage.setItem('brh_page_lang', 'en'); } catch (e) {}
      location.reload();
    });
    document.body.appendChild(_enBtn);
  }
  function apply(lang) {
    var target = backendCode(lang);
    if (target === 'en') { restore(); current = 'en'; pill(null); enBtn(false); return Promise.resolve(); }
    current = target;
    document.documentElement.lang = target;
    var nodes = collect();
    var vh = window.innerHeight || 800;
    var top = function (n) { try { var r = n.parentElement.getBoundingClientRect(); return r.top < 0 ? 1e6 + r.top : r.top; } catch (e) { return 1e7; } };
    nodes.sort(function (a, b) { return (top(a) > vh * 1.5) - (top(b) > vh * 1.5); });
    var strings = [], seen = {};
    nodes.forEach(function (n) {
      if (!originals.has(n)) originals.set(n, n.nodeValue);
      var key = originals.get(n).trim();
      if (key && !loadCache(target)[key] && !seen[key]) { seen[key] = 1; strings.push(key); }
    });
    if (!strings.length) { paint(nodes, target); enBtn(true); return Promise.resolve(); }
    pill('Translating this page\u2026', true);
    return translateStrings(strings, target).then(function (res) {
      saveCache(target);
      paint(nodes, target);
      pill(res && res.failed ? 'Part of this page is still in English. It will fill in as you scroll or open things.' : null);
      enBtn(true);
    }).catch(function (err) {
      // Graceful degradation: page stays in English, no stuck UI.
      current = 'en';
      document.documentElement.lang = 'en';
      restore();
      enBtn(false);
      /* Dec 26 (Deeds ruling B-5): a picker that does nothing is a broken door. When our translator can't run,
         offer the same page through Google Translate (free, no key) in the language picked. */
      try {
        var gl = target === 'zh' ? 'zh-CN' : target;
        var host = location.hostname.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog';
        var url = 'https://' + host + location.pathname + '?_x_tr_sl=en&_x_tr_tl=' + encodeURIComponent(gl) + '&_x_tr_hl=' + encodeURIComponent(gl);
        pill('Our translator is busy.', true);
        var el = document.getElementById('brh-i18n-pill');
        if (el) { el.textContent = 'Our translator is busy. '; var a = document.createElement('a'); a.href = url; a.rel = 'noopener'; a.style.color = '#f2c96b'; a.textContent = 'Open this page translated by Google \u2192'; el.appendChild(a);
          var x = document.createElement('button'); x.type = 'button'; x.textContent = '\u2715'; x.setAttribute('aria-label', 'Close'); x.style.cssText = 'margin-left:10px;background:none;border:0;color:#fff;cursor:pointer'; x.onclick = function () { el.remove(); }; el.appendChild(x); }
      } catch (e2) { pill('Translation unavailable. This page stays in English.'); }
    });
  }
  function paint(nodes, target) {
    applying = true;
    nodes.forEach(function (n) {
      var orig = originals.get(n);
      if (orig == null) return;
      if (target === 'en') { n.nodeValue = orig; return; }
      var t = loadCache(target)[orig.trim()];
      if (t != null) n.nodeValue = orig.replace(orig.trim(), t);
    });
    applying = false;
  }
  function restore() {
    document.documentElement.lang = 'en';
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); var nodes = [], node; while ((node = walker.nextNode())) nodes.push(node); paint(nodes, 'en');
  }
  function setLang(locale) {
    try { localStorage.setItem('brh_page_lang', locale); } catch (e) {}
    queue = queue.then(function () { return apply(locale); }).catch(function () {});
    return queue;
  }
  function stored() {
    try { return localStorage.getItem('brh_page_lang') || 'en'; } catch (e) { return 'en'; }
  }
  function wireSelect(sel) {
    if (!sel || sel.getAttribute('data-i18n-wired')) return;
    sel.setAttribute('data-i18n-wired', '1');
    var want = stored();
    if (want && want !== 'en') {
      for (var i = 0; i < sel.options.length; i++) {
        if (backendCode(sel.options[i].value) === backendCode(want)) { sel.value = sel.options[i].value; break; }
      }
    }
    sel.addEventListener('change', function () { setLang(sel.value); });
  }
  function init() {
    wireSelect(document.getElementById('bh-lang'));
    wireSelect(document.getElementById('brh-lang-page'));
    var want = stored();
    if (want && backendCode(want) !== 'en') setLang(want);
    var pending = null;
    var running = false, dirty = false;
    function rerun() {
      if (running) { dirty = true; return; }
      running = true;
      apply(current).then(function () { running = false; if (dirty && current !== 'en') { dirty = false; setTimeout(rerun, 600); } });
    }
    var obs = new MutationObserver(function (muts) {
      if (applying || current === 'en') return;
      var ours = muts.every(function (m) {
        var t = m.target; return t && t.closest && t.closest('#brh-i18n-pill,#brh-en-btn') ||
          Array.prototype.every.call(m.addedNodes, function (n) { return n.id === 'brh-i18n-pill' || n.id === 'brh-en-btn'; }) &&
          Array.prototype.every.call(m.removedNodes, function (n) { return n.id === 'brh-i18n-pill' || n.id === 'brh-en-btn'; });
      });
      if (ours) return;
      clearTimeout(pending);
      pending = setTimeout(rerun, 600);
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.BRH_I18N = { setLang: setLang, stored: stored };
})();
