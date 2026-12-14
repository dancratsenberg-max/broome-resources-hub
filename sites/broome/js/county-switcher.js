/* county-switcher.js — the county picker itself.
   Written Nov 25, 2026 to finish Deep's Q13/Q16 design (the notes designed
   the picker and county.js remembered the choice, but the switcher UI that
   ties them together was never delivered as a file).

   How the "dark counties" rule is enforced: this script reads
   data/counties.json and hands county.js ONLY the live county ids via
   county.setValid(). A county marked "live": false can never become
   current — not by tapping (its button is disabled), not by a ?county=
   link, not by an old saved choice on the device. It renders as a
   "Coming soon" button so people can see it's planned, not broken.

   To open a county when Dan gives the word (build step, no code change):
   1. In data/counties.json, set that county's "live" to true.
   2. Ship data/<county>/listings.json (and today.json if used).
   That's all. The picker, the labels, and every page that calls
   county.current() pick it up.

   Usage: put <div data-county-picker></div> where the picker belongs,
   load county.js first, then this file. Labels elsewhere on the page:
   any element with [data-county-name] gets the current county's name. */
(function () {
  "use strict";

  var DEFAULT_COUNTY = "broome";

  function start() {
    fetch("data/counties.json", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .catch(function () { return { counties: [{ id: DEFAULT_COUNTY, name: "Broome County", live: true }] }; })
      .then(function (cfg) {
        var counties = cfg.counties || [];
        var liveIds = counties.filter(function (c) { return c.live; }).map(function (c) { return c.id; });
        if (liveIds.indexOf(DEFAULT_COUNTY) === -1 && liveIds.length) DEFAULT_COUNTY = liveIds[0];
        window.county.setValid(liveIds);

        var current = window.county.current() || DEFAULT_COUNTY;

        /* Labels: fill every [data-county-name] with the current county. */
        var cur = counties.filter(function (c) { return c.id === current; })[0];
        var label = cur ? cur.name : current;
        Array.prototype.forEach.call(document.querySelectorAll("[data-county-name]"), function (n) {
          n.textContent = label;
        });
        document.documentElement.setAttribute("data-county", current);

        /* Picker: one button per county. Live = tappable. Dark = disabled. */
        Array.prototype.forEach.call(document.querySelectorAll("[data-county-picker]"), function (host) {
          host.innerHTML = "";
          host.classList.add("county-picker");
          counties.forEach(function (c) {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "county-btn";
            if (c.url && c.id !== current) {
              var a = document.createElement("a");
              a.href = c.url; a.textContent = c.name; a.className = "county-btn";
              host.appendChild(a); return;
            } else if (c.live) {
              b.textContent = c.name;
              if (c.id === current) {
                b.classList.add("active");
                b.setAttribute("aria-current", "true");
              }
              b.addEventListener("click", function () { window.county.choose(c.id); });
            } else {
              b.textContent = c.name + " — coming soon";
              b.disabled = true;
              b.classList.add("dark");
              b.title = "This county is not open yet.";
            }
            host.appendChild(b);
          });
        });

        /* Let the rest of the page react (data load, Today page, etc.). */
        document.dispatchEvent(new CustomEvent("brh:county-ready", { detail: { county: current } }));
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
