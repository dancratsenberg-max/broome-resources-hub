# Superseded or duplicated PRs: do not incorporate twice
Verified Dec 9 against the branches (file overlap and content compared). Rule for all four: **merge them in stack order as the manifest says; never cherry-pick, never "take the newer one only", never squash**, because other PRs are stacked on them.

| PR | Overlaps with | What is duplicated | What to do | What NOT to do | Check afterwards |
|---|---|---|---|---|---|
| **#4** preflight | **#30** | Both edit `manifest/masters_manifest.json` and `tests/preflight.test.mjs`. #4 carries the old 36,316 / 33,838 constants; #30 records 37,668 and relabels two org figures. | Merge #4, then #30 later in the stack. The #30 numbers are the live record. | Do not stop after #4 and run preflight against it: it checks the old counts and would pass or fail against the wrong record. Do not copy 36,316 from #4 into any new note. | After #30, `node --test tests/preflight.test.mjs` passes against the 37,668 manifest. |
| **#25** feature check | **#27, #28** | #25 ships the checker with defects (renamed situations door marker not accepted; false results on EV capitals, `./` links, variable-key writers). #27 and #28 correct the same feature-check tool (per their titles and stack position). | Treat #25 + #27 + #28 as ONE unit. | Never merge, run or deploy-check with #25 alone: its results are the wrong ones. Never re-apply #27/#28 hunks by hand. | After #28, run the feature check on the merged tree; no "false result" cases from #28's tests. |
| **#33** search evaluator v1 | **#36** | #36 is built on #33 and rewrites the same two files (`tools/search_eval.mjs`, `tests/search_eval.test.mjs`) to v2 (five separate scores, journeys, exclusions, trades). | Merge #33 then #36 (stacked). Use v2 only for any evidence. | Do not quote v1 numbers beside v2 numbers as if comparable; do not keep both evaluators. | `node tools/search_eval.mjs` reports v2 sections; v1 queries still pass. |
| **#35** crisis gate findings | **#37** | Five files are byte-identical in both: `docs/CRISIS_GATE_FINDINGS.md` and four fixtures under `tests/fixtures/crisis/`. Both carry the same 8 `todo` tests for the deployed gate's misses. | Both may merge: identical content joins cleanly (verified: the 39-PR simulation has no conflict). #37 is the safety track and the one that matters. | Do not read "16 todo" as 16 defects: it is **8 defects counted twice**. Do not delete the todos to make the count look better; they leave only when the deployed gate is fixed and graded. | Merged tree: todo = 16, fail = 0. After the gate is fixed, both sets turn into passes together. |

## Two more duplications to keep in view
- The master-count constants appear in #4 (old) and #30 (current) only. Anything else showing 36,316 is stale.
- `docs/CRISIS_GATE_FINDINGS.md` should exist once in the final tree. It does (identical add on both sides).

## Machine check
`node tools/integration_plan.mjs --class "Superseded or duplicated"` lists these four and their bases. `docs/pr_classes.json` holds the classes.
