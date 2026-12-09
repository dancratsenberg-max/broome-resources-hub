# Owner's manual, technical half: how the Hub is built and kept safe

v1, Vinny, Dec 9, 2026. Draft for the desk. Every fact below is lifted from the Dec 6-8 build docs (`README.md`, `docs/DEPLOY-PLAN.md`, `docs/LOST-PARTS.md`, `docs/SECURITY.md`, `CHECK-REPORT.md`) and this repo's `docs/MERGE_RUNBOOK.md`. Where those disagree I say so. The visitor-facing library guide is a separate piece and is not in this file.

## 1. What is live, and what sits where

- **Public sites:** broome., tioga. and jefferson.resourcehubs.org. The `pages.dev` projects stay underneath and are meant to redirect to the real addresses once `CANONICAL_HOST` is set. Hosting is Cloudflare Pages; the desk deploys.
- **The build tree:** `site/` = the finished pages (this is what ships); `functions/` = Cloudflare Pages Functions (`api/ask.js`, the translate function if v6.2 is seated, `_middleware.js`); `build/` = how it is made (`build/pages/`, `build/src/`, `build/tools/`); `docs/` = notes and checks; `flyers/`; `build/private/` = the canary ledger, never copied into `site/`.
- **Listings are not in the build.** The new tree reads listings live from the county site. It ships no listings data. Masters stay desk-side (one authoritative copy). This repo holds only fixtures and a manifest.
- **This repo** (`broome-resources-hub`, private): `pipeline/` = the Node pipeline scripts, `tools/` = pre-deploy and read-only checks, `tests/` = `node:test` only, `docs/` = rulings and registers, `watcher/` = the Python site watcher (not edited by Vinny).

## 2. The protected set (never change; the checks guard it)

1. Every listing ID is permanent. No renumbering, no reuse.
2. Pipeline output never writes the `id` or `website`/source field of a master row.
3. **Quick Exit** and the **crisis numbers 988 / 911 / 741741** live in the homepage crisis block only (one-spot rule). Open question Q-1/Q-2: the Dec 6 bundle carries them in more files, so the checks protect by pattern across the whole tree.
4. **My List** (`brh_mylist`) is written only through `window.BRHMyList`. The list of files allowed to write the key is fixed in `tests/fixtures/bundle_protected_baseline.json`; a new writer fails the check.

## 3. The do-not-overwrite list

The new build is **overlaid** on the live county tree. It is never a clean swap.

- **Root scripts stay byte-identical to live:** `/mylist-store.js`, `/urgent66.js`, `/page-translate.js`, everything under `/vendor/tesseract/`. If a build carries its own copy, the live copy wins.
- **`index.html`:** insertions go before the LAST `</body>` only. The merged file must equal live head + insertion + live tail.
- **Sign-in, search (`/phase20-search.js`) and My List restore** are working live pieces. Do not replace them with a rebuild.
- **Service worker (`sw.js`):** rename the cache at each flip (now `brh-broome-r1-visual-b6-20261205`) so phones drop old pages.
- **Translator:** today `/page-translate.js` + the `#bh-lang` select (14 languages). The desk's Dec 4 note says the fix is parked and the `/api/translate` probe returns 404. Repair 03 v6.2 (20 of 20 tests) is the filed replacement candidate. Seating it conflicts with the byte-identical rule for `/page-translate.js`, so it needs a desk ruling on replace-or-sit-beside before anything moves.

## 4. Before a deploy (desk, in this order)

1. Assemble the merged tree in staging per section 3.
2. Run the feature check with the live tree: `node tools/feature_check.mjs <merged-tree> --county broome --live <live-tree>` (Tioga and Jefferson: `--county tioga` / `jefferson`). It is read-only. Exit 0 = PASS. Any FAIL, or output saying `overlay checks NOT run`, is not a pass.
3. Run `build/tools/check_site.py` (the lost-parts check) and read `docs/LOST-PARTS.md` against the build.
4. Run this repo's tests: `node --test`.
5. Deploy only through the desk's county deploy script, to a **preview branch first**, click through on real data, then promote on Dan's go. No manual upload, no partial deploy, no deploy on a FAIL. Zero production pushes without Dan's sign-off.

## 5. After a deploy (the checks that say a rebuild dropped something)

On the live address, in a clean browser:
- the new address loads and the pages.dev address redirects;
- Quick Exit works; the crisis block is on the homepage and nowhere else;
- a crisis word typed in search routes to the crisis block (`urgent66.js`);
- My List keeps a saved place across a reload; Download/Restore does not write the key directly;
- language picker present, and a Spanish switch changes a test page (translator hook);
- Ask the Hub answers `{"on":true}` at `/api/ask` only when the AI binding is on, and falls back by itself when `ASK_AI=off`;
- Read My Letter opens and the camera input loads (`/vendor/tesseract/` served).

Gap to close: the current `tools/feature_check.mjs` only looks for the string `page-translate` in the tree. It would pass a rebuild that dropped v6.2's `/assets/lang.js`, `/assets/voice.js` or `/api/translate`. When the desk rules on seating v6.2, the check gets the matching signatures in the same change.

## 6. Switches and kill switches

- `TRANSLATE_ENABLED=false` (Pages variable, v6.2 only): `/api/translate` returns 503; the page stays English. No redeploy.
- `ASK_AI=off`: Ask the Hub drops to phase 1 (on-device matching only). Rate-limit `/api/ask` and `/api/translate` in Cloudflare.
- `CANONICAL_HOST`, `PAGES_PROJECT` and Fail open: set per project at the flip so pages.dev redirects.
- Undo: roll back to the previous production deployment in Pages (one click). Mail and DNS are untouched by a site deploy.

## 7. Known gaps listed in the build docs (not defects in the checks)

Anxiety/comfort tags (Kids / ID / How to get in) are not parsed yet. My Town one-pagers (18), First-Time Pantry Guide and Neighbor Notes are not placed. Failed-search logging is not in the tree (would need the Worker). Listen / Take With Me card tools are not placed. Counts that disagree between docs: pages checked by the lost-parts check read 70 (`LOST-PARTS.md`), 71 (`README.md`) and 76 (`CHECK-REPORT.md`); the desk should state which is current.

## 8. Rebuild safety rules (how things get lost, and the guard)

- Pieces get lost when a rebuild regenerates pages from a template that does not carry them. Guard: parts that must be on every page live in the **shared shell** (`build/src/`), not pasted per page, and the lost-parts check fails a page that lacks one.
- Pieces also get lost when a file is replaced by a copy. Guard: the byte-identical list in section 3 and the `--live` overlay check.
- Anything a person built and tested must be filed in the repo or the Pen Pals folder with its tests and marked **superseded** when replaced. One authoritative copy per thing.
