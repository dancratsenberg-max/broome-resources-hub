# Work order for Otis: what residents will actually see (prepared by Vinny, Wed Dec 9 2026, evening)
**Nothing here is merged or deployed. No production deployment. Dan authorizes production; the desk (Deeds) merges.** All behaviour below was measured on the simulated merge of all 40 PRs (`node tools/pr_stack_check.mjs --export <empty dir>`; 418 tests, 401 pass, 0 fail, 1 skipped, 16 todo). Live files (`urgent66.js`, `search-plus.js`) were NOT available to me (desk items D-1, D-2, D-3, D-7), so every "seat it here" instruction below names the function, not a line number, and says what Otis must confirm in the live file.

## 1. The honest sort: 40 PRs, 3 resident-facing
| Class | PRs | What a resident sees |
|---|---|---|
| **Resident-facing (needs seating in a live file)** | **#37** crisis tiers, **#38** trade vocabulary, **#18** query_bridge word matching | Different help panels, better trade search, fewer false slang matches. None changes the site until Otis seats it. |
| **Measures resident-facing quality (no resident sees it)** | #33, #36 search evaluator; #29 site-data and misspelling checks | Gates whether #38 and later search work is really better. |
| **Indirect: better listing data, only after the desk runs the pipeline and merges data** | #1-#17, #19-#24 (4_verify trust gate, 1_group, ids, dates in New York time, social-only orgs routed to a person, crash fixes, fetch politeness) | Fewer wrong or unverified listings over time. No site change by itself. |
| **Release safety (infrastructure)** | #25, #27, #28, #31 feature and pre-deploy checks; #34 stack and Otis tools; #13 bundle fence tests; #5 fence guard; #4, #30 masters manifest | Stops a bad deploy: broken features, a changed Quick Exit, crisis number or `brh_mylist`. |
| **Security and process (infrastructure)** | #39 scanner and tenant guard, #40 CI job | No resident effect. |
| **Docs and records** | #1, #26, #32, #35 and the docs on every branch | None. |

## 2. Priority order
1. **WO-1 Crisis tiers** (safety; highest value, highest care; needs fresh independent testing before anyone calls it ready).
2. **WO-2 Trade vocabulary** (plain trade words find listings).
3. **WO-3 query_bridge words** (small, low risk; desk grades; I do not know where the live copy sits).
4. **WO-4 Search evaluator on the stack** (do before WO-2 goes anywhere beyond preview, so the change is measured).
5. **WO-5 Release gates** (pre-deploy and feature check on every preview, every time).
6. Data-quality pipeline PRs are merged by the desk in the normal sequence; they need no seating.

---
## WO-1: Crisis tiers (PR #37, branch `claude/2026-12-09-crisis-safety-patch`, based on main, independent of the rest)
**Resident change.** The deployed `kind()` misses a lot (my 71-sentence suicide and domestic-violence battery: 45 misses on the deployed gate, 0 on the patch; I tuned on that battery, so it is not proof). The patch adds five tiers and, for every tier, **keeps results and navigation** (`resultsMode` is `below_panel` or `normal`; there is no hide flag). Measured behaviour:

| Resident types | Deployed `kind()` | Patch tier | Results |
|---|---|---|---|
| my husband is hitting me | safety | immediate | below the panel |
| he put a knife to my throat | (none) | immediate | below the panel |
| I took too many pills | (none) | immediate | below the panel |
| I want to kill myself | crisis | crisis | below the panel |
| my son says he wants to kill himself | (none) | crisis | below the panel |
| I'm tired of living | (none) | crisis | below the panel |
| I was raped last night | safety | safety (panel first) | below the panel |
| he hit me yesterday | (none) | safety (panel first) | below the panel |
| I was assaulted years ago and want counseling | (none) | support | normal |
| my friend is talking about suicide | crisis | support | normal |
| my husband won't let me use the car | (none) | support | normal |
| I'm afraid of my ex, where is a shelter | (none) | safety (panel beside) | normal |
| I need help right now with my rent | crisis | none | normal |
| I'm scared to go home without heat | (none) | none | normal |
| we have no food tonight | (none) | none | normal |
| suicide awareness walk; CPR and choking first aid class; severe injury lawyer | crisis or emergency | none | normal |
| where can I get a flu shot | (none) | none | normal |
`navigation` is `always` on every row. Source of truth for the rules and every judgment call: `docs/CRISIS_PATCH.md`, `docs/CRISIS_RECONCILIATION.md`.

**Exact files.**
- Add: `safety/crisis_tiers.browser.js` (generated; sets `window.BRHCrisisTiers`; proven byte-identical to `node safety/build_browser.mjs` output by a test). Source: `safety/crisis_tiers.cjs`. Never hand-edit the browser file.
- Change (live, protected root script, Otis only, desk-approved, preview branch first): `urgent66.js`. In `classify()` call `window.BRHCrisisTiers.assess(text, kind)` where `kind` is the live function, and use the returned `{tier, panel, resultsMode, navigation}` to choose the panel and whether ordinary results sit below it. **Otis must confirm in the live file** the exact name and shape of `kind()` and `classify()`; I have not seen Tioga or Jefferson (D-7) and assume they match Broome.
- Not mine: panel wording for each tier (support, safety, helper path) is a desk and content decision. The panel must carry the existing crisis numbers unchanged.

**Dependencies.** None (no npm). Needs the live `kind()`. Panel text and a "panel beside results" layout, if the live page has no middle tier, come from the desk.

**Integration commands (preview only).**
```
git fetch origin '+refs/heads/claude/*:refs/remotes/origin/claude/*'
git checkout claude/2026-12-09-crisis-safety-patch
node --test                      # expect 31 tests, 23 pass, 0 fail, 8 todo (the 8 are defects of the DEPLOYED gate)
node safety/build_browser.mjs && git diff --exit-code safety/crisis_tiers.browser.js   # expect no diff
```
**Acceptance tests (all must pass on the preview build before it goes to anyone).**
- A1: every row of the table above, run in the browser against the real `urgent66.js`, gives the stated panel and results position.
- A2: no tier ever removes a result, a link or navigation; the Quick Exit button works from every panel.
- A3: the Quick Exit and 988 / 911 / 741741 text and links are byte-identical to the live homepage block; `node tools/feature_check.mjs <tree>` and the bundle fence tests (#13) pass.
- A4: `brh_mylist` is read and written only by `window.BRHMyList`; nothing in the new code touches it (the fence test enforces this).
- A5: ordinary urgent needs (rent, food, heat, eviction, "urgent care near me") return normal results with no crisis panel.
- A6: the same sentences on Tioga and Jefferson previews.

**Production-readiness gate (I do not declare this; Johnny's rule).** Fresh independent testing, none of it by me:
1. Sally grades the 20-sentence addendum blind (`tests/fixtures/crisis/grading_sheet_blind_addendum.csv`; never used for tuning). Run `node tools/crisis_grade_diff.mjs --coarse` on the returns.
2. A second grader with crisis-line experience grades the same addendum plus a fresh set Frank writes; count where graders disagree with each other.
3. The desk rules on the judgment calls in `docs/CRISIS_RECONCILIATION.md` section 5.
4. Otis runs A1-A6 on a preview. Dan authorizes. Until 1-4 are done the patch is "implemented and regression-tested", not production-ready, and my agreement count (174 of 193) is not evidence because I tuned on those sentences.

**Rollback.** Remove the one call in `classify()` and the script tag; the deployed behaviour returns. Nothing in the patch writes storage.

---
## WO-2: Trade vocabulary (PR #38, branch `claude/2026-12-09-trade-vocabulary`, based on main)
**Resident change.** Typing a plain trade word ("plumber") searches the words listings use ("plumbing", "plumbers"). Measured: `expand("plumber").terms` = plumbing, plumbers, plumber; `electrician` = electrician(s), electrical contractor(s), electrical services. **The guard:** "my electric bill is too high" and "electric shutoff notice" return no trade terms (utility help, never electricians). Known gaps, named: `welder` returns no terms (only the lower-confidence `stems` list can help); symptom wording ("my sink is leaking") is not handled.
**Files.** Add `search/trade_vocabulary.cjs` (`expand(sentence)` returns `terms`, matches, and a separate `stems` fallback). Change (Otis's): `search-plus.js`, at the point where the typed query becomes search terms: add `terms` to the query; do not use `stems` without a decision. Keep the existing electric-bill guard.
**Dependencies.** None. **Not** the electrician transportation case (D-15, not located).
**Commands.** `node --test tests/trade_vocabulary.test.mjs` (expect 9 pass); on the stacked tree run the trades section of `tools/search_eval.mjs` (WO-4) before and after seating.
**Acceptance.** Searching "plumber" on a preview returns plumbing listings that a search for "plumber" did not return before; "electric shutoff notice" returns utility help and no electricians; nothing else in the search results order changes (compare the other four evaluator scores: unchanged).
**Rollback.** Remove the `expand` call.

## WO-3: query_bridge word matching (PR #18; the desk grades it; ships live)
**Resident change.** Slang-to-situation matching works on whole words: "hungry?" and "I am starving" map to S0002; "aardvark" and "bread and salad" no longer match the "aa" slang for S0001; "Drinking, AA" maps to S0001. File: `pipeline/query_bridge.js` (I do not know which live file loads it; Otis confirms). Dependencies: none. Test: `node --test tests/query_bridge.test.mjs`. Acceptance: the five queries above on a preview. Note R-6: situation ids are `S0001`..`S5541`, zero-padded.

## WO-4: Search evaluator (PRs #33, #36; infrastructure)
`node tools/search_eval.mjs --help`. Gives five separate scores, never blended; `--sealed` prints aggregate only. Needs Frank's independent 100+ library and sealed set (D-14); until then my own cases only measure that the tool works. Run before and after WO-2.

## WO-5: Release gates (every preview)
`node tools/feature_check.mjs <tree>` and `node tools/predeploy_check.mjs <tree> --county <c> --live <deployed tree>` (needs D-1, D-2; a last line "NOT a full pre-deploy check" means it is not one). CI: `node ci/run.mjs` (tests, scanner, count floor).

---
## 3. Integration commands in order (preview only)
1. `git fetch origin '+refs/heads/claude/*:refs/remotes/origin/claude/*'` (a plain fetch updates `main` only).
2. Simulate: `node tools/pr_stack_check.mjs --export /tmp/sim` then `cd /tmp/sim && git init -q && git add -A && node --test && node ci/run.mjs`. Expect 40/40 clean, 418 / 401 pass / 0 fail / 1 skipped / 16 todo, CI passed.
3. Separate builds if you want only the ready set: `tools/otis_separate_build.sh` (22 apply, 3 do not: see `docs/SEPARATION_ANALYSIS.md`).
4. Seat WO-1, WO-2, WO-3 one at a time on separate preview branches, never together, never on main. Merge as merge commits, never squash.
5. Run WO-5 on each preview, then the acceptance tests above.

## 4. Do not touch
Resource ids, source links, the Quick Exit, 988 / 911 / 741741, `brh_mylist`, `restore69.js`, every master CSV, deploy settings, Cloudflare, secrets. `urgent66.js` and `search-plus.js` change only by Otis, on a preview branch, with the desk's approval.

## 5. Unknown to me (do not assume)
Live `urgent66.js` and `search-plus.js` source for every county; whether the live page has a "panel beside results" tier; where `query_bridge.js` is loaded; Tioga and Jefferson gates; the Worker source and D1 export; Frank's library. Each is a desk item in `docs/DEPS_FOR_DEEDS.md`.

## 6. Notes for the Technology and Tools Department idea
I can take engineering (repo, pipeline, tests, CI, previews). A workable split: Frank finds and evaluates tools and libraries and writes a short brief; I test and integrate nothing without a desk or Dan ruling when it adds a dependency or touches a fence; Otis seats anything live. Keep two rules: a discovery brief is not an approval, and the fences (no production pushes, protected items, no spending, no outside messages) apply to every member. This is a suggestion for Dan and the desk, not a change I have made.
