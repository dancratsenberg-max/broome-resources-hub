#!/usr/bin/env node
// ONE pre-deploy check for a real site build. READ-ONLY. Exit 0 only when no check FAILs.
// Runs: (1) the desk's feature signatures + overlay rules (feature_check_lib), (2) tree integrity (tree_integrity_lib).
// Usage: node tools/predeploy_check.mjs <build-tree> [--county broome|tioga|jefferson] [--live <live-tree>] [--new-build] [--json]
// Without --live the overlay and service-worker checks are NOT run and the result says so; that is not a full pre-deploy check.
// Masters/manifest counts are checked separately by tests/preflight.test.mjs (needs BRH_MASTERS_DIR); this tool never touches masters.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runFeatureCheck, loadMylistWriters, COUNTIES, DEFAULT_MIN_MY_TOWN } from './feature_check_lib.mjs';
import { checkTree } from './tree_integrity_lib.mjs';

const args = process.argv.slice(2), flags = {}, pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--json') flags.json = true;
  else if (args[i] === '--new-build') flags.newBuild = true;
  else if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i];
  else pos.push(args[i]);
}
const die = (m) => { console.error(m); process.exit(2); };
if (pos.length !== 1) die('usage: node tools/predeploy_check.mjs <build-tree> [--county broome|tioga|jefferson] [--live <live-tree>] [--new-build] [--json]');
const dir = path.resolve(pos[0]);
if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) die(`not a directory: ${dir}`);
const county = flags.county || 'broome';
if (!COUNTIES.includes(county)) die(`unknown county "${county}"`);
const liveDir = flags.live ? path.resolve(flags.live) : null;
if (liveDir && !fs.existsSync(liveDir)) die(`live tree not found: ${liveDir}`);
const here = path.dirname(fileURLToPath(import.meta.url));
const baseline = path.join(here, '..', 'tests', 'fixtures', 'bundle_protected_baseline.json');

const feat = runFeatureCheck(dir, { county, mylistWriters: loadMylistWriters(baseline), minMyTown: DEFAULT_MIN_MY_TOWN, liveDir, newBuild: !!flags.newBuild });
const integ = checkTree(dir, { liveDir });
const rows = [
  ...[...feat.results, ...feat.overlay].map((x) => ({ group: 'feature', id: x.key || x.label, label: x.label, status: x.status === 'NOT_APPLICABLE' ? 'N/A' : x.status, note: x.note || '' })),
  ...integ.map((x) => ({ group: 'integrity', id: x.id, label: x.label, status: x.status, note: x.note, items: x.items, itemCount: x.itemCount })),
];
const fails = rows.filter((r) => r.status === 'FAIL');
const out = { tree: dir, county, live: liveDir, overlayRun: !!liveDir, passed: fails.length === 0, failCount: fails.length, rows };
if (flags.json) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`Pre-deploy check: ${dir}  county=${county}${liveDir ? `  live=${liveDir}` : '  (overlay + service-worker checks NOT run: no --live)'}`);
  for (const r of rows) { console.log(`${r.status.padEnd(5)} [${r.group}] ${r.label}${r.note ? `  — ${r.note}` : ''}`); for (const it of r.items || []) console.log(`        ${it}`); if ((r.itemCount || 0) > (r.items || []).length) console.log(`        ... and ${r.itemCount - r.items.length} more`); }
  console.log(`\nRESULT: ${out.passed ? 'PASS' : `FAIL (${fails.length})`}${liveDir ? '' : ' — NOT a full pre-deploy check (no --live)'}`);
}
process.exit(out.passed ? 0 : 1);
