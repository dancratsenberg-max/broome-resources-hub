#!/usr/bin/env node
// Simulate merging the stacked draft PRs in order, entirely inside git objects (no branch, no checkout, no push, no merge into main).
// Usage: node tools/pr_stack_check.mjs [--stack docs/pr_stack.json] [--base origin/main] [--export <empty-dir>] [--remote origin]
//  Walks the stack with `git merge-tree --write-tree`, reports the first conflict (file names), prints the final tree id.
//  --export writes the final simulated tree to an EMPTY directory so the real checks can run on it:
//      node --test   (inside it)   and   node tools/predeploy_check.mjs <that tree's site dir> --live <live tree>
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const a = {}; const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const remote = a.remote || 'origin';
const stack = JSON.parse(fs.readFileSync(a.stack || 'docs/pr_stack.json', 'utf8'));
const ref = h => (a.local ? h : `${remote}/${h}`);
let cur = git('rev-parse', a.base || `${remote}/main`), ok = 0;
for (const pr of stack) {
  let head; try { head = git('rev-parse', ref(pr.head)); } catch { console.log(`#${pr.n} ${pr.head}: branch not found, stopping`); process.exit(1); }
  const r = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', cur, head], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) { console.log(`CONFLICT at #${pr.n} (${pr.head}):\n${r.stdout.split('\n').slice(1, 12).join('\n')}`); process.exit(1); }
  const tree = r.stdout.split('\n')[0];
  cur = git('commit-tree', tree, '-p', cur, '-p', head, '-m', `sim #${pr.n}`); ok++;
  console.log(`#${String(pr.n).padEnd(3)} clean   ${pr.title}`);
}
const tree = git('rev-parse', `${cur}^{tree}`);
console.log(`\n${ok}/${stack.length} PRs merge in this order with no conflict. Final tree ${tree}`);
if (a.export) {
  if (fs.existsSync(a.export) && fs.readdirSync(a.export).length) { console.error('--export directory must be empty'); process.exit(2); }
  fs.mkdirSync(a.export, { recursive: true });
  const tar = spawnSync('sh', ['-c', `git archive ${tree} | tar -x -C ${JSON.stringify(path.resolve(a.export))}`], { encoding: 'utf8' });
  if (tar.status !== 0) { console.error(tar.stderr); process.exit(2); }
  console.log(`exported to ${a.export}`);
}
