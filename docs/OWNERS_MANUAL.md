# Owner's manual, technical half: how the Hub is built and kept safe

v2, Vinny, Dec 9, 2026 (v1 filed earlier Dec 9; superseded by this file). Draft for the desk. Facts are lifted from the Dec 6-8 build docs (`README.md`, `docs/DEPLOY-PLAN.md`, `docs/LOST-PARTS.md`, `docs/SECURITY.md`, `CHECK-REPORT.md`), `docs/MERGE_RUNBOOK.md` and the Dec 9 Master Catalog. Where they disagree it says so. The visitor-facing library guide is a separate piece.
v2 changes: section 4 now uses the one-command `tools/predeploy_check.mjs`; new section 9 (watcher) and section 10 (what each tool proves and does not prove).

## 1. What is live, and what sits where
- **Public sites:** broome., tioga. and jefferson.resourcehubs.org. The `pages.dev` projects stay underneath and are meant to redirect once `CANONICAL_HOST` is set. Hosting is Cloudflare Pages; the desk deploys (county sites only via `deploy_county.py`).
- **The build tree:** `site/` = finished pages (what ships); `functions/` = Pages Functions (`api/ask.js`, the translate function if v6.2 is seated, `_middleware.js`); `build/` = how it is made; `docs/`; `flyers/`; `build/private/` = canary ledger, never copied into `site/`.
- **Listings are not in the build.** The new tree reads listings live from the county site. Masters stay desk-side (one authoritative copy); this repo holds fixtures and a manifest only.
- **This repo** (`broome-resources-hub`, private): `pipeline/` = Node pipeline, `tools/` = pre-deploy and read-only checks, `tests/` = `node:test` only, `docs/` = rulings and registers, `watcher/` = Python site watcher (not edited by Vinny). The live site source is NOT in this repo yet (Catalog F-10).

## 2. The protected set (never change; the checks guard it)
1. Every listing ID is permanent. No renumbering, no reuse.
2. Pipeline output never writes the `id` or `website`/source field of a master row.
3. **Quick Exit** and the **crisis numbers 988 / 911 / 741741** live in the homepage crisis block only. Open Q-1/Q-2: the Dec 6 bundle carries them in more files, so the checks protect by pattern across the whole tree. (Dan, Dec 9: no 911 panel in Ask; the 988 panel stays.)
4. **My List** (`brh_mylist`) is written only through `window.BRHMyList`. Allowed writers are fixed in `tests/fixtures/bundle_protected_baseline.json`; a new writer fails the check.

## 3. The do-not-overwrite list
The new build is **overlaid** on the live county tree. It is never a clean swap.
- **Root scripts stay byte-identical to live:** `/mylist-store.js`, `/urgent66.js`, `/page-translate.js`, everything under `/vendor/tesseract/`. If a build carries its own copy, the live copy wins.
- **`index.html`:** insertions go before the LAST `</body>` only. Merged file = live head + insertion + live tail.
- **Sign-in, search (`/phase20-search.js`) and My List restore** are working live pieces. Do not replace them with a rebuild.
- **`sw.js`:** rename the cache at each flip so phones drop old pages. `predeploy_check` fails a build whose files differ from live but whose cache name did not change.
- **Translator:** today `/page-translate.js` + the `#bh-lang` select. Repair 03 v6.2 is the filed candidate; seating it conflicts with the byte-identical rule, so it needs a desk ruling (replace or sit beside) first.

## 4. Before a deploy (desk, in this order)
1. Assemble the merged tree in staging per section 3.
2. **Run the one pre-deploy check:** `node tools/predeploy_check.mjs <merged-tree> --county broome --live <live-tree>` (Tioga/Jefferson: `--county tioga|jefferson`; a brand-new build: add `--new-build`). Read-only. Exit 0 = PASS, 1 = FAIL, 2 = bad arguments.
   - It runs the desk's feature signatures and the `--live` overlay rules, then tree integrity: file caps (20,000 files, 25 MiB each), every `.json` parses, every `.js` compiles (never executed), every script/stylesheet a page loads exists in build + live, links and images resolve (WARN), `_routes.json` shape, `sw.js` cache bumped.
   - **No `--live` means it is NOT a pre-deploy check.** It says so in its last line. Root-script references are only a WARN without `--live` because an overlay build does not ship them. Treat any such run as a build lint, never a pass.
3. Run `build/tools/check_site.py` (lost-parts check) and read `docs/LOST-PARTS.md` against the build.
4. Run this repo's tests: `node --test` (Dec 9 tip: 315 tests, 314 pass, 1 skipped for lack of `BRH_MASTERS_DIR`; with that directory set the skipped one runs the manifest/preflight check).
5. Deploy only through the desk's county deploy script, to a **preview branch first**, click through on real data, then promote on Dan's go. No manual upload, no partial deploy, no deploy on a FAIL. Zero production pushes without Dan's sign-off.

## 5. After a deploy (what says a rebuild dropped something)
On the live address, in a clean browser:
- the new address loads and the pages.dev address redirects;
- Quick Exit works; the crisis block is on the homepage;
- a crisis word typed in search routes to the crisis block (`urgent66.js`);
- My List keeps a saved place across a reload; Download/Restore does not write the key directly;
- language picker present, and a Spanish switch changes a test page;
- Ask the Hub answers `{"on":true}` at `/api/ask` only when the AI binding is on and falls back by itself when `ASK_AI=off`;
- Read My Letter opens and the camera input loads (`/vendor/tesseract/` served).
Gap: `feature_check` only looks for the string `page-translate`. It would pass a rebuild that dropped v6.2's `/assets/lang.js`, `/assets/voice.js` or `/api/translate`. When the desk rules on v6.2, the signatures change in the same PR.

## 6. Switches and kill switches
`TRANSLATE_ENABLED=false` (v6.2 only) returns 503 from `/api/translate`, page stays English. `ASK_AI=off` drops Ask to phase 1. Rate-limit `/api/ask` and `/api/translate` in Cloudflare. `CANONICAL_HOST`, `PAGES_PROJECT` set per project at the flip. Undo: roll back to the previous production deployment in Pages (one click); mail and DNS are untouched by a site deploy.

## 7. Known gaps in the build docs (not defects in the checks)
Anxiety/comfort tags not parsed; My Town one-pagers (18), First-Time Pantry Guide and Neighbor Notes not placed; failed-search logging not in the tree; Listen / Take With Me card tools not placed. The lost-parts page count reads 70 / 71 / 76 across three docs; the desk should state which is current.

## 8. Rebuild safety rules
Parts every page needs live in the shared shell (`build/src/`), not pasted per page. Files are never replaced by a copy (byte-identical list + `--live`). Anything a person built and tested is filed in the repo or Pen Pals with its tests and marked **superseded** when replaced. One authoritative copy per thing.

## 9. The Site Watcher (one authoritative watcher)
- **The live one is the Cloudflare Worker `hub-site-watcher` + D1** (hourly). The Python copy and the Actions workflow are not authoritative; see `docs/WATCHER_RECOMMENDATION.md`.
- **Findings do not fix anything.** They go to a person through the review file: `node tools/watcher_findings_to_review.mjs --findings <export.csv> --orgs data/orgs.json` writes `out/watcher_review.csv` (one row per affected listing id) and `out/watcher_review_unmatched.csv`. It proposes at most ONE hold reason ("Source not read", for a site failing 2+ runs); closures, phone and domain changes always go to a person; it never writes an id, a source link or a master.
- **Operating sequence for the watcher (Dec 9):** (1) the Worker is the one active watcher; (2) someone independent of its author validates it: replay the 17-case set against the Worker source and read one real D1 findings export; (3) only then retire the redundant implementations (Actions workflow, Python live fallback), by the desk's decision on Dan's word; (4) keep a cold standby (Worker source in the repo, replay, runbook). Until step 2 is done, nothing is retired.
- **Weekly loop:** export findings from D1, run `tools/watcher_findings_to_review.mjs`, desk reads `out/watcher_review.csv` (one row per listing id; closures, phone and domain changes go to a person). If the findings queue's last-run time is older than 2 hours (the Worker is hourly), that is the alarm: tell the desk. The tool is quiet when nothing is found and never edits a master, id or source link.
- Nothing watches the watcher yet: someone must look at the last-run time of the findings queue (open item in the dependency file).

## 10. What each check proves, and does not
| Tool | Proves | Does not prove |
|---|---|---|
| `predeploy_check --live` | build overlays live without dropping root scripts, crisis strip, My List contract; files load and parse; SW bumped | that the page works in a browser; that listings are right |
| `preflight` / manifest test | masters counts match the manifest (needs `BRH_MASTERS_DIR`) | anything about a site build |
| `bundle_fence` tests | no output touches a protected id/link/Quick Exit/crisis number/`brh_mylist` | content quality |
| `card_match`, `shelf_count_diff` | cards and shelves match the record | search quality |
| search tests (census) | category routing | **that search works for a resident**: that needs listing-level ranking, held-out and multi-intent sentences (see `docs/SEARCH_COMBINED_PLAN.md`) |
