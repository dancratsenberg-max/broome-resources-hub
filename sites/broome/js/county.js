/* county.js — knows the county; remembers it on the device.
   VERBATIM from Deep's Q16 code (Nov 15 working notes, Codes folder).
   The one change from the original: none. Do not edit casually — every
   county page leans on county.current(). */
(function () {
  "use strict";

  var STORE_KEY = "hub_county";
  var VALID = null; /* filled from counties.json on first load */

  function readParam() {
    var m = new URLSearchParams(window.location.search);
    var c = m.get("county");
    return c ? c.toLowerCase() : null;
  }
  function readStore() {
    try { return window.localStorage.getItem(STORE_KEY); }
    catch (e) { return null; }
  }
  function writeStore(c) {
    try { window.localStorage.setItem(STORE_KEY, c); return true; }
    catch (e) { return false; }
  }
  function isValid(c) {
    return !!c && Array.isArray(VALID) && VALID.indexOf(c) !== -1;
  }

  var county = {
    setValid: function (ids) { VALID = ids; },
    /* The one helper every page uses. */
    current: function () {
      var fromUrl = readParam();
      if (isValid(fromUrl)) { writeStore(fromUrl); return fromUrl; }
      var fromStore = readStore();
      if (isValid(fromStore)) return fromStore;
      return null;
    },
    /* Called when the visitor taps a county. */
    choose: function (id) {
      if (!isValid(id)) return;
      writeStore(id);
      var url = new URL(window.location.href);
      url.searchParams.set("county", id);
      window.location.href = url.toString();
    },
    canRemember: function () {
      try {
        window.localStorage.setItem("hub_test", "1");
        window.localStorage.removeItem("hub_test");
        return true;
      } catch (e) { return false; }
    }
  };

  window.county = county;
})();
