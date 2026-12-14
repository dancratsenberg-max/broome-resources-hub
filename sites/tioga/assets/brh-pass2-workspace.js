/* Release 1 Pass 2 (v3) — Frosted Glass Overlays, My List Dashboard, Save-As Backup & 5-Mode Calm Mini-App */
(() => {
  const KEYS = Object.freeze({
    SAVED: "brh_mylist",
    TOMBSTONES: "brh_deleted_ids_v1",
    TASKS: "brh_workspace_tasks_v1",
    CONTACTS: "brh_mylist_custom",
    DOCS: "brh_workspace_docs_v1",
    CALENDAR: "brh_calendar_v1",
    TRIP: "brh_trip_v1"
  });

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // Saved IDs ONLY go through window.BRHMyList
  function getStore() {
    return window.BRHMyList || null;
  }

  function getSavedIdsSafe() {
    const store = getStore();
    if (store && typeof store.getSavedIds === "function") {
      return store.getSavedIds();
    }
    return [];
  }

  function setSavedIdsSafe(ids) {
    const store = getStore();
    if (store && typeof store.setSavedIds === "function") {
      store.setSavedIds(ids);
      return true;
    }
    return false;
  }

  function removeSavedIdSafe(id) {
    const store = getStore();
    if (!store) return;
    if (typeof store.remove === "function") {
      store.remove(id);
    } else if (typeof store.setSavedIds === "function" && typeof store.getSavedIds === "function") {
      const next = store.getSavedIds().filter((item) => String(item) !== String(id));
      store.setSavedIds(next);
    }
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (k === "className") node.className = v;
      else if (k === "textContent") node.textContent = v;
      else if (k === "style") node.setAttribute("style", String(v));
      else if (k.startsWith("data-")) node.setAttribute(k, String(v));
      else if (k === "hidden") node.hidden = Boolean(v);
      else node.setAttribute(k, String(v));
    });
    (Array.isArray(children) ? children : [children]).forEach((child) => {
      if (child === null || child === undefined) return;
      if (typeof child === "string") node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    });
    return node;
  }

  function cleanOverlayTitle(rawLabel) {
    return (
      String(rawLabel || "Tool")
        .replace(/\s*\(\d+\)\s*$/g, "")
        .trim() || "Tool"
    );
  }

  // Stable ID derived from normalized contact name + phone so restore never duplicates legacy entries
  function deriveStableContactId(n, p) {
    const basis = `${String(n || "").trim().toLowerCase()}|${String(p || "").trim()}`;
    let hash = 2166136261;
    for (let i = 0; i < basis.length; i += 1) {
      hash ^= basis.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `c-${(hash >>> 0).toString(36)}`;
  }

  function normalizeContact(entry) {
    const c = entry && typeof entry === "object" ? entry : {};
    const n = String(c.n ?? c.name ?? "").trim();
    const p = String(c.p ?? c.phone ?? "").trim();
    const existingId = c.id !== undefined && c.id !== null ? String(c.id).trim() : "";
    const id = existingId || deriveStableContactId(n, p);
    return { n, p, id };
  }

  function mergeById(existingArr, incomingArr, normalizeItem) {
    const map = new Map();
    (Array.isArray(existingArr) ? existingArr : []).forEach((item, idx) => {
      const norm = normalizeItem
        ? normalizeItem(item, idx)
        : { ...(item || {}), id: String(item?.id ?? `idx-${idx}`) };
      map.set(String(norm.id), norm);
    });
    (Array.isArray(incomingArr) ? incomingArr : []).forEach((item, idx) => {
      const norm = normalizeItem
        ? normalizeItem(item, idx)
        : { ...(item || {}), id: String(item?.id ?? `inc-${idx}`) };
      map.set(String(norm.id), norm);
    });
    return Array.from(map.values());
  }

  // Resolve listing/event IDs once from county listings.json + optional saved events index
  let recordLookupPromise = null;
  function resolveTreePrefix() {
    const path = window.location.pathname || "";
    if (path.includes("/apps/my-list/") || path.includes("/tools/")) {
      return "../../";
    }
    if (path.includes("/cat/") || path.includes("/sub/")) {
      return "../";
    }
    return "";
  }

  function getRecordLookup() {
    if (recordLookupPromise) return recordLookupPromise;
    recordLookupPromise = (async () => {
      const map = new Map();
      const prefix = resolveTreePrefix();

      // County sites are separate domain roots — the path carries no county
      // segment. Each tree contains only its own county's data file, so probe
      // all three in order and use the one that answers. (Desk patch, Dec 4:
      // replaces county-from-path inference, which defaulted to Broome and
      // left Tioga/Jefferson saved rows showing bare IDs.)
      const candidateUrls = [
        `${prefix}data/broome/listings.json`,
        `${prefix}data/tioga/listings.json`,
        `${prefix}data/jefferson/listings.json`,
        `${prefix}data/listings.json`,
        window.BRH_SAVED_EVENTS_URL || ""
      ].filter(Boolean);

      for (const url of candidateUrls) {
        try {
          const resp = await fetch(url, { cache: "no-store" });
          if (!resp.ok) continue;
          const data = await resp.json();
          const items = Array.isArray(data)
            ? data
            : Array.isArray(data?.listings)
            ? data.listings
            : Array.isArray(data?.events)
            ? data.events
            : [];
          items.forEach((rec) => {
            if (!rec || typeof rec !== "object") return;
            const recId = rec.id ?? rec.listingId ?? rec.slug;
            if (recId === undefined || recId === null) return;
            const key = String(recId).trim();
            if (!key) return;
            const label = String(rec.name || rec.title || key).trim();
            const town = String(rec.town || "").trim();
            map.set(key, { id: key, label, town });
          });
        } catch {
          // Keep bare-ID fallback if a lookup source is unavailable
        }
      }
      return map;
    })();
    return recordLookupPromise;
  }

  // ---------------------------------------------------------------------------
  // 1. SAME-PAGE FROSTED GLASS OVERLAY SHELL
  // ---------------------------------------------------------------------------
  let activeOverlayBackdrop = null;
  let lastTriggerEl = null;

  function ensureOverlayShell() {
    if (activeOverlayBackdrop) return activeOverlayBackdrop;
    const backdrop = el("div", {
      className: "brh2-overlay-backdrop",
      id: "brh2-overlay-backdrop",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "brh2-overlay-title",
      hidden: true
    });

    const sheet = el("div", { className: "brh2-overlay-sheet" });
    const header = el("div", { className: "brh2-overlay-header" });
    const title = el("h2", { className: "brh2-overlay-title", id: "brh2-overlay-title", textContent: "Tool" });
    const closeBtn = el("button", {
      type: "button",
      className: "brh2-btn",
      id: "brh2-overlay-close",
      "aria-label": "Close tool overlay",
      textContent: "Close"
    });

    closeBtn.addEventListener("click", closeOverlay);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeOverlay();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeOverlayBackdrop && !activeOverlayBackdrop.hidden) {
        closeOverlay();
      }
    });

    const body = el("div", { id: "brh2-overlay-body" });
    header.append(title, closeBtn);
    sheet.append(header, body);
    backdrop.appendChild(sheet);
    document.body.appendChild(backdrop);
    activeOverlayBackdrop = backdrop;
    return backdrop;
  }

  function openOverlay(titleText, renderFn, triggerEl = null) {
    const backdrop = ensureOverlayShell();
    lastTriggerEl = triggerEl || document.activeElement;
    const titleNode = backdrop.querySelector("#brh2-overlay-title");
    const bodyNode = backdrop.querySelector("#brh2-overlay-body");
    titleNode.textContent = cleanOverlayTitle(titleText);
    bodyNode.replaceChildren();
    if (typeof renderFn === "function") renderFn(bodyNode);
    backdrop.hidden = false;
    const closeBtn = backdrop.querySelector("#brh2-overlay-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeOverlay() {
    if (!activeOverlayBackdrop) return;
    activeOverlayBackdrop.hidden = true;
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  }

  // ---------------------------------------------------------------------------
  // 2. 5-MODE CALM MINI-APP (Focus Timer, Breath/Audio, Daily Goals, DBT, CBT)
  // ---------------------------------------------------------------------------
  const CALM_MODES = Object.freeze([
    { id: "focus", label: "Focus Timer" },
    { id: "breath", label: "Guided Breath & Audio" },
    { id: "goals", label: "Daily Small Steps" },
    { id: "dbt", label: "DBT 5-4-3-2-1 Grounding" },
    { id: "cbt", label: "CBT Thought Check" }
  ]);

  function renderCalmMiniApp(container, initialMode = "focus") {
    const wrap = el("div", { className: "brh2-surface" });
    const controls = el("div", { className: "brh2-calm-controls" });
    const modeLabel = el("label", { for: "brh2-calm-mode", textContent: "Choose tool:" });
    const modeSelect = el("select", { id: "brh2-calm-mode", className: "brh2-select" });
    CALM_MODES.forEach((m) => {
      const opt = el("option", { value: m.id, textContent: m.label });
      if (m.id === initialMode) opt.selected = true;
      modeSelect.appendChild(opt);
    });

    const stage = el("div", { id: "brh2-calm-stage" });
    let activeInterval = null;
    let activeTimeout = null;
    const clearTimers = () => {
      if (activeInterval) {
        clearInterval(activeInterval);
        activeInterval = null;
      }
      if (activeTimeout) {
        clearTimeout(activeTimeout);
        activeTimeout = null;
      }
    };

    function renderMode(modeId) {
      clearTimers();
      stage.replaceChildren();

      if (modeId === "focus") {
        let secondsLeft = 15 * 60;
        const display = el("p", {
          style: "font-size:1.75rem;font-weight:700;margin:0.5rem 0;",
          textContent: "15:00"
        });
        const updateClock = () => {
          const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
          const secs = String(secondsLeft % 60).padStart(2, "0");
          display.textContent = `${mins}:${secs}`;
        };
        const presetRow = el("div", { className: "brh2-calm-controls" });
        [5, 15, 25].forEach((m) => {
          const b = el("button", { type: "button", className: "brh2-btn", textContent: `${m} min` });
          b.addEventListener("click", () => {
            clearTimers();
            secondsLeft = m * 60;
            updateClock();
          });
          presetRow.appendChild(b);
        });
        const startBtn = el("button", { type: "button", className: "brh2-btn brh2-btn-primary", textContent: "Start" });
        const pauseBtn = el("button", { type: "button", className: "brh2-btn", textContent: "Pause" });
        startBtn.addEventListener("click", () => {
          if (activeInterval) return;
          activeInterval = setInterval(() => {
            if (secondsLeft > 0) {
              secondsLeft -= 1;
              updateClock();
            } else {
              clearTimers();
              display.textContent = "Done — take a breath.";
            }
          }, 1000);
        });
        pauseBtn.addEventListener("click", clearTimers);
        stage.append(
          el("p", { textContent: "Pick a short block for one task—making a call, filling out a form, or resting." }),
          presetRow,
          display,
          el("div", { className: "brh2-calm-controls" }, [startBtn, pauseBtn])
        );
      } else if (modeId === "breath") {
        const ring = el("div", {
          className: "brh2-breath-ring",
          style: "transform:scale(1);transition-duration:4000ms;",
          textContent: "Ready"
        });
        const toggleBtn = el("button", {
          type: "button",
          className: "brh2-btn brh2-btn-primary",
          textContent: "Start 4-4-6 Breathing"
        });

        // Per-phase timeouts: 4000ms inhale, 4000ms hold, 6000ms exhale
        const phases = [
          { label: "Breathe In (4s)", durationMs: 4000, scale: 1.18 },
          { label: "Hold Gently (4s)", durationMs: 4000, scale: 1.18 },
          { label: "Breathe Out (6s)", durationMs: 6000, scale: 0.92 }
        ];
        let running = false;

        const schedulePhase = (idx) => {
          if (!running) return;
          const p = phases[idx % phases.length];
          ring.style.transitionDuration = `${p.durationMs}ms`;
          ring.style.transform = `scale(${p.scale})`;
          ring.textContent = p.label;
          activeTimeout = setTimeout(() => {
            schedulePhase(idx + 1);
          }, p.durationMs);
        };

        toggleBtn.addEventListener("click", () => {
          if (running) {
            running = false;
            clearTimers();
            ring.style.transitionDuration = "300ms";
            ring.style.transform = "scale(1)";
            ring.textContent = "Paused";
            toggleBtn.textContent = "Resume Breathing";
            return;
          }
          running = true;
          toggleBtn.textContent = "Pause Breathing";
          schedulePhase(0);
        });

        const audioBox = el("div", { style: "margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid #cbd5e1;" });
        const tracks = Array.isArray(window.BRH_MEDITATION_TRACKS)
          ? window.BRH_MEDITATION_TRACKS.filter((t) => t && t.url)
          : [];

        if (tracks.length === 0) {
          audioBox.append(
            el("strong", { textContent: "Guided Voice Meditation" }),
            el("p", {
              className: "brh2-status-pill",
              style: "display:block;margin-top:0.35rem;",
              textContent: "Audio track coming soon — use the paced breathing guide above anytime."
            })
          );
        } else {
          const trackSelect = el("select", { className: "brh2-select", "aria-label": "Choose meditation track" });
          tracks.forEach((t, idx) => {
            trackSelect.appendChild(el("option", { value: String(idx), textContent: t.title || `Track ${idx + 1}` }));
          });
          const audioEl = el("audio", { controls: true, preload: "none", style: "width:100%;margin-top:0.5rem;" });
          audioEl.src = tracks[0].url;
          trackSelect.addEventListener("change", () => {
            const chosen = tracks[Number(trackSelect.value)];
            if (chosen) {
              audioEl.src = chosen.url;
              audioEl.load();
            }
          });
          audioBox.append(el("strong", { textContent: "Guided Voice Meditation" }), trackSelect, audioEl);
        }

        stage.append(ring, toggleBtn, audioBox);
      } else if (modeId === "goals") {
        const list = el("div");
        const input = el("input", {
          type: "text",
          className: "brh2-input",
          "aria-label": "New daily step",
          placeholder: "One small step today (e.g., drink water, call clinic)…"
        });
        const addBtn = el("button", { type: "button", className: "brh2-btn brh2-btn-primary", textContent: "Add Step" });

        const renderSteps = () => {
          list.replaceChildren();
          const tasks = readJSON(KEYS.TASKS, []);
          if (tasks.length === 0) {
            list.appendChild(el("p", { textContent: "No steps added yet. Keep it small and doable." }));
            return;
          }
          tasks.forEach((task) => {
            const row = el("div", {
              style: "display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.4rem 0;border-bottom:1px solid #cbd5e1;"
            });
            const label = el("label", { style: "display:flex;align-items:center;gap:0.5rem;cursor:pointer;" });
            const cb = el("input", { type: "checkbox" });
            cb.checked = Boolean(task.done);
            cb.addEventListener("change", () => {
              const all = readJSON(KEYS.TASKS, []).map((t) =>
                t.id === task.id ? { ...t, done: cb.checked } : t
              );
              writeJSON(KEYS.TASKS, all);
              renderSteps();
            });
            const span = el("span", {
              textContent: task.text || "",
              style: task.done ? "text-decoration:line-through;opacity:0.7;" : ""
            });
            label.append(cb, span);
            const del = el("button", { type: "button", className: "brh2-btn brh2-btn-danger", textContent: "Remove" });
            del.addEventListener("click", () => {
              const all = readJSON(KEYS.TASKS, []).filter((t) => t.id !== task.id);
              writeJSON(KEYS.TASKS, all);
              renderSteps();
            });
            row.append(label, del);
            list.appendChild(row);
          });
        };

        addBtn.addEventListener("click", () => {
          const text = input.value.trim();
          if (!text) return;
          const all = readJSON(KEYS.TASKS, []);
          all.push({ id: `step-${Date.now()}`, text, done: false, due: "", priority: "normal" });
          writeJSON(KEYS.TASKS, all);
          input.value = "";
          renderSteps();
        });

        renderSteps();
        stage.append(el("div", { className: "brh2-calm-controls" }, [input, addBtn]), list);
      } else if (modeId === "dbt") {
        const prompts = [
          "5 things you can see right around you",
          "4 things you can physically feel (chair, feet on floor, sleeves)",
          "3 sounds you can hear right now",
          "2 things you can smell",
          "1 slow breath or steady fact about where you are"
        ];
        prompts.forEach((p, idx) => {
          const row = el("div", { style: "margin-bottom:0.6rem;" });
          row.append(
            el("label", { style: "display:block;font-weight:600;margin-bottom:0.2rem;", textContent: p }),
            el("input", {
              type: "text",
              className: "brh2-input",
              "aria-label": `DBT prompt ${idx + 1}: ${p}`,
              placeholder: "Optional note (stays on this device)…"
            })
          );
          stage.appendChild(row);
        });
      } else if (modeId === "cbt") {
        const f1 = el("textarea", {
          className: "brh2-textarea",
          "aria-label": "What is the stressful thought right now?",
          placeholder: "What is the stressful thought right now?"
        });
        const f2 = el("textarea", {
          className: "brh2-textarea",
          "aria-label": "What are the concrete facts for and against it?",
          placeholder: "What are the concrete facts for and against it?"
        });
        const f3 = el("textarea", {
          className: "brh2-textarea",
          "aria-label": "What is one balanced, fair next step?",
          placeholder: "What is one balanced, fair next step?"
        });
        const clearBtn = el("button", { type: "button", className: "brh2-btn", textContent: "Clear Scratchpad" });
        clearBtn.addEventListener("click", () => {
          f1.value = "";
          f2.value = "";
          f3.value = "";
        });
        stage.append(
          el("p", { textContent: "Private scratchpad — nothing is sent anywhere." }),
          el("label", { textContent: "1. The thought" }), f1,
          el("label", { textContent: "2. Just the facts" }), f2,
          el("label", { textContent: "3. Balanced next step" }), f3,
          el("div", { style: "margin-top:0.6rem;" }, [clearBtn])
        );
      }
    }

    modeSelect.addEventListener("change", () => renderMode(modeSelect.value));
    controls.append(modeLabel, modeSelect);
    wrap.append(controls, stage);
    container.appendChild(wrap);
    renderMode(initialMode);
  }

  // ---------------------------------------------------------------------------
  // 3. TAP-A-DAY CALENDAR WITH FLOATING DAY CARD (brh_calendar_v1)
  // ---------------------------------------------------------------------------
  function renderCalendarModule(container) {
    const today = new Date();
    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let selectedDateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    const nav = el("div", { className: "brh2-cal-nav" });
    const prevBtn = el("button", { type: "button", className: "brh2-btn", textContent: "Prev" });
    const monthTitle = el("strong", { style: "font-size:1rem;" });
    const nextBtn = el("button", { type: "button", className: "brh2-btn", textContent: "Next" });
    nav.append(prevBtn, monthTitle, nextBtn);

    const grid = el("div", { className: "brh2-cal-board" });
    const popover = el("div", { className: "brh2-day-popover", "aria-live": "polite" });

    function drawCalendar() {
      grid.replaceChildren();
      const calData = readJSON(KEYS.CALENDAR, {});
      const firstOfMonth = new Date(viewYear, viewMonth, 1);
      const monthName = firstOfMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      monthTitle.textContent = monthName;

      const dowRow = el("div", { className: "brh2-cal-dow-row" });
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((dow) => {
        dowRow.appendChild(el("div", { className: "brh2-cal-dow", textContent: dow }));
      });
      grid.appendChild(dowRow);

      const startPad = firstOfMonth.getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const cells = [];

      for (let i = 0; i < startPad; i += 1) {
        cells.push(el("div", { "aria-hidden": "true" }));
      }

      for (let day = 1; day <= daysInMonth; day += 1) {
        const key = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const hasNote = Boolean(calData[key] && String(calData[key]).trim());
        const children = [el("span", { textContent: String(day) })];
        if (hasNote) {
          children.push(el("span", { className: "brh2-cal-day-badge", textContent: "Note" }));
        }
        const btn = el(
          "button",
          {
            type: "button",
            className: "brh2-cal-day",
            "data-selected": key === selectedDateKey,
            "aria-label": `${day} ${monthName}${hasNote ? ", saved note" : ""}`
          },
          children
        );
        btn.addEventListener("click", () => {
          selectedDateKey = key;
          drawCalendar();
        });
        cells.push(btn);
      }

      while (cells.length % 7 !== 0) {
        cells.push(el("div", { "aria-hidden": "true" }));
      }

      for (let i = 0; i < cells.length; i += 7) {
        grid.appendChild(el("div", { className: "brh2-cal-week" }, cells.slice(i, i + 7)));
      }

      drawDayCard(calData);
    }

    function drawDayCard(calData) {
      popover.replaceChildren();
      const currentNote = calData[selectedDateKey] || "";
      const head = el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;" }, [
        el("strong", { textContent: `Day Note — ${selectedDateKey}` }),
        el("span", { className: "brh2-status-pill", textContent: "Saved locally" })
      ]);
      const textarea = el("textarea", {
        className: "brh2-textarea",
        "aria-label": `Note for ${selectedDateKey}`,
        placeholder: "Appointments, rides, pantry hours, reminders for this day…"
      });
      textarea.value = currentNote;
      const saveBtn = el("button", { type: "button", className: "brh2-btn brh2-btn-primary", textContent: "Save Day Note" });
      const clearBtn = el("button", { type: "button", className: "brh2-btn", textContent: "Clear Day" });

      saveBtn.addEventListener("click", () => {
        const next = readJSON(KEYS.CALENDAR, {});
        const val = textarea.value.trim();
        if (val) next[selectedDateKey] = val;
        else delete next[selectedDateKey];
        writeJSON(KEYS.CALENDAR, next);
        drawCalendar();
      });

      clearBtn.addEventListener("click", () => {
        const next = readJSON(KEYS.CALENDAR, {});
        delete next[selectedDateKey];
        writeJSON(KEYS.CALENDAR, next);
        drawCalendar();
      });

      popover.append(head, textarea, el("div", { className: "brh2-calm-controls", style: "margin-top:0.5rem;" }, [saveBtn, clearBtn]));
    }

    prevBtn.addEventListener("click", () => {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      drawCalendar();
    });

    nextBtn.addEventListener("click", () => {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      drawCalendar();
    });

    container.append(nav, grid, popover);
    drawCalendar();
  }

  // ---------------------------------------------------------------------------
  // 4. BACKUP & RESTORE (Reads both calendar & calendarNotes; merges by id; tombstone-safe)
  // ---------------------------------------------------------------------------
  function buildBackupPayload() {
    const cal = readJSON(KEYS.CALENDAR, {});
    return {
      schema: "brh-mylist-backup-v3",
      exportedAt: new Date().toISOString(),
      savedIds: getSavedIdsSafe(),
      tasks: readJSON(KEYS.TASKS, []),
      contacts: readJSON(KEYS.CONTACTS, []).map(normalizeContact),
      notes: readJSON(KEYS.DOCS, []),
      calendar: cal,
      calendarNotes: cal,
      trip: readJSON(KEYS.TRIP, null)
    };
  }

  async function saveCopyOfMyList(statusEl) {
    const payload = buildBackupPayload();
    const jsonText = JSON.stringify(payload, null, 2);
    const filename = `broome-resource-hub-my-list-${new Date().toISOString().slice(0, 10)}.json`;

    if (typeof window.showSaveFilePicker === "function") {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [
            {
              description: "JSON Backup File",
              accept: { "application/json": [".json"] }
            }
          ]
        });
        const writable = await handle.createWritable();
        await writable.write(jsonText);
        await writable.close();
        if (statusEl) statusEl.textContent = "Saved a copy to your chosen folder.";
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          if (statusEl) statusEl.textContent = "Save canceled.";
          return;
        }
      }
    }

    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    if (statusEl) statusEl.textContent = "Downloaded a copy of your list.";
  }

  function restoreFromBackupFile(file, statusEl, onRestored) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        const incomingIds = Array.isArray(parsed.savedIds)
          ? parsed.savedIds
          : Array.isArray(parsed)
          ? parsed
          : [];

        const tombstoned = new Set(readJSON(KEYS.TOMBSTONES, []).map(String));
        const currentIds = getSavedIdsSafe().map(String);
        const mergedIds = Array.from(
          new Set([
            ...currentIds,
            ...incomingIds.map(String).filter((id) => id && !tombstoned.has(id))
          ])
        );
        setSavedIdsSafe(mergedIds);

        if (Array.isArray(parsed.tasks)) {
          writeJSON(KEYS.TASKS, mergeById(readJSON(KEYS.TASKS, []), parsed.tasks));
        }
        if (Array.isArray(parsed.contacts)) {
          writeJSON(
            KEYS.CONTACTS,
            mergeById(readJSON(KEYS.CONTACTS, []), parsed.contacts, normalizeContact)
          );
        }
        if (Array.isArray(parsed.notes)) {
          writeJSON(KEYS.DOCS, mergeById(readJSON(KEYS.DOCS, []), parsed.notes));
        }

        const existingCal = readJSON(KEYS.CALENDAR, {});
        const v1Cal =
          parsed.calendar && typeof parsed.calendar === "object" && !Array.isArray(parsed.calendar)
            ? parsed.calendar
            : {};
        const v2Cal =
          parsed.calendarNotes && typeof parsed.calendarNotes === "object" && !Array.isArray(parsed.calendarNotes)
            ? parsed.calendarNotes
            : {};
        if (Object.keys(v1Cal).length > 0 || Object.keys(v2Cal).length > 0) {
          writeJSON(KEYS.CALENDAR, { ...existingCal, ...v1Cal, ...v2Cal });
        }

        if (statusEl) statusEl.textContent = `Restored ${mergedIds.length} saved item(s) safely.`;
        if (typeof onRestored === "function") onRestored();
      } catch {
        if (statusEl) statusEl.textContent = "Could not read that backup file — make sure it is a valid JSON backup.";
      }
    };
    reader.readAsText(file);
  }

  // ---------------------------------------------------------------------------
  // 5. MY LIST DASHBOARD RENDERER (Resolves once; re-renders only on actual change)
  // ---------------------------------------------------------------------------
  function renderMyListDashboard(rootEl) {
    if (!rootEl) return;
    rootEl.replaceChildren();

    const dash = el("div", { className: "brh2-dashboard" });

    // Card A: Saved Resources
    const savedCard = el("section", { className: "brh2-card", "aria-label": "Saved resources" });
    const savedCountPill = el("span", { className: "brh2-status-pill" });
    const savedList = el("div", { className: "brh2-surface" });

    let lastRenderedSignature = "";

    const renderSavedRows = (ids, lookupMap) => {
      const sig = ids
        .map((rawId) => {
          const idStr = String(rawId);
          const rec = lookupMap ? lookupMap.get(idStr) : null;
          return rec ? `${idStr}|${rec.label}|${rec.town}` : `${idStr}||`;
        })
        .join("||");

      if (sig === lastRenderedSignature && savedCountPill.textContent === `${ids.length} saved`) {
        return;
      }
      lastRenderedSignature = sig;

      savedCountPill.textContent = `${ids.length} saved`;
      savedList.replaceChildren();

      if (ids.length === 0) {
        savedList.appendChild(
          el("p", { textContent: "No saved listings yet. Tap 'Add to My List' on any resource card to keep it here." })
        );
        return;
      }

      ids.forEach((rawId) => {
        const idStr = String(rawId);
        const rec = lookupMap ? lookupMap.get(idStr) : null;
        const row = el("div", {
          style: "display:flex;align-items:center;justify-content:space-between;gap:0.65rem;padding:0.45rem 0;border-bottom:1px solid #cbd5e1;"
        });

        const textWrap = el("div");
        textWrap.appendChild(el("strong", { textContent: rec ? rec.label : idStr }));
        const metaParts = [];
        if (rec && rec.town) metaParts.push(rec.town);
        if (rec && rec.label !== idStr) metaParts.push(idStr);
        if (metaParts.length > 0) {
          textWrap.appendChild(
            el("div", { style: "font-size:0.85rem;color:#334155;", textContent: metaParts.join(" · ") })
          );
        }

        const rm = el("button", { type: "button", className: "brh2-btn brh2-btn-danger", textContent: "Remove" });
        rm.addEventListener("click", () => {
          removeSavedIdSafe(rawId);
          updateSavedView(false);
        });

        row.append(textWrap, rm);
        savedList.appendChild(row);
      });
    };

    let cachedLookup = null;
    let isResolving = false;

    const updateSavedView = (shouldFetchLookup = true) => {
      const ids = getSavedIdsSafe();
      renderSavedRows(ids, cachedLookup);

      if (!shouldFetchLookup || cachedLookup || isResolving) return;
      isResolving = true;
      getRecordLookup()
        .then((map) => {
          cachedLookup = map;
          renderSavedRows(getSavedIdsSafe(), cachedLookup);
        })
        .finally(() => {
          isResolving = false;
        });
    };

    savedCard.append(
      el("div", { className: "brh2-card-head" }, [el("h2", { textContent: "My Saved Resources" }), savedCountPill]),
      savedList
    );

    // Card B: Personal Phonebook ({n, p} + deterministic IDs)
    const contactsCard = el("section", { className: "brh2-card", "aria-label": "My saved contacts" });
    const contactBody = el("div", { className: "brh2-surface" });
    const nameIn = el("input", {
      type: "text",
      className: "brh2-input",
      "aria-label": "Contact name or agency",
      placeholder: "Name or agency…"
    });
    const phoneIn = el("input", {
      type: "tel",
      className: "brh2-input",
      "aria-label": "Contact phone number",
      placeholder: "Phone number…"
    });
    const addContactBtn = el("button", { type: "button", className: "brh2-btn brh2-btn-primary", textContent: "Save Number" });
    const contactList = el("div", { style: "margin-top:0.65rem;" });

    const refreshContacts = () => {
      contactList.replaceChildren();
      const rawContacts = readJSON(KEYS.CONTACTS, []);
      if (!Array.isArray(rawContacts) || rawContacts.length === 0) {
        contactList.appendChild(el("p", { textContent: "No personal phone numbers saved yet." }));
        return;
      }
      rawContacts.forEach((raw, idx) => {
        const c = normalizeContact(raw);
        const row = el("div", {
          style: "display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.4rem 0;border-bottom:1px solid #cbd5e1;"
        });
        const labelText = [c.n, c.p].filter(Boolean).join(" — ") || "Saved contact";
        row.append(
          el("span", { textContent: labelText }),
          (() => {
            const del = el("button", { type: "button", className: "brh2-btn brh2-btn-danger", textContent: "Remove" });
            del.addEventListener("click", () => {
              const next = readJSON(KEYS.CONTACTS, []).filter((_, i) => i !== idx);
              writeJSON(KEYS.CONTACTS, next);
              refreshContacts();
            });
            return del;
          })()
        );
        contactList.appendChild(row);
      });
    };

    addContactBtn.addEventListener("click", () => {
      const n = nameIn.value.trim();
      const p = phoneIn.value.trim();
      if (!n && !p) return;
      const next = readJSON(KEYS.CONTACTS, []);
      next.push({ id: deriveStableContactId(n, p), n, p });
      writeJSON(KEYS.CONTACTS, next);
      nameIn.value = "";
      phoneIn.value = "";
      refreshContacts();
    });

    contactBody.append(
      el("div", { style: "display:grid;gap:0.45rem;" }, [nameIn, phoneIn, addContactBtn]),
      contactList
    );
    contactsCard.append(el("div", { className: "brh2-card-head" }, [el("h2", { textContent: "My Phonebook" })]), contactBody);

    // Card C: Tap-a-Day Calendar (brh_calendar_v1)
    const calCard = el("section", { className: "brh2-card brh2-card-wide", "aria-label": "My calendar" });
    const calMount = el("div");
    renderCalendarModule(calMount);
    calCard.append(el("div", { className: "brh2-card-head" }, [el("h2", { textContent: "My Calendar & Day Notes" })]), calMount);

    // Card D: 5-Mode Calm & Planning Mini-App
    const calmCard = el("section", { className: "brh2-card brh2-card-wide", "aria-label": "Calm and daily steps tools" });
    const calmMount = el("div");
    renderCalmMiniApp(calmMount, "focus");
    calmCard.append(el("div", { className: "brh2-card-head" }, [el("h2", { textContent: "Calm & Daily Steps Mini-App" })]), calmMount);

    // Card E: Save a Copy of My List & Restore
    const backupCard = el("section", { className: "brh2-card brh2-card-wide", "aria-label": "Save a copy or restore my list" });
    const backupBody = el("div", { className: "brh2-surface" });
    const backupStatus = el("p", {
      className: "brh2-status-pill",
      textContent: "Everything stays on your device unless you save a copy."
    });
    const saveCopyBtn = el("button", {
      type: "button",
      className: "brh2-btn brh2-btn-primary",
      textContent: "Save a copy of my list"
    });
    saveCopyBtn.addEventListener("click", () => saveCopyOfMyList(backupStatus));

    const restoreInput = el("input", {
      type: "file",
      className: "brh2-file-input",
      accept: "application/json,.json",
      "aria-label": "Bring my list back"
    });
    restoreInput.addEventListener("change", () => {
      const file = restoreInput.files && restoreInput.files[0];
      restoreFromBackupFile(file, backupStatus, () => {
        updateSavedView(true);
        refreshContacts();
      });
    });

    backupBody.append(
      el("p", {
        textContent:
          "Save a copy to your chosen folder on desktop, or download directly on mobile. Restoring merges items safely and respects anything you removed."
      }),
      el("div", { className: "brh2-calm-controls" }, [saveCopyBtn, restoreInput]),
      backupStatus
    );
    backupCard.append(el("div", { className: "brh2-card-head" }, [el("h2", { textContent: "Save a Copy of My List" })]), backupBody);

    dash.append(savedCard, contactsCard, calCard, calmCard, backupCard);
    rootEl.appendChild(dash);

    updateSavedView(true);
    refreshContacts();

    window.addEventListener("brh-mylist-updated", () => updateSavedView(true));
    window.addEventListener("storage", (e) => {
      if (e.key === KEYS.SAVED || e.key === KEYS.TOMBSTONES) updateSavedView(true);
      if (e.key === KEYS.CONTACTS) refreshContacts();
    });
  }

  // ---------------------------------------------------------------------------
  // 6. RIGHT-RAIL SCOPED OVERLAY INTERCEPTOR (Strictly inside aside.brh5-right)
  // ---------------------------------------------------------------------------
  function bindRightRailOverlays() {
    const rightRail = document.querySelector('aside.brh5-panel.brh5-right[aria-label="Helpful tools"]');
    if (!rightRail) return;

    rightRail.querySelectorAll("a[href]").forEach((link) => {
      const href = (link.getAttribute("href") || "").toLowerCase();
      const isMyList = href.includes("tools/my-list");
      const isOverlayTool =
        isMyList ||
        href.includes("/apps/tools/") ||
        href.includes("my-list#shelf54") ||
        href.includes("personal-calendar");

      if (!isOverlayTool) return;

      link.addEventListener(
        "click",
        (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          if (isMyList && typeof e.stopImmediatePropagation === "function") {
            e.stopImmediatePropagation();
          }

          const label = cleanOverlayTitle(link.textContent || "Tool");
          if (href.includes("personal-calendar")) {
            openOverlay(label, (body) => {
              const card = el("div", { className: "brh2-surface" });
              renderCalendarModule(card);
              body.appendChild(card);
            }, link);
          } else if (href.includes("shelf54")) {
            openOverlay(label, (body) => renderCalmMiniApp(body, "goals"), link);
          } else if (isMyList) {
            openOverlay(label, (body) => renderMyListDashboard(body), link);
          } else {
            openOverlay(label, (body) => {
              const frameWrap = el("div", { className: "brh2-surface" });
              const iframe = el("iframe", {
                src: link.getAttribute("href"),
                title: label,
                style: "width:100%;min-height:62vh;border:0;border-radius:0.5rem;background:#ffffff;"
              });
              frameWrap.appendChild(iframe);
              body.appendChild(frameWrap);
            }, link);
          }
        },
        true
      );
    });
  }

  window.BRHPass2 = Object.freeze({
    openOverlay,
    closeOverlay,
    renderCalmMiniApp,
    renderCalendarModule,
    renderMyListDashboard,
    saveCopyOfMyList,
    restoreFromBackupFile,
    bindRightRailOverlays
  });

  document.addEventListener("DOMContentLoaded", () => {
    bindRightRailOverlays();
    const workspaceMount = document.getElementById("brh2-mylist-root");
    if (workspaceMount) {
      renderMyListDashboard(workspaceMount);
    }
  });
})();
