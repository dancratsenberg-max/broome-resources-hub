# Return: site-data checks (Vinny, Dec 9, 2026) — READY FOR REVIEW
Branch `claude/2026-12-09-site-data-checks` (stacked on `claude/2026-12-08-checker-three-faults`). Draft PR. Nothing deployed, no listing, id or source link touched, no dependencies added.

## 1. What changed
- tools/shelf_count_diff.mjs (+test): diffs a category's ids in a bundle against the desk's shelving record.
- tools/patch_vocab_check.mjs (+test): 17 checks of Patch v1.1 against the patched library files.
- tools/misspell_pass.mjs (+test, fixture): misspelling variants run through the live matcher lifted verbatim from phase20-search.js.
- tools/tools_registry.mjs, tools/tools_index_page.mjs (+test): 42-tool registry and an unpublished Tools index draft.
- tools/card_match.mjs (+test, fixture): read-only check of Otis's 41 cards.
- docs/OWNERS-MANUAL-TECHNICAL.md, docs/CARD-FORMAT.md. `.gitignore` now ignores /out/.

## 2. What I tested
- `node --test`: 304 tests, 303 pass, 0 fail, 1 skipped (pre-existing, not mine).
- Patch v1.1: 17/17 pass on Runt's filed files (84 tags = 23 + 61; 49 shelves = 30 + 19; 66 probes = 24 + 42). The MISSED BITS line "never confirmed applied" is stale.
- Misspellings: live search recovers 57.0% of one-slip typos. Causes of failures: 140 words under 5 letters, 98 typo'd filler words, 21 other. Proposed rule recovers 82.3%. A plain 4-letter fuzzy rule is rejected: 9 of 39 four-letter words have 3+ look-alikes. 12 crisis-phrase variants held for the desk (separate file).
- Tools registry: 42 tools (11 Broome-only, 31 on every county). 37 of 42 are in the new build's tools drawer; missing: Hub Apps & Tools, Help Right Now, My List Workspace, Community Calendar, Pick Your Situation.
- Cards: 41 parsed. 31 cards use only shelf names found in the build, 39 use only known tools, 10 carry a GAP? flag (Otis says "about 12"), 6 look like repeats of existing situations (e.g. G1 vs S2194, E4 vs S1667 at 1.00).

## 3. What failed / could not run
- Food Assistance 434 vs 424 diff: NOT RUN. Needs the desk's shelving record. My build has 286 food items, not comparable.
- Card-to-listing match: NOT RUN. The build carries no listings (only two category files).
- Count mismatches to name: the audit says Tioga/Jefferson carry 33 tools; Broome 42 minus 11 Broome-only = 31, plus Share the Hub = 32. One tool unaccounted for. No "1,600" mini-app figure exists in the build or the Drive tool files.
- Lost-parts page counts disagree across docs: 70, 71, 76.
- One of my tests failed on first run (wrong expectation); fixed and re-run, 0 fail.

## 4. What's left
- Desk: shelving record; live-page id source for 424; Release 1 Calm files; Ray's counter file; Tool 04 folder check; which translator is live; slang list; ruling on the 6 repeat cards and the 5 tools missing from the drawer.
- Held, not touched: volunteer page, section 2 pieces.
- Open questions go in docs/QUESTIONS.md as one batch (not yet added).
