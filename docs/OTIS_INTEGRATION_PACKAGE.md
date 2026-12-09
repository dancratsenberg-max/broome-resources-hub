# Otis: executable integration package (preview only, no deployment)
Prepared Dec 9 2026 by Vinny. Nothing in this package merges into main, pushes, or touches a live site. Dan keeps production decisions; Deeds does any real merge.

## The one fact that shapes everything
25 PRs are classed **ready**, but the PRs are **stacked**: a ready PR cannot be merged without its base. `node tools/integration_plan.mjs` computes the closure: **32 PRs** are needed to carry the 25 ready ones, because 7 non-ready PRs sit underneath them: **#4** (superseded by #30), **#11** and **#18** and **#24** (desk grades), **#25** (unit with #27/#28), **#29** and **#31** (need live trees to give a real result). Skipping them is impossible; deferring everything above them is the only alternative.

## Stages (each is a stopping point; each was run)
| Stage | Command | PRs | Measured result (Dec 9) |
|---|---|---|---|
| A. Clean ready chain | `tools/otis_preview_build.sh --through 10` | #1 to #10 (includes #4 as a unit) | 113 tests, 112 pass, 0 fail, 1 skipped, 0 todo |
| B. Whole stack (everything) | `tools/otis_preview_build.sh` | all 39 | 403 tests, 386 pass, 0 fail, 1 skipped, 16 todo |
Stage A is the largest prefix with no PR needing a desk grade (#11 is next and needs one). Stage B is for comparison with the desk's tree. Anything between A and B requires the desk's grading of #11, #18, #24 first. The 16 todo are the 8 crisis-gate defects counted twice (see `docs/SUPERSEDED_PRS.md`); the skipped test needs `BRH_MASTERS_DIR`.

## Exact steps
1. Fresh clean clone of `dancratsenberg-max/broome-resources-hub`. Do not use a clone with local edits.
2. `git fetch origin '+refs/heads/claude/*:refs/remotes/origin/claude/*'`
3. Get the builder: `git show origin/claude/2026-12-09-recovery-docs:tools/otis_preview_build.sh > /tmp/otis_preview_build.sh && chmod +x /tmp/otis_preview_build.sh`, then run it from the clean clone: `/tmp/otis_preview_build.sh --through 10`. It reads the stack list and classes from that branch itself.
4. The script builds the **local** branch `preview/<date>-integration` with merge commits (never squash), stops at the first conflict, and never pushes.
5. `node --test`. Required: 0 fail. Compare to the table above; save the TAP output.
6. Independent packages are separate and can be tested any time: crisis (#37), trades (#38), security (#39); commands are in `docs/INTEGRATION_MANIFEST.md`.
7. Seat nothing on a site from this package. The preview deploy is the desk's script, to a preview branch, never production.

## Expected results and what a failure means
- Any conflict message: stop; do not resolve; report PR number to the desk (the simulation had none).
- `fail` greater than 0: stop; keep the TAP output; report which test.
- Skipped 1 and todo 0 (stage A) or 16 (stage B): normal.
- Counts that differ from the table: report the difference, do not adjust the table.

## Rollback
The preview is a local branch: `git checkout main && git branch -D preview/<date>-integration`. Nothing remote changed. After a real merge by the desk: `git revert -m 1 <merge commit>` per PR, through a PR.

## Not covered
Real-tree validation (D-1, D-2), the Worker (D-4, D-5, D-12) and Sally's grading are not part of this package and do not block it.
