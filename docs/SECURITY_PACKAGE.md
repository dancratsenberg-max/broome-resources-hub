# Security package (distinct from every other track)
Branch `claude/2026-12-09-security-package`, based on main. Adds `security/scan.mjs`, `tests/security_scan.test.mjs` and this note. No dependencies. Nothing is wired into any site or workflow.

## Why now
Client data isolation, access controls and reliable automated testing matter more as the operation widens beyond three public county sites. This package records what protects the repo today, what is missing, and ships the first missing control.

## What exists today (on the stacked PRs, not main)
| Control | Where | Status |
|---|---|---|
| Fence guard: pipeline may not touch protected files (resource ids, source links, Quick Exit, crisis numbers, `brh_mylist`, `urgent66.js`, root scripts) | `pipeline/fence.mjs` and fence tests (#5, #13, #14) | tested; not in main until merged |
| Master CSVs never committed | standing rule; no automated check before this package | now enforced by `security/scan.mjs` (name rule) |
| Pre-deploy tree integrity and feature check | `tools/predeploy_check.mjs` (#25, #31) | "NOT a full pre-deploy check" without `--live` |
| Draft-PR-only, no pushes to main, no paid APIs, `node:test` only | working discipline | not technically enforced by branch protection that I can see |
| Crisis module may not contain Quick Exit text, crisis numbers or storage access | fence test in #37 | tested |

## What this package adds
`node security/scan.mjs [--staged]` scans tracked and untracked files for private keys, cloud/GitHub/Slack/Anthropic tokens, quoted secret assignments, SSNs and Luhn-valid card numbers, and flags master CSVs, `.env`, `.pem` and key files by name. It never prints a matched value. A line marked `scan-allow:` is skipped (used only on its own test fixtures). Result on current main plus this package: clean. 6 tests pass.

## Companion documents in this package
- `docs/CLIENT_ISOLATION_ARCHITECTURE.md` (proposal) with `security/tenant_guard.mjs` (tested reference, used by nothing live)
- `docs/BRANCH_PROTECTION_RECOMMENDATIONS.md` (advice only)

## Gaps I am NOT closing (stated plainly)
1. **Branch protection and required reviews**: GitHub settings are Dan's; I cannot see or change them. Recommended: protect main, require a PR, forbid force-push.
2. **Client data isolation**: the repo contains no multi-client data model. Before any second client's data is stored, there needs to be a design (separate storage per client, no shared D1 table without a client key, Worker auth). That design does not exist yet.
3. **Worker access control** (`hub-site-watcher` + D1): source not provided (D-4), so not reviewed.
4. **Secrets in Drive and Notion**: not scanned; outside the repo.
5. **Scanner limits**: pattern based; it misses unusual secret formats and any personal data that does not look like an SSN or card. It is a tripwire, not an audit.
6. **Not wired into CI or a git hook.** Suggested, not done: run `node security/scan.mjs --staged` in a pre-commit hook; add to the pre-deploy check once #31 is merged.

## Reliable automated testing
Report passes, todo and skipped separately; save TAP output as evidence; never count an unresolved `todo` as a pass; run `node --test` (auto-discovery, not a directory path). Merged-tree baseline: 382 tests, 365 pass, 0 fail, 1 skipped, 16 todo.

## Rollback
Nothing deployed. Before merge: close the draft PR. After merge: `git revert -m 1 <merge commit>`.
