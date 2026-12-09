# CI job (tests plus security scanner)
Branch `claude/2026-12-09-ci-job`, stacked on the security package (#39) because it runs that scanner. Draft PR; not enabled anywhere until the desk merges it.

**What it does.** On each pull request and each push to `claude/**`: runs `node --test`, then `node security/scan.mjs`, then fails if (a) any test fails, (b) the scanner finds anything, (c) the test count is below `ci/min_tests.json`, or (d) the summary cannot be read (fails closed). Todo and skipped are printed separately and are never counted as passes.
**Zero dependencies.** No npm install, no marketplace actions (a test forbids `uses:`), no secrets, read-only token (`contents: read`). The commit is fetched with plain git.
**Run it yourself.** `node ci/run.mjs` (same script as CI). Output: `out/ci_tap.txt` holds the TAP.
**Measured.** 15 tests, 15 pass; a planted SSN-shaped value makes it exit 1 and the value is not printed. **The GitHub Actions workflow itself has not run** (it only runs once the PR exists on GitHub with Actions enabled); expect to check the first run's log.
**Floor.** `ci/min_tests.json` is 15 on this branch. When stacked on the full merge the real count is far higher (403+ on the preview); the desk raises the floor to the accepted number at merge time. Never lower it to make a run pass.
**Branch protection.** After this is merged and has run once, require the `test` check (see `docs/BRANCH_PROTECTION_RECOMMENDATIONS.md`).
**Rollback.** Delete `.github/workflows/ci.yml` (or close the PR). Nothing else depends on it.
