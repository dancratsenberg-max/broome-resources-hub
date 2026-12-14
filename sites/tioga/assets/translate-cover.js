/* translate-cover.js (R29, Otis): puts the language picker and page translation on pages that did not have them.
   Loaded by assets/signin-bar.js (which is on nearly every page). Does nothing where a picker or page-translate.js is already there.
   It does not change page-translate.js: it adds the same picker the other pages have, then loads that script. */
(function(){
  'use strict';
  if (window.__BRH_COVER) return; window.__BRH_COVER = 1;
  if (document.getElementById('bh-lang') || document.getElementById('brh-lang-page') || window.BRH_I18N) return;
  if (document.querySelector('script[src*="page-translate"]')) return;
  var L=[['en','English'],['es','Español'],['fr','Français'],['de','Deutsch'],['it','Italiano'],['pt','Português'],['pl','Polski'],['uk','Українська'],['ru','Русский'],['ar','العربية'],['ht','Kreyòl Ayisyen'],['zh-CN','中文 (简体)'],['ko','한국어'],['ja','日本語']];
  function go(){
    if (document.getElementById('brh-lang-page')) return;
    var bar=document.createElement('div'); bar.className='notranslate'; bar.setAttribute('translate','no'); bar.id='brh-lang-cover';
    bar.style.cssText='display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:6px max(2.4vw,12px);background:#102746;border-bottom:1px solid rgba(241,214,162,.28);font:14px/1.4 system-ui,sans-serif;color:#fff3dc';
    var lab=document.createElement('label'); lab.style.cssText='display:flex;align-items:center;gap:8px';
    lab.appendChild(document.createTextNode('Language'));
    var sel=document.createElement('select'); sel.id='brh-lang-page'; sel.setAttribute('aria-label','Choose your language');
    sel.style.cssText='font:inherit;padding:5px 8px;border-radius:8px;border:1px solid #f1d6a2;background:#091a30;color:#fff3dc;min-height:36px';
    L.forEach(function(x){var o=document.createElement('option');o.value=x[0];o.textContent=x[1];sel.appendChild(o)});
    lab.appendChild(sel); bar.appendChild(lab);
    var acct=document.getElementById('brh-acctbar');
    if (acct && acct.parentNode) acct.parentNode.insertBefore(bar, acct.nextSibling); else document.body.insertBefore(bar, document.body.firstChild);
    var s=document.createElement('script'); s.src='/page-translate.js'; s.defer=true; document.head.appendChild(s);
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
