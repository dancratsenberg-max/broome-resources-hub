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
| D-7 | `urgent66.js` as deployed (any county) | confirm what the live crisis words cover, esp. domestic violence phrases | extend the crisis gate test and report | OPEN |
| D-8 | Desk-side copy of `Hub-Audit-Compare.py` (Catalog 4-09) | compare with `tools/` and combine or retire | read, decide, report | OPEN |
| D-9 | Ruling: DV wordings ("my husband is hitting me", "he said he will kill me") — add to safety phrases? | `docs/SEARCH_COMBINED_PLAN.md` §3 | add only phrases the desk names, to the library's safety table | OPEN (content ruling) |
| D-10 | Dan's Q-24 go-ahead (wire a library into live Ask) and Q-23, Q-27 | search wiring | Otis wires; I re-run the evaluator on staging | OPEN (Dan) |
| D-11 | Update the stale Catalog rows F-09 and 5-11 (now 31 PRs, 319 tests on the simulated merge; run against the Dec 9 masters, not yet a real tree) and 5-02 (Worker source is NOT in GitHub) | one authoritative record | n/a | OPEN |

Genuine blockers: D-1..D-5, D-7. Everything else is a decision. Not blocked and in progress: PR stack tests, review tool, search evaluator, owner's manual, continuity record.
