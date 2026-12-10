#!/usr/bin/env node
// Pre-deploy feature check. READ-ONLY on the tree it inspects. Exit 0 only when every applicable feature passes.
// Usage: node tools/feature_check.mjs <build-tree> [--county broome|tioga|jefferson] [--live <live-tree>] [--json]
//        [--mylist-baseline <file>] [--min-my-town N (default 18)] [--new-build] [--approved-redesign] [--tags-file <path in tree>]
// --live adds the overlay-rule checks from docs/MERGE_RUNBOOK.md (root scripts byte-identical, index.html insertions before the last </body>).
// This tool verifies. It never deploys, copies, or edits anything.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runFeatureCheck, loadMylistWriters, COUNTIES, DEFAULT_MIN_MY_TOWN } from './feature_check_lib.mjs';

const args = process.argv.slice(2), flags = {}, pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--json') flags.json = true;
  else if (args[i] === '--new-build') flags.newBuild = true;
  else if (args[i] === '--approved-redesign') flags.approvedRedesign = true;
  else if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i];
  else pos.push(args[i]);
}
const usage = () => { console.error('usage: node tools/feature_check.mjs <build-tree> [--county broome|tioga|jefferson] [--live <live-tree>] [--json] [--mylist-baseline <file>] [--min-my-town N (default 18)] [--new-build] [--approved-redesign] [--tags-file <path>]'); process.exit(2); };
if (pos.length !== 1) usage();
const dir = path.resolve(pos[0]);
if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { console.error(`not a directory: ${dir}`); process.exit(2); }
const county = flags.county || 'broome';
if (!COUNTIES.includes(county)) { console.error(`unknown county "${county}"`); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url));
const baseline = flags['mylist-baseline'] || path.join(here, '..', 'tests', 'fixtures', 'bundle_protected_baseline.json');
if (!fs.existsSync(baseline)) { console.error(`brh_mylist baseline not found: ${baseline} (pass --mylist-baseline)`); process.exit(2); }
const liveDir = flags.live ? path.resolve(flags.live) : null;
if (liveDir && !fs.existsSync(liveDir)) { console.error(`live tree not found: ${liveDir}`); process.exit(2); }

const r = runFeatureCheck(dir, { county, mylistWriters: loadMylistWriters(baseline), minMyTown: Number(flags['min-my-town'] || DEFAULT_MIN_MY_TOWN), newBuild: !!flags.newBuild, approvedRedesign: !!flags.approvedRedesign, tagsFile: flags['tags-file'] || null, liveDir });
if (flags.json) console.log(JSON.stringify(r, null, 2));
else {
  console.log(`Feature check: ${dir}  county=${county}${liveDir ? `  live=${liveDir}` : '  (overlay checks NOT run: no --live)'}`);
  for (const x of [...r.results, ...r.overlay]) { console.log(`${x.status.padEnd(14)} ${x.label}${x.note ? `  — ${x.note}` : ''}`); for (const w of x.warnings || []) console.log(`${''.padEnd(14)} ! ${w}`); }
  console.log(r.passed ? `\nRESULT: PASS (every applicable marker present${r.warnings.length ? `; ${r.warnings.length} warning(s), see ! lines` : ''}). Markers only: the desk's render check is a separate step.` : `\nRESULT: FAIL — missing/failed: ${r.failed.join(' | ')}`);
}
process.exit(r.passed ? 0 : 1);
