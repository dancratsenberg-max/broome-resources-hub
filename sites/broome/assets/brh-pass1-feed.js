/* Pass 1 Left-Rail Glossary (Graded 20) + Unified Feed & Town Bridge */
(() => {
  const GRADED_GLOSSARY = Object.freeze({
    "code-blue": "Emergency cold-weather shelter rules when freezing temperatures put people at risk tonight.",
    "septic-system": "Underground tank and drain lines that treat household wastewater when there is no city sewer.",
    "household-hazardous-waste": "Cleaners, paints, batteries, and chemicals that cannot go in regular trash or drains.",
    "incontinence": "Trouble holding urine or bowel movements, often needing pads, pull-ups, or extra laundry help.",
    "protective-orders": "Court orders meant to keep a threatening or abusive person away from you.",
    "advocacy": "Someone speaking up or backing you up when you deal with agencies, landlords, or systems.",
    "neurological-conditions": "Health issues affecting the brain, spine, or nerves, like strokes, seizures, or nerve pain.",
    "ostomy": "A surgery opening on the belly where waste leaves the body into a pouch.",
    "naloxone": "Fast-acting nasal spray or shot that reverses an opioid overdose right away.",
    "harm-reduction": "Practical steps and supplies that keep people safer and alive right now without judgment.",
    "respite": "Short-term relief so a family caregiver can rest, run errands, or take a break.",
    "postpartum": "The weeks and months after giving birth while your body and life adjust.",
    "kinship-care": "Relatives or close family friends raising a child when the parents cannot.",
    "guardianship": "A court role giving someone legal authority to care for a child or an adult who cannot decide alone.",
    "noncustodial": "A parent who does not have primary physical custody of their child most nights.",
    "navigator": "A guide who helps you find programs, fill out forms, and untangle paperwork.",
    "vital-records": "Official government certificates for life events like birth, marriage, or death.",
    "credential": "A license, certificate, or proof of skill that helps you get hired or keep working.",
    "palliative-care": "Comfort care focused on easing pain and stress during a serious illness.",
    "therapeutic-recreation": "Guided activities, sports, or hobbies used to support health, mood, and daily skills."
  });

  const slugify = (text = "") =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  function applyLeftRailHelpers(customSlugMap = null) {
    const rail = document.querySelector('aside.brh5-panel.brh5-left[aria-label="Subcategory navigation"]');
    if (!rail) return;

    const aliasMap = customSlugMap && typeof customSlugMap === "object" ? customSlugMap : null;

    rail.querySelectorAll("a, button").forEach((el) => {
      const rawSlug = slugify(el.textContent);
      const key =
        el.dataset.glossaryKey ||
        (aliasMap && (aliasMap[rawSlug] || aliasMap[el.dataset.slug || ""])) ||
        rawSlug;
      const lineText = GRADED_GLOSSARY[key];
      if (!lineText) return;
      const nextEl = el.nextElementSibling;
      if (nextEl && nextEl.classList && nextEl.classList.contains("brh-helper-line")) return;

      const helper = document.createElement("span");
      helper.className = "brh-helper-line";
      helper.textContent = lineText;
      el.insertAdjacentElement("afterend", helper);
    });
  }

  function removeDuplicateMiddleSubcategoryCards() {
    const main = document.querySelector('main#brh64-main.brh5-workspace');
    if (!main) return;

    main
      .querySelectorAll("section.brh5-content div.tiles a.tile.tile-full-art")
      .forEach((card) => {
        const tilesWrap = card.closest("div.tiles");
        card.remove();
        if (tilesWrap && tilesWrap.children.length === 0) {
          tilesWrap.remove();
        }
      });
  }

  function buildFilterAndSliceBar(main, totalInFolder) {
    if (!main || main.querySelector(".brh-slice-bar")) return null;

    const bar = document.createElement("div");
    bar.className = "brh-slice-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Filter and slice listings");

    const kwInput = document.createElement("input");
    kwInput.type = "search";
    kwInput.id = "brh-feed-keyword";
    kwInput.placeholder = "Filter by keyword…";
    kwInput.setAttribute("aria-label", "Filter listings by keyword");

    const townSelect = document.createElement("select");
    townSelect.id = "brh-feed-town";
    townSelect.setAttribute("aria-label", "Filter by town");
    townSelect.innerHTML = `<option value="">All towns</option>`;

    const sliceSelect = document.createElement("select");
    sliceSelect.id = "brh-feed-slice";
    sliceSelect.setAttribute("aria-label", "Slice folder by group");
    sliceSelect.innerHTML = `<option value="">All items in folder (${totalInFolder})</option>`;
    if (totalInFolder < 1000) {
      sliceSelect.hidden = true;
    }

    const attrSlot = document.createElement("div");
    attrSlot.className = "brh-attribute-slot";
    attrSlot.dataset.emptySlot = "true";
    attrSlot.setAttribute("aria-hidden", "true");

    const countBadge = document.createElement("span");
    countBadge.id = "brh-slice-count";
    countBadge.setAttribute("aria-live", "polite");

    bar.append(kwInput, townSelect, sliceSelect, attrSlot, countBadge);
    main.prepend(bar);
    return { kwInput, townSelect, sliceSelect, countBadge };
  }

  function renderCountBadge(badge, shownCount, filteredTotal, folderTotal, labelSuffix = "") {
    if (!badge) return;
    const scope = labelSuffix ? ` in ${labelSuffix}` : "";
    badge.textContent = `Showing ${shownCount} of ${filteredTotal}${scope} — ${folderTotal} total in folder`;
  }

  function readWeatherSelectLabels(weatherSelect) {
    if (!weatherSelect) return [];
    return Array.from(weatherSelect.options).map((opt) => (opt.textContent || "").trim());
  }

  function syncUnifiedTownPicker(onTownChange) {
    const homeSelect = document.getElementById("home-town-select");
    const weatherSelect = document.getElementById("townSel");
    const feedSelect = document.getElementById("brh-feed-town");
    const weatherLabels = readWeatherSelectLabels(weatherSelect);

    let lastEmittedTown = null;
    let isSyncing = false;

    const emitOnce = (townName) => {
      if (townName === lastEmittedTown) return;
      lastEmittedTown = townName;
      if (typeof onTownChange === "function") onTownChange(townName);
    };

    const broadcast = (townValue, sourceEl) => {
      if (isSyncing) return;
      isSyncing = true;
      try {
        const normalized = (townValue || "").trim();
        [homeSelect, feedSelect].forEach((sel) => {
          if (sel && sel !== sourceEl && sel.value !== normalized) {
            sel.value = normalized;
          }
        });

        if (weatherSelect && sourceEl !== weatherSelect && weatherLabels.length > 0) {
          const matchIdx = weatherLabels.findIndex(
            (label) => label.toLowerCase() === normalized.toLowerCase()
          );
          if (matchIdx >= 0) {
            const targetVal = weatherSelect.options[matchIdx].value;
            if (String(weatherSelect.value) !== String(targetVal)) {
              weatherSelect.value = targetVal;
              weatherSelect.dispatchEvent(new Event("change", { bubbles: true }));
            }
          }
        }

        emitOnce(normalized);
      } finally {
        isSyncing = false;
      }
    };

    [homeSelect, feedSelect].forEach((sel) => {
      if (!sel) return;
      sel.addEventListener("change", () => broadcast(sel.value, sel));
    });

    if (weatherSelect) {
      weatherSelect.addEventListener("change", () => {
        const selectedOption = weatherSelect.options[weatherSelect.selectedIndex];
        const townName = selectedOption ? (selectedOption.textContent || "").trim() : "";
        broadcast(townName, weatherSelect);
      });
    }
  }

  window.BRHPass1 = Object.freeze({
    GRADED_GLOSSARY,
    applyLeftRailHelpers,
    removeDuplicateMiddleSubcategoryCards,
    buildFilterAndSliceBar,
    renderCountBadge,
    syncUnifiedTownPicker
  });

  document.addEventListener("DOMContentLoaded", () => {
    applyLeftRailHelpers();
    removeDuplicateMiddleSubcategoryCards();
  });
})();
