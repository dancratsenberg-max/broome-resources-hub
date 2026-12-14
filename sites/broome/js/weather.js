/* weather.js — the weather button. Opens NWS 7-day forecast in a new tab.
   VERBATIM from Deep's Q19 code (Nov 15 working notes, Codes folder). */
(function () {
  "use strict";

  /* NWS forecast pages by county. Real public NWS addresses.
     If NWS changes them, update this map only. */
  var NWS = {
    broome:    "https://www.weather.gov/bgm/",
    tioga:     "https://www.weather.gov/bgm/",
    jefferson: "https://www.weather.gov/buf/"
  };

  function openForecast(countyId) {
    var url = NWS[countyId];
    if (!url) {
      /* Plain-words failure — never invent a link. */
      alert("We don't have a weather link for this county yet.");
      return;
    }
    window.open(url, "_blank", "noopener");
  }

  function wire(countyId) {
    var btns = document.querySelectorAll(".weather-btn");
    for (var i = 0; i < btns.length; i++) {
      (function (b) {
        b.addEventListener("click", function () { openForecast(countyId); });
      })(btns[i]);
    }
  }

  window.hubWeather = { wire: wire };
})();
