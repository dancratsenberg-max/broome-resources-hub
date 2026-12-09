# Technical dependencies for the desk (Deeds): ONE file, kept current
Vinny, Dec 9 2026. Every outstanding request that needs desk access lives here and nowhere else. Independent work continues while these are open. Each row says what it unblocks and what I do the moment it arrives.

| # | Request (desk action) | Needed for | When it lands I… | Status |
|---|---|---|---|---|
| D-1 | Export the **deployed** Broome, Tioga and Jefferson trees into Drive (a zip each) | `predeploy_check --live` on real overlays; `docs/PR_MERGE_SEQUENCE.md` full test | run the three checks and return a real PASS/FAIL per county | OPEN |
| D-2 | Export the **merged staging tree** (the build intended to go live) | same | same | OPEN |
| D-3 | Export `phase20-search-index.json` + the deployed `phase20-search.js` (Broome first) | rank test on the live index instead of the master-text ranker | re-run `search_eval` for library, search-plus, combined, draft | OPEN |
| D-4 | Repaired watcher Worker source + `test.mjs` (`~/workspace/watcher-repair-dec8/repaired/`) | cold-standby copy in the repo; 17-case regression | add `watcher-worker/` and the test; retire nothing | OPEN |
| D-5 | One D1 findings export from `hub-site-watcher` (CSV) | run the review tool on real findings | produce `out/watcher_review.csv` for the desk | OPEN |
| D-6 | Decide the watcher recommendation (`docs/WATCHER_RECOMMENDATION.md` items 2, 3, 4) | one authoritative watcher | open the retire/standby PR | OPEN (decision) |
| D-7 | `urgent66.js` as deployed for **Tioga and Jefferson** (Broome's was read Dec 9 and is graded in #35) | confirm they match Broome; I re-run `tests/crisis_gate.test.mjs` against each | run the same battery, report any difference | OPEN |
| D-8 | Desk-side copy of `Hub-Audit-Compare.py` (Catalog 4-09) | compare with `tools/` and combine or retire | read, decide, report | OPEN |
| D-9 | **Grade PR #35** (`docs/CRISIS_GATE_FINDINGS.md`): the deployed gate misses unambiguous statements ("I wish I was dead", "I took too many pills", "he said he will kill me", "he hit me again", "I was sexually assaulted"). Rule on `CRISIS_ADD` (hides results) and `SAFETY_ADD` (panel only), and on the 8 ambiguous sentences. Content ruling is the desk's; the live file is Otis's | SAFETY. Every day it stays open the live gate misses these | turn the 8 `todo` tests into passing tests for exactly the phrases the desk names; hand Otis the patch | OPEN, top priority |
| D-10 | Dan's Q-24 go-ahead (wire a library into live Ask) and Q-23, Q-27 | search wiring | Otis wires; I re-run the evaluator on staging | OPEN (Dan) |
| D-12 | Independent validation of the Worker (17-case replay against its source plus one real D1 export), then the desk's retire decision for the Actions workflow and Python live fallback (Johnny's recommendation) | one authoritative watcher | run the replay, report; open the retirement PR only after the desk says so | OPEN (needs D-4, D-5) |
| D-13 | Real query sets to grade search: the evaluator's sentences are mine (39 scored); Deeds or real search logs should supply 100+ unseen sentences and the right-listing rule for each | proof that combined beats search-plus (not shown yet: +2 of 39) | add them as a fixture and re-run all five scores | OPEN |
| D-11 | Update the stale Catalog rows F-09 and 5-11 (now 36 PRs, 357 tests on the simulated merge; run against the Dec 9 masters, not yet a real tree) and 5-02 (Worker source is NOT in GitHub) | one authoritative record | n/a | OPEN |

Genuine blockers: D-1..D-5, D-7, D-12 (needs D-4, D-5). Safety item needing a ruling now: D-9. Everything else is a decision. Not blocked and in progress: PR stack tests, review tool, search evaluator, owner's manual, continuity record.
