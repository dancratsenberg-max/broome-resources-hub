# Can the ready PRs be separated from the seven non-ready ones?
**Short answer: yes, with three small exceptions.** Measured Dec 9 by applying each PR's own diff (three-dot) onto current main, skipping the PRs not wanted. Reproduce with `tools/otis_separate_build.sh`.

## Result
| Step | Applied | Tests |
|---|---|---|
| The 25 ready PRs only (no #4, #11, #18, #24, #25, #29, #31) | **22 of 25** | **188 tests, 188 pass, 0 fail, 0 skipped, 0 todo** |
| Then #11, #21, #25, #27 added | all applied | 256 tests, 256 pass, 0 fail |
| Then #28, #18, #24, #4, #29, #31 added | all applied | 329 tests, 328 pass, 0 fail, 1 skipped |

## The only real dependencies found
| PR | Needs | Why | What to do |
|---|---|---|---|
| **#21** (id-prefix table) | **#11** (outside-candidates trigger) | Both edit `pipeline/7_enrich.mjs`; #21 conflicts without #11. | Merge #11 (desk grades it) before #21; or the desk resolves the one-file conflict by hand. |
| **#27, #28** (feature-check fixes) | **#25** (feature check) | They patch files #25 creates. | Merge #25, #27, #28 as one unit (already in `docs/SUPERSEDED_PRS.md`). |
| every PR that appends to `docs/QUESTIONS.md` | nothing (a doc) | One shared running list: each PR edits the end, so any subset conflicts. | Exclude it from the PR diffs (the script does) and have the desk take the single latest `docs/QUESTIONS.md` from the stack tip once. |
Nothing else in the ready set depends on the seven non-ready PRs. In particular **#4, #18, #24, #29 and #31 are not needed by any ready PR**; they apply cleanly later on top of the separated tree.

## Functionality and duplication
- **Nothing is lost**: the 22 separated PRs carry the same changes as in the stack; skipped PRs add only their own files.
- **No superseded code enters**: #4's old count constants, #25's unfixed checker and #33's v1 evaluator are all outside the separated set. #4 and #30 can still be reconciled later: apply #30, not #4, if the old counts are not wanted (not tested in this pass).
- **Trap**: #26 is based on an OLDER main than today's (main gained the site-watcher workflow after #26 branched). Comparing #26 with a two-dot diff against current main wrongly shows the workflow as deleted. Always judge by the three-dot diff or by merge-tree; a real merge commit is fine.

## What separation costs
The separated tree is built from **re-applied diffs, new commits**, not merge commits of the PR heads. That is fine for a preview and for proving the dependency picture. To land it for real you have two choices, both the desk's: (a) merge the stack in order, which needs the seven non-ready PRs to be accepted or deferred (they still sit in the history); or (b) cut new branches from the separated tree and open new PRs, which orphans the 39 existing ones. I recommend (a) in stages A, B below, because it keeps the PR record intact and the dependency pain is only #21 and #27/#28.

## Recommended staging (no deployment in any stage)
- **Stage A:** `tools/otis_preview_build.sh --through 10` (#1 to #10): 113 tests pass, 0 fail.
- **Stage B (separated, independent of the desk's gradings):** `tools/otis_separate_build.sh`: 22 of 25 ready PRs, 188 tests pass.
- **Stage C (after the desk grades #11):** add #11 and #21. **Stage D:** #25, #27, #28 as a unit. **Stage E:** #18, #24, then #29, #31 when D-1/D-2 exist.
