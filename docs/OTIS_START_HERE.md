> **Dec 9 evening: read `docs/OTIS_WORK_ORDER.md` first.** It lists the three resident-facing changes (#37, #38, #18), exact files, commands and acceptance tests. This page is the setup.

# Otis: start here (one page; read this, skip the rest of Vinny's session)
Dec 9 2026. We are moving from development to **website integration**. Nothing below deploys. Dan decides production; Deeds merges.

## The situation in five lines
- 40 draft PRs (#1-#40) on `dancratsenberg-max/broome-resources-hub`, none merged. #40 is the CI job, built on the security package (#39).
- They are **stacked** (each builds on the one before). Merge as merge commits, never squash.
- Three independent tracks: crisis (#37, corrected Dec 9 evening against Sally's grading and Johnny's rules; the desk rules on the judgment calls in `docs/CRISIS_RECONCILIATION.md`; Sally's 20-sentence addendum still to grade), search (#33, #36, trades #38, waiting on Frank's library and your seating), security (#39).
- Your own file: `search-plus.js`. The trade vocabulary in #38 (`search/trade_vocabulary.cjs`, `expand(sentence)` returns `terms`) is for you to seat; the electric-bill guard must stay.
- Protected, never touched: resource ids, source links, Quick Exit, 988 / 911 / 741741, `brh_mylist`, `urgent66.js` and root scripts.

## Do these in order (each step is a safe stopping point)
1. **Fresh clean clone** of the repo, then `git fetch origin '+refs/heads/claude/*:refs/remotes/origin/claude/*'`.
2. **Get the tools** from the recovery-docs branch: `git show origin/claude/2026-12-09-recovery-docs:tools/otis_preview_build.sh > /tmp/opb.sh` and the same for `otis_separate_build.sh`; `chmod +x`.
3. **Stage A, the clean chain:** `/tmp/opb.sh --through 10` then `node --test`. Expect **113 tests, 112 pass, 0 fail, 1 skipped**.
4. **Stage B, the separated ready set:** from a fresh checkout of main, `/tmp/osb.sh` then `node --test`. Expect **22 applied, 3 did not (#21, #27, #28), 188 tests, 188 pass, 0 fail**.
5. **Whole stack, for comparison:** `/tmp/opb.sh` then `node --test`. Expect **418 tests, 401 pass, 0 fail, 1 skipped, 16 todo** (the 16 todo are 8 known crisis-gate defects counted twice; they are open defects, not passes).
6. Save each TAP output. Anything different from the expected numbers: report the difference to the desk; do not adjust the numbers.
7. Seat the vocabulary module in `search-plus.js` on a **preview** only, then run the search evaluator trades section (`node tools/search_eval.mjs`, from the #36 tree). Expect trades up and the other four scores unchanged.

## What waits on someone else (do not block on it)
| Waiting for | Unlocks |
|---|---|
| Sally's grading, then the desk's six rulings | seating the crisis patch on a preview (preview only) |
| Desk grades #11, #18, #24 | #21 (needs #11) and the rest of the stack |
| Frank's 100+ library and sealed set | calling the combined search better than the current one |
| Deployed and staging tree exports (D-1, D-2) | the real pre-deploy check with `--live` |

## If something breaks
- Conflict or failure: stop, keep the output, report PR number and file to the desk. Never resolve a conflict yourself; never force-push.
- Undo a local preview: `git checkout main && git branch -D preview/<name>`. After any real merge: `git revert -m 1 <merge commit>` through a PR.

## Where things are
Repo docs: `docs/INTEGRATION_MANIFEST.md` (every PR, one class each), `docs/SEPARATION_ANALYSIS.md`, `docs/SUPERSEDED_PRS.md` (do not merge twice), `docs/OTIS_INTEGRATION_PACKAGE.md`, `docs/RESTART_CHECKPOINT.md`. Drive folder "Vinny" and the Otis folder hold labelled copies.
