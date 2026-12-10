#!/usr/bin/env bash
# Build a LOCAL tree from main plus each wanted PR's OWN diff (three-dot, so a PR is judged only by what it changes), skipping PRs you do not want.
# Answers: "can the ready PRs go in without the non-ready ones underneath?" Never pushes, never touches main, never deploys.
# Usage: tools/otis_separate_build.sh [--all | --ready] [--also N,N,...]     (default --ready = class "Ready for integration")
# docs/QUESTIONS.md is excluded from every diff: it is one shared running list that every PR appends to, so it conflicts everywhere and carries no code.
set -uo pipefail
mode=ready; also=""
while [ $# -gt 0 ]; do case "$1" in --all) mode=all; shift;; --ready) mode=ready; shift;; --also) also="$2"; shift 2;; *) echo "unknown $1"; exit 2;; esac; done
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean"; exit 2; }
git fetch -q origin '+refs/heads/claude/*:refs/remotes/origin/claude/*' '+refs/heads/main:refs/remotes/origin/main'
R=origin/claude/2026-12-09-recovery-docs
git show $R:docs/pr_stack.json > /tmp/sep_stack.json; git show $R:docs/pr_classes.json > /tmp/sep_classes.json
branch="preview/$(date +%Y-%m-%d)-separated"; git checkout -q -B "$branch" origin/main
node --input-type=module -e '
import fs from "node:fs"; const s=JSON.parse(fs.readFileSync("/tmp/sep_stack.json")), c=JSON.parse(fs.readFileSync("/tmp/sep_classes.json"));
const also=new Set(process.argv[2].split(",").filter(Boolean).map(Number)), all=process.argv[1]==="all";
for (const p of s) if (all || also.has(p.n) || c[p.n]==="Ready for integration") console.log(p.n, p.head, p.base);' "$mode" "$also" > /tmp/sep_list.txt
ok=0; bad=0
while read -r n head base; do
  bref=$([ "$base" = main ] && echo origin/main || echo "origin/$base")
  git diff "$bref...origin/$head" -- . ':!docs/QUESTIONS.md' > /tmp/sep_p.diff
  if git apply --3way --index /tmp/sep_p.diff 2>/tmp/sep_err.txt; then git commit -q --allow-empty -m "separated: PR #$n"; echo "applied #$n"; ok=$((ok+1));
  else echo "DOES NOT APPLY #$n: $(grep -E 'conflict|does not exist' /tmp/sep_err.txt | head -2 | tr '\n' ' ' | cut -c1-200)"; git reset -q --hard; bad=$((bad+1)); fi
done < /tmp/sep_list.txt
echo "$ok applied, $bad did not. LOCAL branch $branch. Not pushed. Next: node --test"
