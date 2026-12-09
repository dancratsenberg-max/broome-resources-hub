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
| D-9 | **Crisis, top priority, independent track = PR #37** (based on main; needs no other PR). Two things: (a) an INDEPENDENT grader (not me) fills `tests/fixtures/crisis/grading_sheet_blind.csv` (193 unlabeled sentences); (b) rule on the 6 questions at the end of `docs/CRISIS_PATCH.md`. PR #35 is the findings; #37 is the proposed fix. | the deployed gate misses explicit suicide, overdose, threat and abuse statements and over-triggers on ordinary service searches | diff the grades against the patch, fix the patch, hand Otis the browser build; Dan authorizes | OPEN |
| D-10 | Dan's Q-24 go-ahead (wire a library into live Ask) and Q-23, Q-27 | search wiring | Otis wires; I re-run the evaluator on staging | OPEN (Dan) |
| D-12 | Independent validation of the Worker (17-case replay against its source plus one real D1 export), then the desk's retire decision for the Actions workflow and Python live fallback (Johnny's recommendation) | one authoritative watcher | run the replay, report; open the retirement PR only after the desk says so | OPEN (needs D-4, D-5) |
| D-13 | (superseded by D-14) Real query sets to grade search: the evaluator's sentences are mine (39 scored); Deeds or real search logs should supply 100+ unseen sentences and the right-listing rule for each | proof that combined beats search-plus (not shown yet: +2 of 39) | add them as a fixture and re-run all five scores | OPEN |
| D-14 | **Frank**: write the independent search library (100+ cases) and a sealed held-out set (40+), per `docs/SEARCH_TEST_LIBRARY_BRIEF.md`; the desk keeps the held-out file | proof that combined search beats search-plus; replaces D-13 | add the library, run all scores, report only aggregates for the held-out set | OPEN |
| D-15 | The **electrician case** and the **Resource Intelligence design** (Johnny item 6): I cannot find either in Drive, Notion or past chats. Send the files or paste them | whole-journey evaluator coverage | add both as journeys with their own scores | OPEN, not found |
| D-11 | Update the stale Catalog rows F-09 and 5-11 (now 36 PRs, 357 tests on the simulated merge; run against the Dec 9 masters, not yet a real tree) and 5-02 (Worker source is NOT in GitHub) | one authoritative record | n/a | OPEN |

Genuine blockers: D-1..D-5, D-7, D-12 (needs D-4, D-5). Safety item needing a grader and a ruling now: D-9 (PR #37). Everything else is a decision. Not blocked and in progress: PR stack tests, review tool, search evaluator, owner's manual, continuity record.
