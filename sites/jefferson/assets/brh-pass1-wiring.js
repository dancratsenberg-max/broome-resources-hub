/* Pass 1 Wiring — desk-built data hook for Scott's Pass 1 frame pieces.
   Runs on cat/ and sub/ pages only (injected there by apply_pass1_frame.py,
   after brh-pass1-feed.js). Builds the filter/slice bar from listings.json,
   syncs the unified town picker, and pins one open-today listing where the
   schedule data supports it.

   Phase 3B (cat pages): the middle of a category page is the category's
   FULL listings feed, rendered client-side from listings.json — 30 cards
   per page, keyword + unified town picker + slice select over the full
   lane set, left-rail folder clicks filtering in place, and the phase14
   "Refine your results" block folded into the slice bar (its sort and
   schedule controls, which have no slice-bar equivalent, are kept visible
   and wired into the feed's filter state). Rendered cards replicate the
   baked cards' markup exactly (fitted against all 21,042 baked cards in
   the tree: 90.4% byte-identical from listings.json alone; the residual
   differences are bake-time data vintage, documented in
   WIRING-REPORT-3B.md). Sub pages keep the Phase 3 behavior untouched:
   their full folder set is already baked on the page.

   Coexistence with phase14-filters.js: p14 owns the `hidden` attribute on
   listing cards. This script never sets `hidden` on cards; its own
   filtering uses the .brh-pass1-filtered-out class (sub/fallback path) or
   element replacement (cat full-feed path), so the two systems compose
   and neither corrupts the other's state. On cat pages the wiring also
   defuses p14's handlers on the kept sort/day/time controls (capture-phase
   stopPropagation) so p14 never re-renders over the full feed. */
var brhTel=window.brhTel=window.brhTel||function(s){/*r88: dial the first real number in the text*/s=String(s==null?'':s);var m=/(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)/.exec(s);return m?'+1'+m[1]+m[2]+m[3]:s.replace(/[^\d+]/g,'')};
(() => {
  const pathMatch = window.location.pathname.match(/\/(cat|sub)\/([^/]+?)(?:\.html)?$/);
  if (!pathMatch) return;

  const isSub = pathMatch[1] === "sub";
  let laneSlug = pathMatch[2];
  let subSlug = null;
  if (isSub) {
    const cut = pathMatch[2].indexOf("--");
    if (cut < 0) return;
    laneSlug = pathMatch[2].slice(0, cut);
    subSlug = pathMatch[2].slice(cut + 2);
  }

  const slugify = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  // Town normalization: trim + collapse whitespace, then Title Case.
  // (Matches phase14-filters' normalizeTown on the values actually present:
  // listings.json town values carry no ", NY ZIP" suffixes — verified.)
  const normTown = (t) => {
    const clean = String(t || "").trim().replace(/\s+/g, " ");
    if (!clean) return "";
    return clean.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  };

  // ---- Card construction (Phase 3B) ----
  // Replicates the baked cards' generator, fitted against every baked card
  // in the tree. DOM APIs only, so text is escaped exactly as the baked
  // markup has it.
  const townSegOf = (r) => {
    const addr = r.address || "";
    if (!addr) return null;
    if (addr.includes(",")) {
      const parts = addr.split(",");
      if (parts.length >= 3) return parts[parts.length - 2].trim() || null;
      return null;
    }
    return r.town || null;
  };
  const telOf = (seg) => {
    const noExt = String(seg || "").split(/\bext\b/i)[0];
    const d = noExt.replace(/\D/g, "");
    if (d.length === 10) return "+1" + d;
    if (d.length === 11 && d.startsWith("1")) return "+" + d;
    return null;
  };
  function buildCard(r) {
    const el = document.createElement("details");
    el.className = "lrow";
    el.id = `r-${r.id}`;
    el.setAttribute("data-town", r.town || "");
    el.setAttribute("data-schedule", JSON.stringify(r.schedule || []));
    el.setAttribute("data-resource-card", "");

    const summary = document.createElement("summary");
    const b = document.createElement("b");
    b.textContent = r.name || "";
    summary.appendChild(b);
    const ts = townSegOf(r);
    if (ts) summary.appendChild(document.createTextNode(` · ${ts}`));
    if (r.phone) summary.appendChild(document.createTextNode(` · ${r.phone}`));
    el.appendChild(summary);

    const body = document.createElement("div");
    body.className = "lrowbody";
    const para = (build) => {
      const p = document.createElement("p");
      build(p);
      body.appendChild(p);
    };
    if (r.what) para((p) => { p.textContent = r.what; });
    if (r.who) para((p) => {
      const sb = document.createElement("b");
      sb.textContent = "Served:";
      p.append(sb, document.createTextNode(` ${r.who}`));
    });
    if (r.address) para((p) => { p.textContent = r.address; });
    if (r.phone) para((p) => {
      const segs = String(r.phone).split(";").map((s) => s.trim()).filter(Boolean);
      segs.forEach((seg, i) => {
        if (i) p.appendChild(document.createTextNode("; "));
        const tel = telOf(seg);
        if (tel) {
          const a = document.createElement("a");
          a.href = `tel:${tel}`;
          a.textContent = seg;
          p.appendChild(a);
        } else {
          p.appendChild(document.createTextNode(seg));
        }
      });
    });
    if (r.hours) para((p) => { p.textContent = r.hours; });
    if (r.website) para((p) => {
      const a = document.createElement("a");
      a.href = /^https?:\/\//i.test(r.website) ? r.website : `https://${r.website}`;
      a.textContent = r.website;
      p.appendChild(a);
    });
    if (r.email) para((p) => { p.textContent = r.email; });
    para((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("onclick", `saveToMyList('${r.id}')`);
      btn.textContent = "☆ Save to My List";
      p.appendChild(btn);
    });
    el.appendChild(body);
    return el;
  }

  function ensureStyle() {
    if (document.getElementById("brh-pass1-wiring-style")) return;
    const style = document.createElement("style");
    style.id = "brh-pass1-wiring-style";
    style.textContent = [
      "details.lrow.brh-pass1-filtered-out{display:none!important}",
      ".brh-pass1-pager{display:flex;gap:.75rem;align-items:center;justify-content:center;flex-wrap:wrap;margin:1rem 0}",
      ".brh-pass1-pager[hidden]{display:none!important}",
      ".brh-pass1-pager button[disabled]{opacity:.45}",
      ".brh-pass1-extra-filters{display:flex;gap:1rem;flex-wrap:wrap;align-items:center;margin:.5rem 0}",
      ".brh-pass1-extra-filters label{display:inline-flex;gap:.4rem;align-items:center}",
      "#p14.brh-pass1-refine-folded{display:none!important}",
      "#p14-more.brh-pass1-p14-more-folded{display:none!important}",
    ].join("\n");
    document.head.appendChild(style);
  }

  async function init() {
    const main = document.querySelector("main#brh64-main");
    if (!main || !window.BRHPass1) return;
    ensureStyle();

    const cards = [...main.querySelectorAll("details.lrow")];
    const cardId = (el) => (el.id || "").replace(/^r-/, "");
    const cardTownFallback = (el) => normTown(el.dataset.town || "");

    // ---- Page-declared folder override (e.g. Stretch Your Dollar): the
    // page names the sub shelves that make up its folder, across lanes. ----
    const folderSubsMeta = document.querySelector('meta[name="brh-folder-subs"]');
    const folderSubs = folderSubsMeta
      ? new Set(folderSubsMeta.getAttribute("content").split("|").map((s) => s.trim()).filter(Boolean))
      : null;

    // ---- Load the folder's records (full set lives in listings.json) ----
    let folder = null;
    let byId = new Map();
    let jsonLoaded = false;
    try {
      const res = await fetch("/data/jefferson/listings.json");
      if (!res.ok) throw new Error(`listings.json HTTP ${res.status}`);
      const records = await res.json();
      folder = records.filter(
        (r) =>
          (folderSubs ? folderSubs.has(slugify(r.sub)) : slugify(r.lane) === laneSlug) &&
          (!isSub || slugify(r.sub) === subSlug)
      );
      byId = new Map(folder.map((r) => [r.id, r]));
      jsonLoaded = true;
    } catch (err) {
      // Fallback: work from the baked cards alone (ids + data-town).
      folder = cards.map((el) => ({ id: cardId(el), town: el.dataset.town || "" }));
      byId = new Map(folder.map((r) => [r.id, r]));
    }
    const folderTotal = folder.length;
    const cardTown = (el) => {
      const rec = byId.get(cardId(el));
      return rec ? normTown(rec.town) : cardTownFallback(el);
    };

    // ---- Build Scott's slice bar ----
    const bar = window.BRHPass1.buildFilterAndSliceBar(main, folderTotal);
    if (!bar) return;
    const { kwInput, townSelect, sliceSelect, countBadge } = bar;
    const barEl = kwInput.closest(".brh-slice-bar");

    // ---- Town options from the folder's records ----
    const townCounts = new Map();
    for (const r of folder) {
      const t = normTown(r.town);
      if (t) townCounts.set(t, (townCounts.get(t) || 0) + 1);
    }
    for (const t of [...townCounts.keys()].sort((a, b) => a.localeCompare(b))) {
      townSelect.add(new Option(t, t));
    }
    const ensureTownOption = (t) => {
      if (t && ![...townSelect.options].some((o) => o.value === t)) {
        townSelect.add(new Option(t, t));
      }
    };

    // ---- Urgent pin: one open-today listing, from schedule-feed.json ----
    const renderPin = async () => {
      try {
        const res = await fetch("/data/jefferson/schedule-feed.json");
        if (!res.ok) throw new Error(`schedule-feed.json HTTP ${res.status}`);
        const feed = await res.json();
        const folderIds = new Set(folder.map((r) => r.id));
        const now = new Date();
        const today = now.getDay(); // schedule day convention: 0 = Sunday
        const nowHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const openToday = feed.filter(
          (e) => folderIds.has(e.id) && Array.isArray(e.schedule) && e.schedule.some((s) => s.day === today)
        );
        // Dec 16 Sarge: say "open now" only when it is; skip places already closed for the day; give the count; food folders link to Food & Basics Today.
        const allDay = (s) => s.start <= "00:01" && s.end >= "23:58"; // placeholder all-day spans are not real hours
        const isNow = (e) => e.schedule.some((s) => s.day === today && !allDay(s) && s.start <= nowHHMM && nowHHMM <= s.end);
        const isLater = (e) => e.schedule.some((s) => s.day === today && s.start > nowHHMM);
        const stillToday = openToday.filter((e) => isNow(e) || isLater(e));
        if (stillToday.length) {
          const pick = stillToday.find(isNow) || stillToday.slice().sort((a, b) => (Math.min(...a.schedule.filter((s) => s.day === today && s.start > nowHHMM).map((s) => +s.start.replace(":", "")))) - (Math.min(...b.schedule.filter((s) => s.day === today && s.start > nowHHMM).map((s) => +s.start.replace(":", "")))))[0];
          const nowCount = stillToday.filter(isNow).length;
          const pin = document.createElement("div");
          pin.className = "brh-urgent-listing-pin";
          const strong = document.createElement("strong");
          strong.textContent = isNow(pick) ? "Open now: " : "Opens later today: ";
          pin.appendChild(strong);
          pin.appendChild(document.createTextNode(pick.name || ""));
          if (pick.town) pin.appendChild(document.createTextNode(` · ${pick.town}`));
          if (pick.phone) {
            pin.appendChild(document.createTextNode(" · "));
            const a = document.createElement("a");
            a.href = `tel:${brhTel(pick.phone)}`;
            a.textContent = pick.phone;
            pin.appendChild(a);
          }
          const more = document.createElement("span");
          more.className = "brh-pin-more";
          more.textContent = ` (${nowCount} open now, ${stillToday.length} still open today in this folder, by posted hours. Call ahead.)`;
          pin.appendChild(more);
          if (/^\/(sub|cat)\/(food-assistance|community-meals|everyday-essentials)/.test(location.pathname)) {
            pin.appendChild(document.createTextNode(" "));
            const t = document.createElement("a");
            t.href = "/today/";
            t.textContent = "All food & basics open today →";
            pin.appendChild(t);
          }
          if (barEl) barEl.after(pin);
          else main.prepend(pin);
        }
      } catch (err) {
        // No pin without schedule data — never fake one.
      }
    };

    // ================================================================
    // Phase 3B — cat pages: render the FULL lane feed in place.
    // ================================================================
    if (!isSub && jsonLoaded && folderTotal > 0) {
      await initCatFeed();
      return;
    }

    // ---- Filter state + application (Phase 3: baked-card pages) ----
    const state = { kw: "", town: "", slice: "" };
    const applyFilters = () => {
      let shown = 0;
      for (const el of cards) {
        let ok = true;
        if (state.kw && !el.textContent.toLowerCase().includes(state.kw)) ok = false;
        if (ok && state.town && cardTown(el) !== state.town) ok = false;
        if (ok && state.slice) {
          if (state.slice === "__none__") ok = !cardTown(el);
          else ok = cardTown(el) === state.slice;
        }
        el.classList.toggle("brh-pass1-filtered-out", !ok);
        if (ok) shown += 1;
      }
      const suffix = state.town || (state.slice === "__none__" ? "No town listed" : state.slice) || "";
      window.BRHPass1.renderCountBadge(countBadge, shown, shown, folderTotal, suffix);
    };

    kwInput.addEventListener("input", () => {
      state.kw = kwInput.value.trim().toLowerCase();
      applyFilters();
    });

    // ---- Slice select (visible only at folderTotal >= 1000, per Scott) ----
    if (folderTotal >= 1000) {
      if (!isSub) {
        // Cat page fallback (listings.json unavailable): slice by sub.
        // The full sub sets live on their own sub pages (cat pages bake
        // only a preview), so a slice choice navigates to the matching
        // sub page — the structure's natural behavior.
        const subCounts = new Map();
        for (const r of folder) {
          if (!r.sub) continue;
          const key = slugify(r.sub);
          const entry = subCounts.get(key) || { name: r.sub, count: 0 };
          entry.count += 1;
          subCounts.set(key, entry);
        }
        for (const [key, entry] of [...subCounts.entries()].sort((a, b) => b[1].count - a[1].count)) {
          sliceSelect.add(new Option(`${entry.name} (${entry.count})`, key));
        }
        sliceSelect.addEventListener("change", () => {
          if (sliceSelect.value) {
            window.location.href = `../sub/${laneSlug}--${sliceSelect.value}.html`;
          }
        });
      } else {
        // Sub page: the full folder is baked on this page, so slice in
        // place — by town, the field the records actually carry.
        for (const t of [...townCounts.keys()].sort((a, b) => a.localeCompare(b))) {
          sliceSelect.add(new Option(`${t} (${townCounts.get(t)})`, t));
        }
        const noTown = folder.filter((r) => !normTown(r.town)).length;
        if (noTown) sliceSelect.add(new Option(`No town listed (${noTown})`, "__none__"));
        sliceSelect.addEventListener("change", () => {
          state.slice = sliceSelect.value;
          applyFilters();
        });
      }
    }

    // ---- Unified town picker bridge ----
    window.BRHPass1.syncUnifiedTownPicker((townName) => {
      const t = normTown(townName);
      ensureTownOption(t);
      if (townSelect.value !== t) townSelect.value = t;
      state.town = t;
      applyFilters();
    });

    applyFilters();
    await renderPin();

    // ================================================================
    // Phase 3B implementation (runs only on cat pages with
    // listings.json loaded). Replaces the baked preview with the
    // full lane feed.
    // ================================================================
    async function initCatFeed() {
      const PER_PAGE = 30;
      main.classList.add("brh-full-feed");
      const bakedCards = cards;

      // Feed host: the element holding the baked preview cards.
      const host = bakedCards.length ? bakedCards[0].parentNode : main;
      const moreBtn = document.getElementById("p14-more");

      // Card elements: reuse the baked element for a record when the page
      // baked one (identical by construction); build the rest from the
      // record. Elements are cached so paging/filtering never rebuilds.
      const elById = new Map();
      for (const el of bakedCards) {
        const id = cardId(el);
        if (id && !elById.has(id)) elById.set(id, el);
        el.removeAttribute("hidden"); // p14's paging state does not carry over
        el.classList.remove("brh-pass1-filtered-out");
      }
      const cardFor = (rec) => {
        let el = elById.get(rec.id);
        if (!el) {
          el = buildCard(rec);
          elById.set(rec.id, el);
        }
        return el;
      };
      // Detach the baked preview (the feed render re-adds in record
      // order). Cards whose record is not in this lane's folder (rare
      // cross-shelf bakes) are not re-added: the feed is the lane's
      // record set.
      for (const el of bakedCards) if (el.parentNode === host) el.remove();

      // ---- Pager ----
      const pager = document.createElement("div");
      pager.className = "brh-pass1-pager";
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.textContent = "← Previous";
      const pageInfo = document.createElement("span");
      pageInfo.className = "brh-pass1-pageinfo";
      pageInfo.setAttribute("aria-live", "polite");
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.textContent = "Next →";
      pager.append(prevBtn, pageInfo, nextBtn);
      host.insertBefore(pager, moreBtn && moreBtn.parentNode === host ? moreBtn : null);

      // ---- Filter state ----
      const fstate = { kw: "", town: "", sub: "", sort: "original", day: "", time: "", page: 1 };
      const subNameBySlug = new Map();
      const subCounts = new Map();
      for (const r of folder) {
        if (!r.sub) continue;
        const key = slugify(r.sub);
        if (!subNameBySlug.has(key)) subNameBySlug.set(key, r.sub);
        subCounts.set(key, (subCounts.get(key) || 0) + 1);
      }
      const haystack = new Map(
        folder.map((r) => [
          r.id,
          [r.name, r.what, r.description, r.town].filter(Boolean).join(" ").toLowerCase(),
        ])
      );
      const matches = (r) => {
        if (fstate.sub && slugify(r.sub) !== fstate.sub) return false;
        if (fstate.town && normTown(r.town) !== fstate.town) return false;
        if (fstate.kw) {
          const h = haystack.get(r.id) || "";
          for (const term of fstate.kw.split(/\s+/)) if (!h.includes(term)) return false;
        }
        if (fstate.day || fstate.time) {
          const sch = Array.isArray(r.schedule) ? r.schedule : [];
          const ok = sch.some(
            (s) =>
              (!fstate.day || String(s.day) === fstate.day) &&
              (!fstate.time || (s.start <= fstate.time && s.end >= fstate.time))
          );
          if (!ok) return false;
        }
        return true;
      };

      let currentCards = [];
      const renderFeed = () => {
        let filtered = folder.filter(matches);
        if (fstate.sort === "az") filtered = [...filtered].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        if (fstate.sort === "za") filtered = [...filtered].sort((a, b) => (b.name || "").localeCompare(a.name || ""));
        const total = filtered.length;
        const pages = Math.max(1, Math.ceil(total / PER_PAGE));
        if (fstate.page > pages) fstate.page = pages;
        if (fstate.page < 1) fstate.page = 1;
        const sliceRecs = filtered.slice((fstate.page - 1) * PER_PAGE, fstate.page * PER_PAGE);
        for (const el of currentCards) el.remove();
        currentCards = sliceRecs.map((rec) => {
          const el = cardFor(rec);
          host.insertBefore(el, pager);
          return el;
        });
        const suffix = fstate.sub ? subNameBySlug.get(fstate.sub) || "" : fstate.town || "";
        window.BRHPass1.renderCountBadge(countBadge, sliceRecs.length, total, folderTotal, suffix);
        pager.hidden = total <= PER_PAGE;
        pageInfo.textContent = `Page ${fstate.page} of ${pages}`;
        prevBtn.disabled = fstate.page <= 1;
        nextBtn.disabled = fstate.page >= pages;
      };
      prevBtn.addEventListener("click", () => { fstate.page -= 1; renderFeed(); });
      nextBtn.addEventListener("click", () => { fstate.page += 1; renderFeed(); });

      // ---- Slice bar wiring over the full set ----
      kwInput.addEventListener("input", () => {
        fstate.kw = kwInput.value.trim().toLowerCase();
        fstate.page = 1;
        renderFeed();
      });
      if (folderTotal >= 1000) {
        // Monster folder: slice by sub, in place (supersedes the Phase 3
        // navigate-to-sub-page preview workaround on cat pages).
        for (const [key, count] of [...subCounts.entries()].sort((a, b) => b[1] - a[1])) {
          sliceSelect.add(new Option(`${subNameBySlug.get(key)} (${count})`, key));
        }
        sliceSelect.addEventListener("change", () => {
          fstate.sub = sliceSelect.value;
          fstate.page = 1;
          renderFeed();
        });
      }
      window.BRHPass1.syncUnifiedTownPicker((townName) => {
        const t = normTown(townName);
        ensureTownOption(t);
        if (townSelect.value !== t) townSelect.value = t;
        fstate.town = t;
        fstate.page = 1;
        renderFeed();
      });

      // ---- Left-rail folder clicks filter in place ----
      const rail = main.querySelector("aside.brh5-left");
      if (rail) {
        rail.addEventListener("click", (e) => {
          const a = e.target.closest("a[href]");
          if (!a) return;
          if (folderSubs) {
            const dsub = a.getAttribute("data-brh-sub") || "";
            if (!dsub || !subNameBySlug.has(dsub)) return;
            e.preventDefault();
            fstate.sub = fstate.sub === dsub ? "" : dsub;
            if (sliceSelect && [...sliceSelect.options].some((o) => o.value === fstate.sub)) {
              sliceSelect.value = fstate.sub;
            }
            fstate.page = 1;
            renderFeed();
            return;
          }
          let p;
          try {
            p = new URL(a.getAttribute("href"), window.location.href).pathname;
          } catch (err) {
            return;
          }
          const m = p.match(/\/sub\/([^/]+?)(?:\.html)?$/);
          if (!m) return;
          const cut = m[1].indexOf("--");
          if (cut < 0 || m[1].slice(0, cut) !== laneSlug) return;
          const sub = m[1].slice(cut + 2);
          if (!subNameBySlug.has(sub)) return;
          e.preventDefault();
          // Re-clicking the active folder clears the sub filter.
          fstate.sub = fstate.sub === sub ? "" : sub;
          if (sliceSelect && [...sliceSelect.options].some((o) => o.value === fstate.sub)) {
            sliceSelect.value = fstate.sub;
          }
          fstate.page = 1;
          renderFeed();
        });
      }

      // ---- "Refine your results" fold-in ----
      // The slice bar is the single filter bar on cat pages. The p14
      // block is hidden reversibly (a class only; no markup deleted) —
      // EXCEPT its sort / schedule-day / schedule-time controls, which
      // have no slice-bar equivalent: those labels are MOVED (not
      // deleted) into a row under the slice bar and wired into the
      // feed's filter state, with p14's own handlers on them defused.
      // p14's keyword, town, and "Service keyword" controls fold into
      // the slice bar's keyword + town picker (same function).
      const p14 = document.getElementById("p14");
      if (p14) {
        const sortSel = p14.querySelector("[data-sort]");
        const daySel = p14.querySelector("[data-day]");
        const timeInp = p14.querySelector("[data-time]");
        const sortNode = sortSel ? sortSel.closest("label") || sortSel : null;
        const dayNode = daySel ? daySel.closest("label") || daySel : null;
        const timeNode = timeInp ? timeInp.closest("label") || timeInp : null;
        const keep = [sortNode, dayNode, timeNode].filter(Boolean);
        if (keep.length) {
          // p14 hid the schedule labels when no BAKED card carried a
          // schedule; judge by the full folder instead.
          const folderHasSchedule = folder.some((r) => Array.isArray(r.schedule) && r.schedule.length);
          if (folderHasSchedule) {
            if (dayNode) dayNode.hidden = false;
            if (timeNode) timeNode.hidden = false;
          }
          const extra = document.createElement("div");
          extra.className = "brh-pass1-extra-filters";
          for (const node of keep) extra.appendChild(node);
          if (barEl) barEl.after(extra);
          else main.prepend(extra);
          const readExtra = () => {
            if (sortSel) fstate.sort = sortSel.value || "original";
            if (daySel) fstate.day = daySel.value || "";
            if (timeInp) fstate.time = timeInp.value || "";
          };
          // Capture phase: fires before p14's own listeners on these
          // controls, and stopPropagation keeps p14 from re-rendering
          // its baked-card state over the full feed.
          extra.addEventListener("change", (e) => {
            e.stopPropagation();
            readExtra();
            fstate.page = 1;
            renderFeed();
          }, true);
          extra.addEventListener("input", (e) => { e.stopPropagation(); }, true);
          readExtra();
        }
        p14.classList.add("brh-pass1-refine-folded");
      }
      if (moreBtn) moreBtn.classList.add("brh-pass1-p14-more-folded");

      renderFeed();

      // Deep link: #r-<id> opens the page of the feed holding that card.
      if (window.location.hash.startsWith("#r-")) {
        const id = window.location.hash.slice(3);
        const idx = folder.filter(matches).findIndex((r) => r.id === id);
        if (idx >= 0) {
          fstate.page = Math.floor(idx / PER_PAGE) + 1;
          renderFeed();
          const el = elById.get(id);
          if (el) {
            el.open = true;
            el.scrollIntoView();
          }
        }
      }

      await renderPin();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init().catch(() => {}));
  } else {
    init().catch(() => {});
  }
})();
