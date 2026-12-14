/* today-derived.js — Seat 1 port of the desk assembly's derived section.
   The Q19 original today-page.js shows only curated dated items; this adds
   back the "Open / happening today" list derived from the listings
   themselves (a listing appears only if its own hours/description/title
   names today's weekday). Logic lifted from today-page-desk-assembled.js. */
var brhTel=window.brhTel=window.brhTel||function(s){/*r88: dial the first real number in the text*/s=String(s==null?'':s);var m=/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(s);return m?'+1'+m[1]+m[2]+m[3]:s.replace(/[^\d+]/g,'')};
(function () {
  "use strict";
  var MAX_DERIVED = 12;
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function listingCard(e) {
    var bits = [];
    bits.push('<article class="slot">');
    bits.push('<div class="name">' + esc(e.title) + "</div>");
    if (e.what) bits.push("<p>" + esc(e.what) + "</p>");
    if (e.hours) bits.push('<p class="small">Hours: ' + esc(e.hours) + "</p>");
    if (e.address) bits.push('<p class="small">' + esc(e.address) + "</p>");
    if (e.phone) bits.push('<p class="small">Call: <a href="tel:' + esc(brhTel(e.phone)) + '">' + esc(e.phone) + "</a></p>");
    if (e.website) bits.push('<p class="small"><a href="' + esc(e.website) + '" target="_blank" rel="noopener">Website</a></p>');
    bits.push("</article>");
    return bits.join("");
  }
  function mentionsToday(e, weekday) {
    var hay = ((e.hours || "") + " " + (e.what || "") + " " + (e.title || "")).toLowerCase();
    return hay.indexOf(weekday.toLowerCase()) !== -1;
  }
  function render() {
    var derived = document.getElementById("today-derived");
    if (!derived || !window.hubData || !window.county) return;
    var c = window.county.current() || "broome";
    var weekday = WEEKDAYS[new Date().getDay()];
    window.hubData.loadCounty(c).then(function (data) {
      var hits = (data.listings || []).filter(function (e) { return mentionsToday(e, weekday); });
      if (hits.length) {
        derived.innerHTML =
          '<p class="small">From the listings — these name ' + esc(weekday) + " in their own hours or description. Call ahead to be sure.</p>" +
          hits.slice(0, MAX_DERIVED).map(listingCard).join("");
      } else if (!data.listings || !data.listings.length) {
        derived.innerHTML = '<p class="small">This county\'s listings are not on the site yet. For help today, call 211 — free, any hour.</p>';
      } else {
        derived.innerHTML = '<p class="small">No listings name ' + esc(weekday) + " outright. Browse the full list, or call 211 for what's open today.</p>";
      }
    }).catch(function () { /* the original page carries its own error line */ });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", function () { document.addEventListener("brh:county-ready", render, { once: true }); setTimeout(render, 1200); });
  else { document.addEventListener("brh:county-ready", render, { once: true }); setTimeout(render, 1200); }
})();
