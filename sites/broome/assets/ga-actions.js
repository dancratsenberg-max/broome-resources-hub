/* GA4 action events (Sarge, Dec 27 2026; Deeds brief, Dan approved).
   Adds four named events on top of the existing Google Analytics tag; the tag itself is untouched:
     call_tap         a tel: link
     email_tap        a mailto: link
     directions_click a maps / directions link
     provider_click   an outbound link to another site
   Parameters: listing_id (when the link sits on a listing card), county, link_target.
   link_target is the host for outbound and directions links, the email domain for mailto, the dialed number for tel.
   No search words, form contents or page queries are sent. Does nothing if the GA tag is not on the page. */
(function () {
  'use strict';
  var h = location.hostname.split('.')[0];
  var county = ({ tioga: 'tioga', jefferson: 'jefferson' })[h] || 'broome';
  var MAPS = /(^|\.)(maps\.google\.[a-z.]+|maps\.apple\.com|google\.[a-z.]+\/maps|bing\.com\/maps|waze\.com|openstreetmap\.org)/i;
  function listingId(a) {
    var el = a;
    for (var i = 0; el && i < 7; i++, el = el.parentElement) {
      var m = el.id && /(?:^|-)r-([A-Z]+-[A-Z0-9-]+)$/.exec(el.id);
      if (m) return m[1];
      if (el.dataset && el.dataset.id && /^[A-Z]+-[A-Z0-9-]+$/.test(el.dataset.id)) return el.dataset.id;
      var link = el.querySelector && el.querySelector('a[href*="#r-"]');
      if (link) { var k = /#r-([A-Z]+-[A-Z0-9-]+)/.exec(link.getAttribute('href')); if (k) return k[1]; }
    }
    return '';
  }
  function classify(a) {
    var href = a.getAttribute('href') || '';
    if (/^tel:/i.test(href)) return ['call_tap', href.slice(4).replace(/[^\d+]/g, '')];
    if (/^mailto:/i.test(href)) return ['email_tap', (href.slice(7).split('?')[0].split('@')[1] || '').toLowerCase()];
    var u; try { u = new URL(href, location.href); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    if (MAPS.test(u.hostname + u.pathname) || /\/maps(\/|\?|$)/.test(u.pathname) && /google\./.test(u.hostname)) return ['directions_click', u.hostname];
    if (/(^|\.)resourcehubs\.org$/i.test(u.hostname) || u.hostname === location.hostname) return null;
    if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && u.pathname === '/search') return null;   // "look it up elsewhere" search links are not providers
    return ['provider_click', u.hostname.replace(/^www\./, '')];
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || typeof window.gtag !== 'function') return;
    var c = classify(a); if (!c) return;
    try { window.gtag('event', c[0], { listing_id: listingId(a), county: county, link_target: c[1], transport_type: 'beacon' }); } catch (err) { }
  }, true);
})();
