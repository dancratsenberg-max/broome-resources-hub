# PR merge sequence (31 stacked draft PRs) — prepared, tested by simulation, NOT merged
Vinny, Dec 9 2026. Nothing here merges into main or deploys. Merging is the desk's, on Dan's authorization.

## Order
`main <- #1 <- #2 <- ... <- #24 <- #25 <- #27 <- #28 <- {#29, #30} ; #31 (based on #29's branch) ; #26 (README, based on main)`.
Merge **in this order, as merge commits (not squash)**: squashing a base changes its hash and breaks every PR stacked on it. After each merge, re-target the next PR's base to `main` (GitHub does this when the base branch is deleted after merge; keep the branches until the stack is through).
Machine-readable list: `docs/pr_stack.json`.

## What was tested (Dec 9) — measured
- `node tools/pr_stack_check.mjs --export <empty-dir>` merges the 31 heads in order inside git objects (no branch, no checkout, no push): **31/31 clean, no conflicts.** Final simulated tree `e58bc164…` (before the Dec 9 follow-up PRs below are added).
- `node --test` on that exported tree: **319 tests, 318 pass, 0 fail, 1 skipped.** The skip needs `BRH_MASTERS_DIR` (all three masters); with it set, the manifest/preflight check runs against the real masters.
- Run on SYNTHETIC fixtures and the Dec 9 Broome master only. **Not run on a production-equivalent tree**, because that tree is desk-local (see `docs/DEPS_FOR_DEEDS.md`).

## When the production-equivalent tree arrives (the full test, desk steps in bold)
1. **Desk exports** the deployed county tree and the merged staging tree.
2. `node tools/pr_stack_check.mjs --export /tmp/sim` then `cd /tmp/sim && node --test` (needs `BRH_MASTERS_DIR` for the skipped test).
3. `node tools/predeploy_check.mjs <staging-tree> --county broome --live <deployed-tree>` (and tioga, jefferson). PASS is required; "NOT a full pre-deploy check" in the last line means `--live` was missing.
4. **Desk reads** the result, then merges the stack in the order above, then runs the deploy script to a preview branch first.

## Dependencies and conflicts between PRs
- #1 foundation, #2/#3 tests, #4 preflight, #5 fence guard are the base everything builds on. #6–#11 are the pipeline fixes, each depends on the one before only through the stack.
- #25 → #27 → #28 → {#29, #30, #31}: the checker tools. #29, #30 and #31 touch different files (verified: pairwise merge-tree clean).
- Open follow-up PRs from Dec 9 (watcher review tool, search evaluator, recovery docs) are listed in the return and base on #31; add them to `docs/pr_stack.json` after the desk has read them.
- Anything touching a protected id, source link, Quick Exit, crisis number or `brh_mylist` is rejected by the fence tests in the stack itself.

## Usable now without merging
`tools/feature_check.mjs`, `tools/predeploy_check.mjs` (#31), `tools/card_match.mjs`, `tools/misspell_pass.mjs`, `tools/patch_vocab_check.mjs`, `tools/shelf_count_diff.mjs`, `tools/make_manifest.mjs` — check out the PR head, run, read the output. None writes outside `out/`.
