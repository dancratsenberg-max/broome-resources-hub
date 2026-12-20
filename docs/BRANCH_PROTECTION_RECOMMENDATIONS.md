# Branch protection recommendations (advice only; no account setting was changed or inspected)
I cannot see or change GitHub settings. These are for Dan, the owner of `dancratsenberg-max/broome-resources-hub`. Availability of some rules on a **private** repository depends on the GitHub plan; Dan should confirm in Settings what his plan allows before relying on any of them.

## Recommended rules for `main`
1. **Require a pull request before merging** (no direct pushes to main, including by admins if the plan allows "include administrators").
2. **Block force-pushes and deletion** of `main`.
3. **Require status checks to pass**: once a CI job exists, require it. Today none exists; see item below.
4. **Require linear-or-merge-commit policy to match the stack**: allow **merge commits** and disable squash and rebase merging for these stacked PRs (squash breaks every PR stacked on it). Re-enable squash later, once the stack is gone, only if Dan wants it.
5. **Require one approving review** that is not the author. Deeds or Dan reviews; Vinny never approves or merges his own work.
6. **Require conversation resolution** before merging.
7. **Restrict who can push or merge** to Dan and the desk. Crew worker credentials (including mine) should be able to open PRs and push `claude/*` branches only.
8. **Protect the `claude/*` pattern lightly**: no force-push, deletion allowed only by the desk (stacked PRs depend on branch names).
9. **Dismiss stale approvals** when new commits are pushed, so approval of a diff means that diff.

## Settings outside branch protection
- Turn on **secret scanning and push protection** if the plan offers them for private repos; keep `node security/scan.mjs --staged` as a local backstop.
- **Two-factor authentication** for every account with write access.
- **Code owners** file naming the desk for `pipeline/`, `safety/`, `security/`, and the crisis and fence tests, so a change to a protected area always asks the desk.
- Review **deploy keys, Actions secrets and connected apps**; remove anything unused. Cloudflare Pages production deploys should stay manual, from the desk.
- Fine-grained, short-lived tokens for any automation; none with admin scope.

## CI job to require (proposal, not built)
A single job: `node --test` plus `node security/scan.mjs`. Fail on any `fail`, on any scanner finding, and on a test count lower than the last accepted count. It uses Node built-ins only (no new dependency).

## What this does not fix
Branch protection does not stop a bad merge approved by a person, a leaked secret in Drive or Notion, or anything outside the repo. It also does nothing about client data (see `docs/CLIENT_ISOLATION_ARCHITECTURE.md`).

## Order of adoption
(a) PR required and force-push blocked, (b) merge commits only, (c) one review, (d) code owners, (e) CI required once built. Steps (a) to (c) cost nothing and can be done in minutes by Dan.
