# RESTART CHECKPOINT: Vinny (Repo & Script Mechanic), Wed Dec 9 2026 ~19:00 ET
Everything needed to resume with no memory. **No production changes were made or are pending from me.** Dan keeps the merge and deployment decisions. Label: READY FOR REVIEW.
Read first: `CLAUDE.md` (fences, return format), then this file, then `docs/DEPS_FOR_DEEDS.md` (the one dependency file).

## 1. Standing rules (unchanged)
Zero production pushes; never commit to main, merge, or force-push; draft PRs only, branch `claude/<date>-<slug>`, one concern each; no new dependencies, paid APIs, spending, external messages or sign-ins; never run `3_extract --mode api` or `2_fetch` on real sites; resource ids, source links, Quick Exit, crisis numbers 988/911/741741, `brh_mylist`, `urgent66.js` and other root scripts are untouched. Never fabricate a result; say "not run". Master CSVs never enter the repo.

## 2. Three tracks (Johnny, Dec 9): none gates another
1. **Crisis correction = PR #37 only.** Based on `main`; needs none of the other PRs and none needs it. Proposed code, tests, blind grading sheets; changes no live file.
2. **General search improvement = #33, #36** (evaluator v1/v2, combined-search draft, trades case). Waiting on the independent library (Frank).
3. **Resource Intelligence**: no PR. The design file is not located (D-15).
The rest (#1-#32, #34) is the integration backlog: pipeline fixes, checkers, watcher review tool, docs.

## 3. Draft PRs (all open, all draft, none merged)
| PR | Branch | Based on | What |
|---|---|---|---|
| #1 | `claude/2026-12-06-repo-foundation` | `main` | Foundation: pipeline v2.2.5p-Dec6, CLAUDE.md, docs (no behaviour change) |
| #2 | `claude/2026-12-06-verify-gate-tests` | `claude/2026-12-06-repo-foundation` | P0 tests: 4_verify trust gate and 3_extract retry (F-02/F-03/F-04 as TODO) |
| #3 | `claude/2026-12-06-group-rules-tests` | `claude/2026-12-06-verify-gate-tests` | P0 tests: 1_group merge rules (F-01 as TODO) |
| #4 | `claude/2026-12-06-preflight` | `claude/2026-12-06-group-rules-tests` | Preflight: masters manifest + 36,316 -> 33,838 check (item 3) |
| #5 | `claude/2026-12-06-fence-guard` | `claude/2026-12-06-preflight` | Fence guard: no protected fields, no overwrites, derived website = master copy ( |
| #6 | `claude/2026-12-06-verify-fixes` | `claude/2026-12-06-fence-guard` | Fix F-03, F-02, F-04 (4_verify shape checks, fax guard, retry of bad replies) |
| #7 | `claude/2026-12-06-social-url` | `claude/2026-12-06-verify-fixes` | F-01 / R-1: social_url so social-only orgs are needs_person |
| #8 | `claude/2026-12-06-lettered-ids` | `claude/2026-12-06-social-url` | F-23: 8_queue reads lettered master ids |
| #9 | `claude/2026-12-06-ny-dates` | `claude/2026-12-06-lettered-ids` | R-2: verified_on in America/New_York |
| #10 | `claude/2026-12-06-version-label` | `claude/2026-12-06-ny-dates` | R-4: label v2.2.5p (user agent, ledger basis, stale cite) |
| #11 | `claude/2026-12-06-enrich-candidates` | `claude/2026-12-06-version-label` | R-3: restore outside-candidates trigger (propose, desk grades) |
| #12 | `claude/2026-12-06-desk-columns` | `claude/2026-12-06-enrich-candidates` | R-7: 8_queue reads desk_listings and desk_evidence |
| #13 | `claude/2026-12-06-bundle-fence` | `claude/2026-12-06-desk-columns` | Bundle fence tests: pattern-based protected inventory (item 2c) |
| #14 | `claude/2026-12-07-fence-enforce` | `claude/2026-12-06-bundle-fence` | Enforce 1_group fence; classify sources by control (Dec 7 rulings) |
| #15 | `claude/2026-12-07-fresh-checkout` | `claude/2026-12-07-fence-enforce` | F-08: no crash on a fresh checkout; atomic JSON writes |
| #16 | `claude/2026-12-07-entities` | `claude/2026-12-07-fresh-checkout` | F-07: stripHtml decodes real-page entities |
| #17 | `claude/2026-12-07-edge-crashes` | `claude/2026-12-07-entities` | F-19: edge-case crashes (empty CSV, zero rows, missing terms, flag-eaten files) |
| #18 | `claude/2026-12-07-query-bridge` | `claude/2026-12-07-edge-crashes` | F-12: query_bridge word matching (ships live: desk grades) |
| #19 | `claude/2026-12-07-ledger-states` | `claude/2026-12-07-query-bridge` | F-18: 9_ledger reconcile knows every state; --out fixed |
| #20 | `claude/2026-12-07-intake-fixes` | `claude/2026-12-07-ledger-states` | Fix 0_intake (broken by fence import) + F-09, F-10, F-22 |
| #21 | `claude/2026-12-07-id-prefixes` | `claude/2026-12-07-intake-fixes` | F-21: one id-prefix table; unknown prefixes reported (finds GF- ids, Q-19) |
| #22 | `claude/2026-12-07-tier-sample` | `claude/2026-12-07-id-prefixes` | F-20: 1b_tier sample is spread and reproducible |
| #23 | `claude/2026-12-07-run-summary` | `claude/2026-12-07-tier-sample` | F-16: 2_fetch run summary and pdftotext warning |
| #24 | `claude/2026-12-07-politeness` | `claude/2026-12-07-run-summary` | F-11: robots.txt first, path rules, Crawl-delay (localhost-tested, desk grades) |
| #25 | `claude/2026-12-07-feature-check` | `claude/2026-12-07-politeness` | Pre-deploy feature check tool and website merge runbook |
| #26 | `claude/2026-12-07-readme-corrections` | `main` | README: remove claims about files that are not in the repo |
| #27 | `claude/2026-12-07-checker-marker` | `claude/2026-12-07-feature-check` | Feature check: accept the renamed situations door marker |
| #28 | `claude/2026-12-08-checker-three-faults` | `claude/2026-12-07-checker-marker` | Feature check: three false results (EV capitals, ./ links, variable-key writers) |
| #29 | `claude/2026-12-09-site-data-checks` | `claude/2026-12-08-checker-three-faults` | Site-data checks: Patch v1.1 check, misspelling harness, tools registry, card ma |
| #30 | `claude/2026-12-09-masters-count` | `claude/2026-12-08-checker-three-faults` | Masters record 37,668; manifest and preflight rebuilt (two labelled org figures) |
| #31 | `claude/2026-12-09-predeploy-check` | `claude/2026-12-09-site-data-checks` | Pre-deploy check |
| #32 | `claude/2026-12-09-watcher-review` | `claude/2026-12-09-predeploy-check` | Watcher findings-to-review tool (fixtures only; no live D1 yet) |
| #33 | `claude/2026-12-09-search-eval` | `claude/2026-12-09-predeploy-check` | Search evaluator v1: listing-level, held-out, multi-intent; combined-search draft |
| #34 | `claude/2026-12-09-recovery-docs` | `claude/2026-12-09-predeploy-check` | Owner's manual v2, merge sequence, stack checker, dependency file for Deeds |
| #35 | `claude/2026-12-09-crisis-gate` | `claude/2026-12-09-predeploy-check` | Crisis gate findings and tests (misses on deployed gate; fix proposal NOT applied) |
| #36 | `claude/2026-12-09-search-eval-journeys` | `claude/2026-12-09-search-eval` | Search evaluator v2: journeys, eligibility, related, exclusions, fallback |
| #37 | `claude/2026-12-09-crisis-safety-patch` | `main` | Crisis safety patch (independent track, based on main) |

Merge order for simulation: #1..#24, #25, #27, #28, #29, #30, #31, #32, #33, #36, #34, #35, #37, #26. Reproduce: `git fetch origin '+refs/heads/claude/*:refs/remotes/origin/claude/*'` then `node tools/pr_stack_check.mjs --export <empty dir>`. Result Dec 9 19:00: **37/37 merge with no conflict**, final tree `248e378c1fb694705155c40ac9bee894db86166c`. Merge-commit merging (not squash) is assumed; stacked bases mean a squash merge would break the chain.

## 4. Test evidence: PASSED is separate from OPEN DEFECTS
Raw TAP output is saved (Drive, my folder): `merged_tree_37_tap.txt`, `pr37_alone_tap.txt`; lists: `todo_defects_list.txt`, `skipped_list.txt`.
| Run | tests | pass | fail | skipped | todo |
|---|---|---|---|---|---|
| Simulated merge of all 39 PRs (Dec 9 18:20) | 400 | 383 | 0 | 1 | 16 |
| PR #37 alone (on main) | 23 | 15 | 0 | 0 | 8 |
| PR #36 evaluator tests | 13 | 13 | 0 | 0 | 0 |
- **The 16 todo are NOT passes.** They are the same 8 confirmed defects of the DEPLOYED `urgent66.js`, listed once in #35 (`DEPLOYED gate must catch: ...`) and once in #37 (`OPEN DEFECT on the deployed gate: ...`): "I wish I was dead", "everyone would be better off without me", "I took too many pills", "he said he will kill me and I am scared", "he hit me again", "I was sexually assaulted", "he put a knife to my throat", "he slapped me". They stay todo until a graded fix is applied to the live file.
- **The 1 skipped** (two SKIP lines in the TAP): the masters-count test (needs `BRH_MASTERS_DIR`, all three masters) and the real-bundle fence (needs `BRH_BUNDLE_DIR`). Both are NOT run on real data.
- **What the passing crisis tests prove:** the code does what its author intended on 128 cases and a 71+30 battery I wrote and tuned against. It does NOT prove the behaviour is correct. No label has been independently graded.
- Search evaluator (Dec 9 Broome master, 23,854 listings, my own sentences, NOT independent): combined beats search-plus by 2 of 39 primary; trades 9/17 (combined) vs 6/17 (search-plus); whole journeys 1/8; honest fallback 3/6; crisis 3/6 on the deployed gate. Combined is **not** shown to be better.

## 5. Safety requirements now built into PR #37 (Johnny, Dec 9 18:07)
- No tier removes anything. Output: `resultsMode` (`below_panel` for crisis/immediate, else `normal`), `navigation: 'always'`, `deployedKind` (so the live `shelter` kind keeps working). Panel first, resources and navigation below it. This differs from the deployed gate, which hides results; applying it needs the desk, Dan and a DOM change in `urgent66.js` that this module does not make.
- Ordinary urgent needs are not danger: "I need help right now with my rent", "housing crisis help", "financial crisis help", "emergency rent assistance", "evicted tomorrow", "urgent care near me" return `none` (the deployed gate fires crisis on the first three). A bare "I need help right now" returns `support`.
- Danger-now statements stay immediate and are never lowered by context. Context lowers only to `support`, never to nothing, except the one named class above.
- Live help paths to keep reachable from the panel (Maxine AUDIT 002, ungraded): the shelter-tonight door and the domestic-violence/victim-support door on each county site.

## 6. Who does what next (Johnny's assignments, Dec 9 18:07)
- **Sally**: independently grades the 193-sentence sheet and the 20-sentence addendum (`tests/fixtures/crisis/`). Not me.
- **Deeds**: the six crisis rulings (end of `docs/CRISIS_PATCH.md`); `urgent66.js` as deployed for Tioga and Jefferson (D-7); the production-equivalent tree exports (D-1..D-5); the watcher decision (D-6, D-12); the Resource Intelligence file path (D-15).
- **Otis**: preview integration of #37 AFTER Sally's grading; trade-word vocabulary (D-16).
- **Frank**: 100+ independent search cases and a sealed held-out set (D-14, brief in `docs/SEARCH_TEST_LIBRARY_BRIEF.md`); the desk keeps the held-out file.
- **Dan**: Q-23, Q-24, Q-27; merge and deploy decisions; production authorization for any crisis change.

## 7. Source dependencies (genuine blockers, from the dependency file)
D-1 deployed Broome/Tioga/Jefferson trees; D-2 merged staging tree; D-3 `phase20-search-index.json` + `phase20-search.js`; D-4 repaired Worker source + test; D-5 one D1 findings export; D-7 Tioga/Jefferson `urgent66.js`; D-12 independent Worker validation (needs D-4, D-5). Everything else is a decision or a handoff. Not run for lack of these: a production-equivalent full test, the live ranker, the Worker 17-case replay, the Tioga and Jefferson crisis files.

## 8. Next executable steps (in order; each is runnable without asking anyone)
1. When Sally's CSVs arrive: put them in `out/`, diff against `assess()` tiers per sentence, list every disagreement, fix `safety/crisis_tiers.cjs` and rebuild (`node safety/build_browser.mjs`), re-run `node --test`. Disagreements are defects in the patch or my labels; the grader decides which.
2. When Tioga/Jefferson `urgent66.js` arrive: extract `kind()` the same way as `tests/fixtures/crisis/urgent66_deployed_kind.cjs` and run the battery; report any difference from Broome.
3. When Frank's library arrives: add as a spec, run `node tools/search_eval.mjs --corpus <master> --spec <file> --plans <plans> [--sealed]`, report five separate scores. Build plans with `tests/fixtures/search_eval/support/make_plans.js`.
4. When the D-1/D-2 exports arrive: run `node tools/predeploy_check.mjs <tree> --county <c> --live <deployed tree>` per county, then the stack simulation on the real tree.
5. When D-4/D-5 arrive: add `watcher-worker/` and its test; run `tools/watcher_findings_to_review.mjs` on the real export.
6. Independent of all of the above: nothing is waiting on me. If idle, re-run the 37-PR simulation after any branch changes, and refresh this file.

## 9. Where things live (and what a restart loses)
- **Repo** `dancratsenberg-max/broome-resources-hub`; branches above. Crisis fixtures: `tests/fixtures/crisis/`. Evaluator support: `tests/fixtures/search_eval/support/` (README there).
- **Drive** (Dan's account): my folder `1Ri2m1BJCMYsGYZD7MM8F_Z4u024ycV9P`; Pen Pals returns `16G-Uy2gaHgVb8Xk-IzRyJGPmPGggRmaZ`; Otis folder `1JxlSQ2LcA622WaWcAGrFualvA5CKtpAA`; Master Catalog folder `1gSkQLUQot2Y-zLtiN3X1547a7ERr2a5c`. Dec 9 masters (read in place, never committed): Broome `1fGT4TEjzFNMaW9o3Af-9-3CWED3BuZKD` (23,854), Tioga `13r0CbLCKDTxLBfletVzKzztNZoXCs3T0`, Jefferson `1MP85oDCM4Rdu0tTECSzA87xZ9G7YjPtx`. Rulings ledger `1tW2Ml0BtOP5UdZ35UmEGSRoeJrXKWtTD` (trades rulings at lines 289 and 397).
- **Lost on restart** (local, not in the repo): `/home/claude/recut/` (the Dec 9 read of the live Broome tree, incl. the filed `search-plus.js`; D-1 replaces it), `/home/claude/audit/` (earlier returns; copies are in Drive), `/home/claude/merged_tree_*` (re-create with the stack check). The scripts and fixtures needed to re-run everything ARE in the repo.

## 10. Corrections I made on myself (so they are not repeated)
Shell fallback was once used instead of the deployed crisis gate (fixed, measured against `kind()` now); `git add` of whole folders swept untracked files into the wrong PR branches (rebuilt; use explicit paths); the first crisis additions had 12/30 false positives (tightened to 1/30); the watcher "blockers" I first listed were wrong for the live Worker (corrected); my battery numbers are tuned on my own sets and must not be read as generalisation.


## Update, Dec 9 18:45 (supersedes any older line above that disagrees)
**State:** 39 draft PRs (#1-#39), none merged, nothing deployed. Simulation 39/39 clean; merged tree (before the 3 plan tests) 400 tests, 383 pass, 0 fail, 1 skipped, 16 todo; with the plan tests 403 / 386.
**Classes** (`docs/pr_classes.json`, `docs/INTEGRATION_MANIFEST.md`): ready 25, needs independent testing 7, missing source dependency 3, superseded or duplicated 4, needs correction 0 (#34 corrected). Superseded guide: `docs/SUPERSEDED_PRS.md` (#4/#30, #25/#27/#28, #33/#36, #35/#37).
**New this session:** #37 grade-return tool and instructions (`tools/crisis_grade_diff.mjs`, `docs/CRISIS_GRADING_INSTRUCTIONS.md`); #38 trade vocabulary (separate from the electrician transportation case); #39 security package (scanner, `docs/SECURITY_PACKAGE.md`, `docs/CLIENT_ISOLATION_ARCHITECTURE.md`, `security/tenant_guard.mjs`, `docs/BRANCH_PROTECTION_RECOMMENDATIONS.md`); Otis package (`docs/OTIS_INTEGRATION_PACKAGE.md`, `tools/integration_plan.mjs`, `tools/otis_preview_build.sh`).
**Next executable steps:** (1) Otis runs stage A (`--through 10`, expect 113 / 112 pass / 1 skipped) in a clean clone. (2) Sally returns the filled sheets; run `node tools/crisis_grade_diff.mjs <files>`; the grader decides each disagreement. (3) Desk grades #11, #18, #24, unlocking the rest of the ready chain. (4) Desk supplies D-1..D-5, D-7, D-12, D-14, D-15. (5) Dan: branch protection (a to c in the recommendations), identity provider choice for client workspaces.
**Still open (not mine to close):** Sally's grading; Deeds' six crisis rulings (D-9); Tioga/Jefferson urgent66.js (D-7); Frank's library and sealed set (D-14); Resource Intelligence design and electrician transportation case (D-15); Otis seating the trade vocabulary (D-16); Q-23, Q-24, Q-27.
**Rebuild from nothing:** clone, fetch `claude/*`, `node tools/pr_stack_check.mjs --export <empty dir>`, `node --test` there. Scratch files in /home/claude are lost on restart; everything that matters is in the repo and the Drive folder "Vinny".


## Update, Dec 9 19:20 (supersedes the 18:45 update where they differ)
**New:** #40 CI job (draft, on #39): `ci/run.mjs`, `.github/workflows/ci.yml`; fails on any test failure, scanner finding, or count under `ci/min_tests.json` (15 on its branch; the desk raises it at merge). The GitHub run itself has not been seen. **Identity:** `docs/IDENTITY_OPTIONS.md` recommends Cloudflare Access with Google sign-in and email PIN; no purchase, no setup. **Separation:** `docs/SEPARATION_ANALYSIS.md` and `tools/otis_separate_build.sh`: 22 of 25 ready PRs apply without the seven non-ready ones (188 tests pass); only #21 (needs #11) and #27/#28 (need #25) depend on them. **Otis:** `docs/OTIS_START_HERE.md`.
**Now doing:** website integration prep, not more audits. **Next:** Otis runs stage A, B; desk grades #11/#18/#24; Sally returns sheets; Dan answers the identity questions.
**Gotcha for a restart:** `git fetch` of this repo only updates `main` unless you pass `'+refs/heads/claude/*:refs/remotes/origin/claude/*'`; a stale remote ref once made a pushed commit look unpushed.


## Update, Dec 9 ~20:00 FINAL (supersedes the 19:20 update where they differ)
**State:** 40 draft PRs (#1-#40), none merged, nothing deployed, `urgent66.js` and all live files untouched. Simulation **40/40 clean**; merged tree **418 tests, 401 pass, 0 fail, 1 skipped, 16 todo**; `node ci/run.mjs` passes there (`docs/evidence_merged_tree_40_tap.txt`). Classes: ready 25, independent testing 8 (#40 added), missing dependency 3, superseded 4.
**Crisis (#37), corrected per Johnny's Dec 9 rules:** weapons, strangulation and in-progress violence = immediate; third-party suicidal intent = crisis; present abuse or assault statements = safety panel first with results below; historical = support; ordinary urgent needs and event/class/legal-service listings = none. Per-line review of all 59 disagreements: `docs/CRISIS_RECONCILIATION.md`. Reconciled scale: 174 of 193 agree, 18 accepted by ruling or design (desk to rule on 14), 1 open (G014 pigeons). I tuned on Sally's sentences, so the 20-sentence addendum and Frank's set are the independent checks. #37 now keeps `tests/fixtures/crisis/benign.json` byte-identical to #35's so the stack merges.
**Identity (#39):** Cloudflare Access is the leading candidate, NOT decided. Johnny prefers an established maintained JWT library (`jose`, or Cloudflare's Pages plugin) over custom verification. That is a new dependency, which conflicts with the zero-dependencies fence, so it needs a desk or Dan waiver before anyone installs it. Unknown account settings are listed in `docs/IDENTITY_OPTIONS.md`.
**Scanner (#39):** one reviewed exact-line allowlist entry (robots user-agent token); the CI job on the merged tree was failing on it before.
**Next:** Otis runs stage A and B; desk grades #11/#18/#24, rules on the crisis judgment calls, answers the dependency waiver; Sally grades the addendum; nothing waits on me.


## Update, Dec 9 evening, after Johnny's 19:04 order (supersedes the 20:00 FINAL where they differ)
**Phase:** technical development is over; website implementation prep. Nothing deployed; no JWT package installed; no account changes.
**New:** `docs/OTIS_WORK_ORDER.md` (read first): of the 40 PRs only three change what a resident sees, and each needs Otis to seat it in a live file: #37 crisis tiers (WO-1, needs fresh independent testing before anyone says production-ready: Sally's 20-sentence addendum blind, a second crisis-experienced grader, a Frank-written fresh set, desk rulings, Otis acceptance A1-A6), #38 trade vocabulary (WO-2, into `search-plus.js`), #18 query_bridge word matching (WO-3). Everything else is data quality (indirect), release safety, security or docs.
**JWT:** `docs/IDENTITY_OPTIONS.md` (on #39) now recommends `jose` with justification and conditions for a later decision. Johnny: zero dependencies is not absolute when an established security library is demonstrably safer. Still nothing installed; the CLAUDE.md fence needs a written desk amendment first.
**Department idea:** Technology and Tools (me engineering, Frank research and discovery) is a proposal for Dan and the desk; my notes are in section 6 of the work order. Nothing changed.
**If you restart:** clone, fetch `'+refs/heads/claude/*:refs/remotes/origin/claude/*'`, read this file, then the work order. Next executable step: nothing is waiting on me; when Sally's addendum returns run `node tools/crisis_grade_diff.mjs --coarse --accepted docs/crisis_reconciliation_accepted.json`, and when Otis reports preview results fix what fails.


## Update, Dec 9 ~19:40 (after Johnny's 19:13 Technology, Tools and Website Integration order and 19:16 handoff priority) (supersedes the earlier "evening" update where they differ)
**Done, do not repeat:** recovery of Otis's newsroom, Pulse, events feed and comic Worker package (Drive `1Q18aKQJ93b1W4U7wLcvwpuxyaXOEsJhT`) committed verbatim on **draft PR #41** `claude/2026-12-09-newsroom-connections` (based on main, independent of the 40-PR stack; NOT yet added to `docs/pr_stack.json` and NOT yet simulated with the stack). On it, three tested additions: late-edition catch-up (feed-worker `news.js`), page client `newsroom/pulse_client.cjs` (keeps the last good edition and shows its date), edition check `newsroom/edition_check.mjs`. Read `docs/NEWSROOM_HANDOFF.md` on that branch: it holds the connected-versus-disconnected map, wiring steps, rollback and the restart order.
**Facts found:** the Pulse page is not wired to the Worker (hard-coded demo editions); the Worker is not deployed (no D1, no secrets); GitHub is not connected to Cloudflare (deploys are desk-side `deploy_county.py`); Facebook sweeps cannot go into the Worker automatically (hand entry at `/desk`). Live baseline is unresolved: `01_CURRENT_LIVE_ZIPS` holds Phase 403 (Dec 4) while its description says Phase 384 live; Johnny says do not use it; Cloudflare export R7 is still outstanding.
**Not started (resume here, in order):** (1) ask the desk for R7 / the current production tree; (2) `tools/tree_intake.mjs` plus source-structure, staging, deploy and rollback docs and a workflow template (reuse #25, #27, #28, #31, #39, #40); (3) Technology and Tools Department structure with Frank; (4) add #41 to the stack simulation and manifest; (5) independent testing of crisis and search (Sally addendum, second grader, Frank sealed set).
**Nothing deployed; no account, Cloudflare or GitHub-settings change; no dependency installed (jose still only recommended).**
