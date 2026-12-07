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

The PASS/FAIL gate is the desk's own regression-manifest signatures (Q-21, answered Dec 7): exact, case-sensitive strings and files. "Homepage" means `index.html`; "tree" means any text file in the build.

All counties (10):
- **Crisis strip:** `741741` on the homepage.
- **Quick Exit:** `quick-exit` or `Quick Exit` on the homepage.
- **Situations / urgent-needs door:** any one of `help-right-now`, `Help Right Now`, `Real-Life Situations`, `Find My Situation`, `urgent-needs` on the homepage. (Changed Dec 7: the door was renamed. Live Broome shows "Real-Life Situations" per Sally's browser check; the next build is "Find My Situation".)
- **Crisis interception:** `urgent66.js` present, plus any of `crisis-help`, `want to die`, `don't want to be alive` in the tree.
- **Translate hook:** `page-translate` in the tree.
- **Footer contact:** `mailto:` on the homepage.
- **Events feed:** `events-calendar.html` present, or `events.json` or `Live Events` in the tree.
- **Tools:** `community-tools.html`, `group-tools.html` or `tools/index.html` present, or `mini-apps-index` or `All tools` in the tree.
- **Voice search:** `SpeechRecognition` in the tree.
- **My List store:** `BRHMyList` in the tree, and the store law below.

Broome scope (7, reported `NOT_APPLICABLE` for Tioga and Jefferson):
- **County Today:** `today.html` present, or `county-today`, `County Today` or `Community & Live Events` in the tree.
- **My Town:** `my-town.html` present and carrying `My Town`, plus **18** one-pagers (a complete Broome tree; `--min-my-town N` to change).
- **Spanish page:** `ayuda.html` present and carrying `Llame al 211`.
- **EV charging:** `ev-charging.html` or `ev-map.html` present, carrying `EV charging` or `Electric Vehicle`.
- **Anxiety tag:** `anxiety` in a `.json`/`.js` data-layer file (an HTML page does not count).
- **Suggested sites:** `Suggested` in the tree.
- **Alerts sign-up (new-build trees):** `alerts/index.html` present and carrying `Hub Alerts`. Required on Broome; on another county tree only with `--new-build`.

**Store law (a FAIL, not a desk string marker):** the set of files that write `brh_mylist` directly must not grow past the baseline in `tests/fixtures/bundle_protected_baseline.json`. A new writer is named in the failure.

**Warnings (`!` lines, never a failure):** my stricter structural observations: crisis strip not exactly one element holding 988, 911 and 741741 (the "one spot only" rule), a crisis number loose elsewhere on the homepage, `index.html` not loading `urgent66.js`, tools-section links that do not resolve, no `comfort` tag in the data layer. Read them. The desk decides whether any is a real problem.

**Overlay checks (with `--live`, each a FAIL):** the root scripts above byte-identical (sha256), and the `index.html` insertion rule.

## Limits (read before trusting a PASS)

- **A PASS proves markers present and wired, not browser behavior.** The desk's render check is a separate step and stays a separate step. A tree is not ready to deploy on this tool's PASS alone.
- A string marker can be satisfied by the wrong file. The evidence on each line names where the marker was found; read it.
- "Ships no listings data" (rule 1) is not machine-checked: there is no agreed marker for it.
- First real run: the desk runs this checker against the merged staging tree with `--live` set to the current live tree, and sends Vinny the output. Any FAIL that turns out to be a wrong pattern is fixed on a branch against that evidence, not by guessing. Until then the detectors have only run against synthetic trees.
