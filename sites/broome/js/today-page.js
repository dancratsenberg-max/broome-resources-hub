/* today-page.js — wires today.html. Shows only today's items. */
(function () {
  "use strict";

  function todayISO() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function start(event) {
    var c = event.detail.county;
    if (!c) { window.location.href = "index.html"; return; }
    var name = c.charAt(0).toUpperCase() + c.slice(1);
    document.getElementById("county-name").textContent = name;
    document.getElementById("county-name-2").textContent = name;

    var now = new Date();
    var months = ["January","February","March","April","May","June","July",
                  "August","September","October","November","December"];
    document.getElementById("today-date").textContent =
      months[now.getMonth()] + " " + now.getDate() + ", " + now.getFullYear();

    var area = document.getElementById("today-area");

    hubData.loadCounty(c).then(function (data) {
      var today = todayISO();
      var items = data.today.filter(function (it) { return it.date === today; });

      if (items.length === 0) {
        var p = document.createElement("p");
        p.className = "plain-line";
        p.textContent = "Nothing listed for today yet in " + name + ".";
        area.appendChild(p);
        var alt = document.createElement("p");
        alt.className = "plain-line small";
        alt.textContent = "You can search or tap a category on the home page.";
        area.appendChild(alt);
        return;
      }

      items.forEach(function (it) {
        var card = document.createElement("article");
        card.className = "today-card";
        var h = document.createElement("h3");
        h.textContent = it.title || "Today";
        card.appendChild(h);
        if (it.time) {
          var t = document.createElement("p");
          t.className = "listing-line";
          t.textContent = it.time;
          card.appendChild(t);
        }
        if (it.where) {
          var w = document.createElement("p");
          w.className = "listing-line";
          w.textContent = it.where;
          card.appendChild(w);
        }
        if (it.note) {
          var n = document.createElement("p");
          n.className = "listing-line small";
          n.textContent = it.note;
          card.appendChild(n);
        }
        area.appendChild(card);
      });

      hubWeather.wire(c);
    }).catch(function () {
      var p = document.createElement("p");
      p.className = "plain-line";
      p.textContent = "We couldn't load today's list. Please try again. " +
        "If it keeps happening, call 211.";
      area.appendChild(p);
    });
  }

  document.addEventListener("brh:county-ready", start, { once: true });
})();