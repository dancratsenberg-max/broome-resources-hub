/* ============================================================
   situation-search.js — front-end for the situation router.
   Part 2 of 3. Vanilla JS. No build step. No external calls.
   Reads: hubRouter (Part 1). Record shape: as in the PDF.
   Renders: situation picker → guidance card → live doors →
   missing list → plain-words TODOs. Nothing invented.

   DESK MERGE — Nov 25, 2026: graded against the live build and
   the real master. Two DeepSeek assumptions corrected in place:
   (1) the trigger-layer entry point (Section A), (2) hours/cost
   DO exist in the real record (doorCard). Load router.js (the
   merged Part 1, with the real-data adapter) BEFORE this file
   and pass it real master records — the adapter handles the
   shape. See INTEGRATE.md for the merge verdict and TODOs.
   ============================================================ */
var brhTel=window.brhTel=window.brhTel||function(s){/*r88: dial the first real number in the text*/s=String(s==null?'':s);var m=/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(s);return m?'+1'+m[1]+m[2]+m[3]:s.replace(/[^\d+]/g,'')};
(function () {
  "use strict";

  /* ------------------------------------------------------------
     A. TYPED PATH — DESK-GRADED Nov 25, 2026.
     DeepSeek wrote this section against a guessed entry point,
     window.hubTrigger.matchSituation. That function DOES NOT
     EXIST on the live site (checked against the r75 build).
     The live trigger layer's real entry points are:
       - window.__trigPick(btn)  (trigger-search.js: runs the
         button's data-q sentence through the search pipeline)
       - set #q, fire "input", call window.doSearch()
       - window.__brhHandleQuery(text)  (meaning-layer entry)
     None of them returns a situation id — they return doors.
     So the typed path on THIS page maps words to one of the 7
     situations with the keyword map below (DeepSeek's, kept and
     now honestly labeled as this page's own matcher, not a
     fallback for a function that was never there). If Seat 1
     wants typed sentences to ALSO run the full live search,
     hand the text to __brhHandleQuery / doSearch as the desk
     grid (situation-grid.js) does — the two surfaces coexist.
     ------------------------------------------------------------ */
  function matchSituationFromText(text) {
    var t = String(text || "").toLowerCase().trim();
    if (!t) return null;

    /* This page's own keyword matcher (see note above). */
    var FALLBACK = [
      { id: "hospital-sober", words: ["hospital", "sober", "recovery", "detox", "rehab", "meeting", "sponsor"] },
      { id: "eviction",       words: ["evict", "eviction", "rent", "landlord", "behind on rent", "notice to quit"] },
      { id: "no-food",        words: ["food", "hungry", "pantry", "groceries", "snap", "eat"] },
      { id: "no-ride",        words: ["ride", "transport", "bus", "appointment", "can't get there", "no car"] },
      { id: "benefits-letter", words: ["letter", "renewal", "benefits", "medicaid", "snap letter", "denied", "coverage"] },
      { id: "back-to-school", words: ["school", "college", "fafsa", "tap", "training", "ged", "classes"] },
      { id: "load-too-much",  words: ["too much", "overwhelmed", "can't keep up", "load", "exhausted", "give up"] }
    ];
    for (var i = 0; i < FALLBACK.length; i++) {
      for (var j = 0; j < FALLBACK[i].words.length; j++) {
        if (t.indexOf(FALLBACK[i].words[j]) !== -1) {
          return { id: FALLBACK[i].id, via: "page-keywords" };
        }
      }
    }
    return null;
  }

  /* ------------------------------------------------------------
     B. SMALL DOM HELPERS.
     ------------------------------------------------------------ */
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

  /* ------------------------------------------------------------
     C. DOOR CARD.
     Reads the record shape the router's adapter produces:
     id, name, category, subcategory, town, address, phone,
     website, description, verified, cross-lists — plus hours
     and cost when the real record carries them (it does).
     ------------------------------------------------------------ */
  function doorCard(rec) {
    var card = el("article", { class: "ss-door-card" });

    card.appendChild(el("h4", { class: "ss-door-name" }, rec.name || "(name not listed)"));

    var meta = [];
    if (rec.category) meta.push(rec.category);
    if (rec.subcategory) meta.push(rec.subcategory);
    if (rec.town) meta.push(rec.town);
    if (meta.length) card.appendChild(el("p", { class: "ss-door-meta" }, meta.join(" · ")));

    if (rec.description) card.appendChild(el("p", { class: "ss-door-desc" }, rec.description));

    var contact = el("p", { class: "ss-door-contact" });
    if (rec.phone) {
      var tel = el("a", { href: "tel:" + brhTel(String(rec.phone)) }, rec.phone);
      contact.appendChild(tel);
    }
    if (rec.website) {
      if (contact.firstChild) contact.appendChild(document.createTextNode(" · "));
      var web = el("a", { href: rec.website, target: "_blank", rel: "noopener" }, "Website");
      contact.appendChild(web);
    }
    if (contact.firstChild) card.appendChild(contact);

    if (rec.address) card.appendChild(el("p", { class: "ss-door-addr" }, rec.address));

    /* DESK MERGE Nov 25, 2026: DeepSeek wrote this against the
       brief's shape, which had no hours/cost. The REAL record
       carries both (free-text `hours` and `cost`), and the
       router's adapter passes them through — so print them when
       present, and keep the plain TODO line only when absent.
       Call-ahead has no field of its own; it lives in the real
       record's status/hours text, which prints with the card. */
    if (rec.hours) card.appendChild(el("p", { class: "ss-door-hours" }, rec.hours));
    if (rec.cost) card.appendChild(el("p", { class: "ss-door-cost" }, rec.cost));
    if (!rec.hours && !rec.cost) {
      card.appendChild(el("p", { class: "ss-door-todo" },
        "Hours and cost are not in our list yet. Call before going."));
    }

    if (rec.verified === false) {
      card.appendChild(el("p", { class: "ss-door-unverified" },
        "This one has not been checked recently."));
    }
    if (rec["cross-lists"] && rec["cross-lists"].length) {
      card.appendChild(el("p", { class: "ss-door-cross" },
        "Also listed under: " + rec["cross-lists"].join(", ")));
    }
    return card;
  }

  /* ------------------------------------------------------------
     D. GUIDANCE CARD — shown FIRST, before any door.
     Content comes straight from hubRouter.getSituation(id).
     ------------------------------------------------------------ */
  function guidanceCard(sit, note) {
    var card = el("section", { class: "ss-guide", "aria-labelledby": "ss-guide-title" });
    card.appendChild(el("h2", { id: "ss-guide-title" }, sit.title));
    if (sit.short) card.appendChild(el("p", { class: "ss-guide-short" }, sit.short));
    if (note) card.appendChild(el("p", { class: "ss-guide-note" }, note));

    card.appendChild(section("Do this first", sit.doFirst, "ol"));
    card.appendChild(section("What to gather before calling anyone", sit.gather, "ul"));
    card.appendChild(section("The traps", sit.traps, "ul"));
    if (sit.doorMayClose) {
      var d = el("section", { class: "ss-guide-sub" });
      d.appendChild(el("h3", null, "The door that may close"));
      d.appendChild(el("p", null, sit.doorMayClose));
      card.appendChild(d);
    }
    return card;
  }
  function section(title, items, tag) {
    var s = el("section", { class: "ss-guide-sub" });
    s.appendChild(el("h3", null, title));
    var list = el(tag, null);
    (items || []).forEach(function (t) { list.appendChild(el("li", null, t)); });
    s.appendChild(list);
    return s;
  }

  /* ------------------------------------------------------------
     E. MISSING LIST — plain words, never hidden.
     ------------------------------------------------------------ */
  function missingBlock(missing, town) {
    if (!missing || missing.length === 0) return null;
    var s = el("section", { class: "ss-missing" });
    s.appendChild(el("h3", null,
      town ? "What we didn't find in " + town : "What we didn't find"));
    s.appendChild(el("p", { class: "ss-missing-lead" },
      "We looked, and these are the gaps. This is not a dead end — call 211 and a person will help with these."));
    var ul = el("ul", null);
    missing.forEach(function (m) { ul.appendChild(el("li", null, m)); });
    s.appendChild(ul);
    return s;
  }

  /* ------------------------------------------------------------
     F. DOORS BLOCK — direct, then cross-trigger, deduped.
     ------------------------------------------------------------ */
  function doorsBlock(result, town) {
    var s = el("section", { class: "ss-doors" });
    var any = (result.direct.length + result.cross.length) > 0;

    if (!any) {
      s.appendChild(el("p", { class: "ss-doors-none" },
        town
          ? "We didn't find a listed door in " + town + " for this situation."
          : "We didn't find a listed door for this situation yet."));
      return s;
    }

    if (result.direct.length) {
      s.appendChild(el("h3", null, town ? "In " + town : "Nearby"));
      var dList = el("div", { class: "ss-door-list" });
      result.direct.forEach(function (r) { dList.appendChild(doorCard(r)); });
      s.appendChild(dList);
    }
    if (result.cross.length) {
      s.appendChild(el("h3", null, "Also worth calling"));
      var cList = el("div", { class: "ss-door-list" });
      result.cross.forEach(function (r) { cList.appendChild(doorCard(r)); });
      s.appendChild(cList);
    }
    return s;
  }

  /* ------------------------------------------------------------
     G. THE PICKER — 7 buttons + a type-a-sentence box.
     The 7 buttons come from hubRouter.situations(). The typed
     box goes through the trigger layer (or the marked fallback).
     ------------------------------------------------------------ */
  function renderPicker(mount, onPick) {
    clear(mount);
    var wrap = el("section", { class: "ss-picker" });
    wrap.appendChild(el("h2", null, "What's going on?"));
    wrap.appendChild(el("p", { class: "ss-picker-lead" },
      "Pick the one that's most on fire today. You can come back for the others."));

    var grid = el("div", { class: "ss-picker-grid" });
    hubRouter.situations().forEach(function (sit) {
      var b = el("button", { type: "button", class: "ss-sit-btn" });
      b.appendChild(el("span", { class: "ss-sit-title" }, sit.title));
      if (sit.short) b.appendChild(el("span", { class: "ss-sit-short" }, sit.short));
      b.addEventListener("click", function () { onPick(sit.id, "picker"); });
      grid.appendChild(b);
    });
    wrap.appendChild(grid);

    var typed = el("form", { class: "ss-typed" });
    typed.appendChild(el("label", { for: "ss-typed-input", class: "ss-typed-label" },
      "Or type what's going on, in your own words."));
    var input = el("input", {
      id: "ss-typed-input", type: "search", class: "ss-typed-input",
      placeholder: "For example: I'm being evicted", autocomplete: "off"
    });
    var submit = el("button", { type: "submit", class: "ss-typed-btn" }, "Find help");
    typed.appendChild(input);
    typed.appendChild(submit);
    var typedNote = el("p", { class: "ss-typed-note", "aria-live": "polite" });
    typed.appendChild(typedNote);

    typed.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = input.value.trim();
      if (!t) return;
      var hit = matchSituationFromText(t);
      if (hit && hit.id && hubRouter.getSituation(hit.id)) {
        onPick(hit.id, hit.via);
      } else {
        typedNote.textContent =
          "We didn't catch which one that is. Try the buttons above, or call 211 and a person will help.";
      }
    });

    wrap.appendChild(typed);
    mount.appendChild(wrap);
  }

  /* ------------------------------------------------------------
     H. THE RESULT VIEW — guidance first, then doors, then missing.
     ------------------------------------------------------------ */
  function renderSituation(mount, situationId, opts) {
    var sit = hubRouter.getSituation(situationId);
    clear(mount);
    if (!sit) {
      mount.appendChild(el("p", { class: "ss-error" },
        "We couldn't open that situation. Try picking one again."));
      return;
    }
    var town = opts.town || null;

    /* Back to picker. */
    var back = el("button", { type: "button", class: "ss-back" }, "← Pick a different situation");
    back.addEventListener("click", function () { opts.onBack && opts.onBack(); });
    mount.appendChild(back);

    /* Guidance FIRST. */
    var note = null;
    if (opts.via === "fallback-keywords") {
      note = "We matched your words with a simple list. If that's not right, pick a button above.";
    } else if (opts.via === "trigger-layer") {
      note = "We matched your words to this situation.";
    }
    mount.appendChild(guidanceCard(sit, note));

    /* Then doors. */
    var result = hubRouter.doorsFor(situationId, opts.listings || [], {
      town: town,
      directCategory: opts.directCategory || null
    });
    mount.appendChild(doorsBlock(result, town));

    /* Then the missing list — plain words, never hidden. */
    var mb = missingBlock(result.missing, town);
    if (mb) mount.appendChild(mb);

    /* Then the plain-words "a person will help" line, always. */
    mount.appendChild(el("p", { class: "ss-help-line" },
      "If any of this is wrong, or if you'd rather talk to a person, call 211. They can help you find what you need."));
  }

  /* ------------------------------------------------------------
     I. PUBLIC ENTRY POINT.
     hubSituationSearch.mount(el, { listings, town, directCategories })
     - listings: the records array (PDF shape).
     - town: optional; filters doors and labels the missing list.
     - directCategories: optional map { situationId → category string }
       so each situation can show its own primary doors first.
     Returns a small API with .open(id) and .back().
     ------------------------------------------------------------ */
  function mount(mountEl, cfg) {
    cfg = cfg || {};
    var state = { view: "picker", lastId: null };

    function showPicker() {
      state.view = "picker"; state.lastId = null;
      renderPicker(mountEl, function (id, via) { open(id, via); });
    }
    function open(id, via) {
      state.view = "situation"; state.lastId = id;
      var directCategory = (cfg.directCategories || {})[id] || null;
      renderSituation(mountEl, id, {
        listings: cfg.listings || [],
        town: cfg.town || null,
        directCategory: directCategory,
        via: via || null,
        onBack: showPicker
      });
    }

    showPicker();
    return { open: open, back: showPicker, getState: function () { return state; } };
  }

  window.hubSituationSearch = { mount: mount, matchSituationFromText: matchSituationFromText };
})();