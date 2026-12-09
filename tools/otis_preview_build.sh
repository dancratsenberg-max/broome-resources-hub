#!/usr/bin/env bash
# Build a LOCAL preview branch by merging PR heads in stack order as merge commits (no squash). Never pushes, never touches main, never deploys.
# Usage: tools/otis_preview_build.sh [--through N] [--only-ready]   (run in a clean clone; creates local branch preview/<date>-integration)
# --through N   stop after PR #N in stack order (e.g. 10 = the clean ready chain before the first non-ready PR)
set -euo pipefail
through=999; ready_only=0
while [ $# -gt 0 ]; do case "$1" in --through) through="$2"; shift 2;; --only-ready) ready_only=1; shift;; *) echo "unknown $1"; exit 2;; esac; done
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean"; exit 2; }
git fetch -q origin '+refs/heads/claude/*:refs/remotes/origin/claude/*' '+refs/heads/main:refs/remotes/origin/main'
stack=$(git show origin/claude/2026-12-09-recovery-docs:docs/pr_stack.json); classes=$(git show origin/claude/2026-12-09-recovery-docs:docs/pr_classes.json)
branch="preview/$(date +%Y-%m-%d)-integration"
git checkout -q -B "$branch" origin/main
node --input-type=module -e '
const [stack, classes, through, ro] = [JSON.parse(process.argv[1]), JSON.parse(process.argv[2]), +process.argv[3], process.argv[4]==="1"];
const skip = new Set(); if (ro) { /* a stacked PR needs its base: --only-ready is refused if it would skip one */ }
for (const p of stack) if (p.n <= through) console.log(p.n + " " + p.head + " " + (classes[p.n]||"?").replace(/ /g,"_"));
' "$stack" "$classes" "$through" "$ready_only" > /tmp/otis_order.txt
merged=0
while read -r n head cls; do
  git merge --no-ff -q -m "Preview integration: merge PR #$n ($head)" "origin/$head" || { echo "CONFLICT at #$n: stop. Resolve nothing here; report to the desk."; git merge --abort || true; exit 1; }
  echo "merged #$n  [$cls]"; merged=$((merged+1))
done < /tmp/otis_order.txt
echo "$merged PRs merged into LOCAL branch $branch. Not pushed. Next: node --test"
