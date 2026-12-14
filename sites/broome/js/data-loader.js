/* data-loader.js — loads one county's data files. Part 4 of the code.
   VERBATIM from Deep's Q19 code (Nov 15 working notes, Codes folder). */
(function () {
  "use strict";

  var cache = {};   /* countyId -> { listings, today } */

  function getJSON(path) {
    return fetch(path, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("load failed: " + path);
      return r.json();
    });
  }

  function loadCounty(countyId) {
    if (cache[countyId]) return Promise.resolve(cache[countyId]);
    var base = "data/" + countyId + "/";
    return Promise.all([
      getJSON(base + "listings.json").catch(function () { return { listings: [] }; }),
      getJSON(base + "today.json").catch(function () { return { items: [] }; })
    ]).then(function (res) {
      var data = {
        listings: Array.isArray(res[0]) ? res[0] : (res[0].listings || []),
        today: res[1].items || []
      };
      cache[countyId] = data;
      return data;
    });
  }

  window.hubData = {
    loadCounty: loadCounty,
    clearCache: function () { cache = {}; }
  };
})();
