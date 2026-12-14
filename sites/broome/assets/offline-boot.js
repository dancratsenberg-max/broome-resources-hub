/* offline-boot.js (Otis, R31): makes the home page and My List work with no signal.
   Registers the Hub's existing service worker (sw.js) on those pages only; the worker then saves them.
   The worker's offline notice already tells people the saved copy may be out of date. Nothing is sent. */
(function () {
  'use strict';
  try {
    if (!('serviceWorker' in navigator)) return;
    var p = location.pathname;
    if (!/^\/(index\.html)?$/.test(p) && !/^\/my-list(\/(index\.html)?)?$/.test(p) && !/^\/tools\/my-list\.html$/.test(p)) return;
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  } catch (e) {}
})();
