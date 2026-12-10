# Integration manifest: all 40 draft PRs (the 37 asked for, plus #38 trade vocabulary, #39 security package and #40 CI job)
Vinny, Wed Dec 9 2026. Prepared for Otis. **Nothing here is merged or deployed. Dan keeps merge and production decisions; Deeds merges on his word.** My labels below are my own judgment, not independent grading.

## How to read the classes
- **Ready for integration**: changes nothing the sites serve, passes tests in the simulated merge, needs no missing source file. The desk still reads the diff.
- **Requires correction**: a known fix or update is owed before it is final.
- **Requires independent testing**: someone other than me must test or grade it (desk, Sally, Frank, Otis) before it can be trusted.
- **Missing source dependency**: the real test cannot run until the desk supplies a file (D-numbers are in `docs/DEPS_FOR_DEEDS.md`).
- **Superseded or duplicated**: overlaps another PR; merge as a unit or know which result counts.

## Counts

- Ready for integration: **25** (24 originally + #34 after correction)  (#1, #2, #3, #5, #6, #7, #8, #9, #10, #12, #13, #14, #15, #16, #17, #19, #20, #21, #22, #23, #26, #27, #28, #34, #39)
- Requires correction: **0** (#34 corrected)
- Requires independent testing: **8**  (#11, #18, #24, #30, #36, #37, #38, #40)
- Missing source dependency: **3**  (#29, #31, #32)
- Superseded or duplicated: **4**  (#4, #25, #33, #35)
- Total 40. Counts reconcile: 40 PRs in `docs/pr_stack.json` (25 + 8 + 3 + 4 = 40).

## Per-PR table
| PR | Class | Files | Title | Why |
|---|---|---|---|---|
| #1 | Ready for integration | 19 | Foundation: pipeline v2.2.5p-Dec6, CLAUDE.md, docs (no behaviour change) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #2 | Ready for integration | 4 | P0 tests: 4_verify trust gate and 3_extract retry (F-02/F-03/F-04 as TODO) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #3 | Ready for integration | 1 | P0 tests: 1_group merge rules (F-01 as TODO) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #4 | Superseded or duplicated | 10 | Preflight: masters manifest + 36,316 -> 33,838 check (item 3) | Its 36,316 -> 33,838 count constants are superseded by #30 (37,668). Merge both; do not rely on #4 numbers alone. |
| #5 | Ready for integration | 8 | Fence guard: no protected fields, no overwrites, derived website = master copy ( | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #6 | Ready for integration | 5 | Fix F-03, F-02, F-04 (4_verify shape checks, fax guard, retry of bad replies) | Pipeline behaviour fix tested on synthetic fixtures and the Dec 9 Broome master; desk reads the diff. |
| #7 | Ready for integration | 5 | F-01 / R-1: social_url so social-only orgs are needs_person | Pipeline behaviour fix tested on synthetic fixtures and the Dec 9 Broome master; desk reads the diff. |
| #8 | Ready for integration | 2 | F-23: 8_queue reads lettered master ids | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #9 | Ready for integration | 4 | R-2: verified_on in America/New_York | Pipeline behaviour fix tested on synthetic fixtures and the Dec 9 Broome master; desk reads the diff. |
| #10 | Ready for integration | 4 | R-4: label v2.2.5p (user agent, ledger basis, stale cite) | Pipeline behaviour fix tested on synthetic fixtures and the Dec 9 Broome master; desk reads the diff. |
| #11 | Requires independent testing | 4 | R-3: restore outside-candidates trigger (propose, desk grades) | Title says desk grades: the outside-candidates trigger proposes, the desk decides. |
| #12 | Ready for integration | 2 | R-7: 8_queue reads desk_listings and desk_evidence | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #13 | Ready for integration | 5 | Bundle fence tests: pattern-based protected inventory (item 2c) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #14 | Ready for integration | 10 | Enforce 1_group fence; classify sources by control (Dec 7 rulings) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #15 | Ready for integration | 3 | F-08: no crash on a fresh checkout; atomic JSON writes | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #16 | Ready for integration | 2 | F-07: stripHtml decodes real-page entities | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #17 | Ready for integration | 5 | F-19: edge-case crashes (empty CSV, zero rows, missing terms, flag-eaten files) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #18 | Requires independent testing | 2 | F-12: query_bridge word matching (ships live: desk grades) | Title says it ships live: F-12 query_bridge word matching is served to residents. Desk grades; Otis previews first. |
| #19 | Ready for integration | 3 | F-18: 9_ledger reconcile knows every state; --out fixed | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #20 | Ready for integration | 2 | Fix 0_intake (broken by fence import) + F-09, F-10, F-22 | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #21 | Ready for integration | 5 | F-21: one id-prefix table; unknown prefixes reported (finds GF- ids, Q-19) | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #22 | Ready for integration | 3 | F-20: 1b_tier sample is spread and reproducible | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #23 | Ready for integration | 2 | F-16: 2_fetch run summary and pdftotext warning | Pipeline/tests/docs only; nothing the sites serve. Passes in the simulated merge; desk reads before merging. |
| #24 | Requires independent testing | 4 | F-11: robots.txt first, path rules, Crawl-delay (localhost-tested, desk grades) | robots.txt/Crawl-delay logic tested on localhost only; desk grades before any real fetch. |
| #25 | Superseded or duplicated | 5 | Pre-deploy feature check tool and website merge runbook | Defects in the feature check are fixed by #27 and #28. Never merge or run #25 alone; treat #25+#27+#28 as one unit. |
| #26 | Ready for integration | 2 | README: remove claims about files that are not in the repo | README claims corrected; docs only. |
| #27 | Ready for integration | 3 | Feature check: accept the renamed situations door marker | Fixes #25; merge with it. |
| #28 | Ready for integration | 2 | Feature check: three false results (EV capitals, ./ links, variable-key writers) | Fixes #25; merge with it. |
| #29 | Missing source dependency | 18 | Site-data checks: Patch v1.1 check, misspelling harness, tools registry, card ma | Tools run, but a real result needs the deployed tree (D-1) and live site data; tested on fixtures only. |
| #30 | Requires independent testing | 7 | Masters record 37,668; manifest and preflight rebuilt (two labelled org figures) | Masters count 37,668 comes from the Dec 9 masters read in place; the desk confirms the figure and the two labelled org figures. |
| #31 | Missing source dependency | 3 | Pre-deploy check | Without --live it prints "NOT a full pre-deploy check". Needs deployed and staging trees (D-1, D-2). |
| #32 | Missing source dependency | 3 | Watcher findings-to-review tool (fixtures only; no live D1 yet) | Fixtures only; needs the D1 findings export (D-5) and Worker source (D-4). |
| #33 | Superseded or duplicated | 5 | Search evaluator v1: listing-level, held-out, multi-intent; combined-search draft | Evaluator v1 is extended by #36 (same file). Merge #33 then #36; #33 alone is the weaker evaluator. Combined search also needs D-3 and the independent library (D-14). |
| #34 | Ready for integration (corrected Dec 9 18:30) | 6 | Owner's manual v2, merge sequence, stack checker, dependency file for Deeds | Counts corrected to 39 PRs, 39/39 simulation, 400 tests in the sequence, restart and dependency docs. |
| #35 | Superseded or duplicated | 6 | Crisis gate findings and tests (misses on deployed gate; fix proposal NOT applied) | Its 8 TODO tests duplicate the 8 in #37 (the 16 todo in the merged tree are the same 8 defects counted twice). Findings stay; todos resolve only when the gate is fixed. |
| #36 | Requires independent testing | 12 | Search evaluator v2: journeys, eligibility, related, exclusions, fallback | Needs Frank's independent 100+ library and sealed held-out set (D-14). Combined search is NOT shown superior until it improves unseen queries. |
| #37 | Requires independent testing | 13 | Crisis safety patch (independent track, based on main) | Crisis track. Needs Sally's independent grading (193+20 sentences), Deeds' six rulings (D-9) and Tioga/Jefferson urgent66.js (D-7). Grading may turn disagreements into corrections; none are known yet. |
| #38 | Requires independent testing | new | Trade vocabulary: plain trade words to listing words (independent of crisis patch) | Trade vocabulary. Needs Otis to seat it and an evaluator trades run; not the electrician transportation case. |
| #39 | Ready for integration | new | Security package: secret/PII/master-CSV scanner and controls inventory | Security scanner; wired into nothing. Gaps listed in docs/SECURITY_PACKAGE.md. Dec 9 evening: exact-line allowlist for the public robots user-agent token. |
| #40 | Requires independent testing | new | CI job: tests plus security scanner (zero dependencies), stacked on #39 | GitHub workflow not yet seen running on GitHub; only the local `node ci/run.mjs` is proven. The desk raises the test-count floor at merge. |

## Three independent tracks (none gates another)
1. **Crisis correction: PR #37 only** (based on main). Graded by Sally, ruled by Deeds/Dan, previewed by Otis. Replaces nothing live until Dan authorizes a desk-made change to the live file.
2. **General search improvement: #33, #36, plus vocabulary #38** (after D-14). Not shown superior until it improves unseen queries.
3. **Resource Intelligence**: no PR; design not located (D-15). Blocks nothing.
Kept separate on purpose: the trades vocabulary test (#38) is **not** the electrician transportation case.

## Exact integration instructions (desk and Otis; no step deploys)
Prerequisites: a clean clone, `git fetch origin '+refs/heads/claude/*:refs/remotes/origin/claude/*'`.
1. **Simulate first (no branch, no push):** `node tools/pr_stack_check.mjs --export /tmp/sim` (run from the recovery-docs branch). Expected: `40/40 PRs merge in this order with no conflict.`
2. **Test the simulated tree:** `cd /tmp/sim && node --test`. Expected (Dec 9 evening, measured, after the crisis corrections): **418 tests, 401 pass, 0 fail, 1 skipped, 16 todo.** In an exported tree (which is not a git checkout) run `git init && git add -A` first, because the scanner and CI read git's file list. Evidence: `docs/evidence_merged_tree_40_tap.txt`. Skipped test needs `BRH_MASTERS_DIR`. The 16 todo are 8 unresolved deployed-gate defects counted twice (#35 and #37): they are open defects, **not passes**. Any `fail` stops the process.
3. **Merge as merge commits, not squash**, in the order of `docs/PR_MERGE_SEQUENCE.md` (squash changes a base's hash and breaks every PR stacked on it). After each merge re-target the next PR's base to main. Mark each PR ready only when its turn comes.
4. **Production-equivalent check** (needs D-1, D-2): `node tools/predeploy_check.mjs <staging-tree> --county broome --live <deployed-tree>`; repeat for tioga and jefferson. A last line saying "NOT a full pre-deploy check" means `--live` was missing: not a pass.
5. **Preview only:** the desk's deploy script to a preview branch. Production waits for Dan.

Independent packages (merge anytime; they do not touch the stack):
- #37 crisis: `git checkout claude/2026-12-09-crisis-safety-patch && node --test`. Expected **31 tests: 23 pass, 0 fail, 8 todo** (the 8 are deployed-gate defects). The per-sentence reconciliation is `docs/CRISIS_RECONCILIATION.md`.
- #38 trades: `node --test tests/trade_vocabulary.test.mjs`. Expected **9 pass**.
- #39 security: `node --test tests/security_scan.test.mjs` (expected **7 pass** in `security_scan.test.mjs`; the whole branch has 12) and `node security/scan.mjs` (expected `clean`).

## Test commands by area
| Area | Command | Expected |
|---|---|---|
| Whole merged tree | `node --test` in the exported tree | 418 / 401 pass / 0 fail / 1 skipped / 16 todo |
| Crisis grading return | `node tools/crisis_grade_diff.mjs <filled sheets>` | lists UNDER (patch below grader) then OVER; writes `out/crisis_grade_diff.csv` |
| Search evaluator | `node tools/search_eval.mjs --help` on the #36 tree | five separate scores, never blended; `--sealed` prints aggregate only |
| Pre-deploy | see step 4 | PASS and no "NOT a full pre-deploy check" |

## Rollback
Nothing is deployed, so there is nothing to undo on a site today.
- **Before merge:** close or leave the draft PR; main is untouched.
- **After a merge into main:** `git revert -m 1 <merge commit>` for that PR (merge commits make this one command), push through a PR, never force-push.
- **After a preview deploy:** redeploy the previous preview build; production was never touched.
- **Crisis patch, if ever seated live:** keep the byte-identical copy of the live `urgent66.js`; restoring it removes the patch. Quick Exit, 988/911/741741 and `brh_mylist` are outside the module by test.

## Open dependencies and rulings (unchanged, desk-owned)
D-1/D-2 deployed and staging tree exports; D-3 phase20 index and `phase20-search.js`; D-4 Worker source; D-5 D1 findings export; D-7 Tioga/Jefferson `urgent66.js`; D-9 six crisis rulings; D-12 independent Worker validation; D-14 Frank's library and sealed set; D-15 Resource Intelligence design and the electrician transportation case; D-16 trade vocabulary seating (Otis). Q-23/Q-24/Q-27 are Dan's.

## Not proven
Nothing was run on a production-equivalent tree, against live sites or the live Worker. Test counts are from synthetic fixtures and the Dec 9 Broome master. The scanner (#39) was run on main plus its own branch, not on the merged tree. No result here has been independently graded.
