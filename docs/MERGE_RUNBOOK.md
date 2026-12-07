<!-- v1, Vinny, 2026-12-07. Written from the desk's overlay rules as relayed Dec 7. Branch claude/2026-12-07-feature-check. The desk reviews; nothing here deploys anything. -->
# Website build merge runbook

Who does what: the **desk** builds the merged tree (in staging, on the desk's machine) and deploys. Vinny builds and tests the **feature check** and does not merge or deploy. Dan's fences apply throughout (CLAUDE.md §2): no production push without his sign-off, no change to the protected set, no spending, no external sends.

## The overlay rules (as they stand)

1. **Never a clean swap.** The new build reads listings **live** and ships **no listings data**. Overlay Otis's build onto the live county tree; do not replace the tree with the build. Listings, IDs and source links stay exactly as the live tree has them.
2. **Root scripts stay byte-identical to live:** `/mylist-store.js`, `/urgent66.js`, `/page-translate.js`, and everything under `/vendor/tesseract/`. If the build carries its own copy of any of these, the live copy wins.
3. **The protected set is untouched:** Quick Exit, the crisis numbers (988 / 911 / 741741) and the My List store. Store law: nothing writes `brh_mylist` directly; every write goes through `window.BRHMyList`. The set of files that write the key must not grow beyond the baseline (`tests/fixtures/bundle_protected_baseline.json`).
4. **`index.html`: insertions go before the LAST `</body>` only.** The merged file must equal *live head + insertion + live tail from the last `</body>`*. Nothing else in the file changes. A `</body>` inside a script string is not the anchor; the last one in the file is.
5. **Deploy only through the desk's county deploy script, and only after the feature check passes whole.** No manual upload, no partial deploy, no deploy on a FAIL.

## Procedure

1. Desk assembles the merged tree in staging per rules 1-4.
2. Run the check for the county, **with the live tree** so the overlay rules are checked too:

   ```
   node tools/feature_check.mjs <merged-tree> --county broome --live <live-tree>
   ```
   Tioga and Jefferson: `--county tioga` / `--county jefferson`. Add `--json` for a machine-readable record to attach to the deploy note.
3. Read the result.
   - Exit **0** and `RESULT: PASS`: every applicable feature is present and the overlay rules hold. Hand the tree to the desk's county deploy script (Dan's sign-off per fence 1 still applies).
   - Exit **1**: the output names each failed feature (`FAIL  <feature>  — <reason>`). Fix the tree, run again. A tree that fails is not deployed.
   - Exit **2**: bad arguments. That is not a pass.
   - Output that says `overlay checks NOT run` means `--live` was omitted. That is not a full pre-deploy check.
4. The check is read-only: it never writes to either tree. Re-running it is always safe.

## What the check verifies

All counties (11): crisis strip (988, 911, 741741 together in one element on the homepage, one spot only, no number loose elsewhere on `index.html`) · Quick Exit · Help Right Now tile · crisis interception on search (`/urgent66.js` present, loaded, carries crisis terms) · translate hook (`/page-translate.js` present and loaded) · footer contact route · events feed · working tools section (every local link in it resolves to a file in the tree) · voice search (SpeechRecognition in the tree) · My List store interface (`/mylist-store.js` present, `window.BRHMyList` defined, no direct `brh_mylist` writer outside the baseline set) · County Today.

Broome only (6; reported `NOT_APPLICABLE` for Tioga and Jefferson): My Town one-pagers (`--min-my-town N`, default 1) · dedicated Spanish page (`/ayuda`, `lang="es"`, linked from `index.html`) · EV charging page · anxiety and comfort tags in the data layer (`--tags-file` to point at one file) · Suggested-sites sections · invite-only alerts sign-up.

Overlay checks (with `--live`): the root scripts above byte-identical (sha256) and the `index.html` insertion rule.

## Limits (read before trusting a PASS)

- The detectors are **pattern checks written without the real build in hand**. They prove a feature's markers are present and wired (loaded, linked, resolving). They do not prove it works in a browser. The desk's review of the staged tree stays the final grade. The patterns are one table (`FEATURES` in `tools/feature_check_lib.mjs`); the desk can tell Vinny what the real markers are (Q-21) and the table gets fixed on a branch.
- A FAIL on the first real run may be a wrong pattern, not a missing feature. Treat the named reason as the lead, and route a wrong pattern to Vinny rather than loosening the tree.
- "Ships no listings data" (rule 1) is not machine-checked: there is no agreed marker for what counts as listings data in the build. See Q-21.
