/* mic-in-box.js (Sarge, Dec 16, 2026; Dan: "put the speaker in the search box like we did on the home page", "two different speaker spots").
   One microphone, inside the page's own search box, left of the gold Ask button:
   - topic pages: the page's Speak button (#mic) moves into the box (its voice search keeps working)
   - folder pages: a microphone is added to "Find in this folder" (#su-q); what you say is typed into the box
   The shell's separate Speak button is hidden on these pages by CSS, so there is one place to speak. */
(function () {
  'use strict';
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  function place(input, btn) {
    var wrap = input.closest('.vask-wrap');
    if (!wrap) { wrap = document.createElement('span'); wrap.className = 'vask-wrap mib-wrap'; input.parentNode.insertBefore(wrap, input); wrap.appendChild(input); }
    btn.classList.add('mib'); btn.innerHTML = ICON; btn.setAttribute('aria-label', 'Speak your search'); btn.title = 'Speak your search';
    wrap.appendChild(btn); wrap.classList.add('has-mib');
  }
  function dictate(input, btn) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { input.placeholder = 'Voice needs Chrome, Edge or Safari. You can type here.'; input.focus(); return; }
    try {
      var r = new SR(); r.lang = (document.documentElement.lang || 'en') === 'es' ? 'es-US' : 'en-US'; r.interimResults = false;
      btn.classList.add('rec');
      r.onresult = function (e) { input.value = e.results[0][0].transcript; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); };
      r.onend = function () { btn.classList.remove('rec'); };
      r.onerror = function () { btn.classList.remove('rec'); };
      r.start();
    } catch (e) { btn.classList.remove('rec'); }
  }
  function go() {
    var q = document.getElementById('q'), mic = document.getElementById('mic');
    if (q && mic && !mic.classList.contains('mib')) place(q, mic);
    var sq = document.getElementById('su-q');
    if (sq && !document.getElementById('su-mic')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'su-mic';
      b.addEventListener('click', function () { dictate(sq, b); });
      place(sq, b);
    }
  }
  // wait a moment so the Ask button (ask-in-search.js) is already inside the box
  if (document.readyState === 'complete') setTimeout(go, 300); else window.addEventListener('load', function () { setTimeout(go, 300); });
})();
