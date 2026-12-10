// Build the masters manifest: per-county counts and the full id list, plus the org counts 1_group gives.
// Usage: node tools/make_manifest.mjs <dir with the three master CSVs> <out.json>
// Reads masters, never writes them. The desk verifies the manifest against its own masters (sha256 recorded below).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { COUNTIES, findMasters, readMaster, titleOrgCounts } from '../tests/preflight_lib.mjs';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) { console.error('usage: node tools/make_manifest.mjs <masters dir> <out.json>'); process.exit(1); }
const files = findMasters(dir), ids = {}, counts = {}, sources = {};
let total = 0; const rowsBy = {};
for (const c of COUNTIES) {
  const rows = readMaster(files[c]); rowsBy[c] = rows; ids[c] = rows.map(r => r.id); counts[c] = rows.length; total += rows.length;
  sources[c] = { file: path.basename(files[c]), sha256: crypto.createHash('sha256').update(fs.readFileSync(files[c])).digest('hex') };
}
// org counts: run the pipeline's own 1_group on temp copies (the masters are never touched)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brh-manifest-')); fs.mkdirSync(path.join(tmp, 'data'));
for (const c of COUNTIES) fs.copyFileSync(files[c], path.join(tmp, c.toLowerCase() + '_master.csv'));
const here = path.dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [path.join(here, '..', 'pipeline', '1_group.mjs'), ...COUNTIES.map(c => c.toLowerCase() + '_master.csv')], { cwd: tmp, encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
const orgs = JSON.parse(fs.readFileSync(path.join(tmp, 'data', 'orgs.json'), 'utf8'));
const orgCounts = { total: orgs.length }; for (const c of COUNTIES) orgCounts[c] = orgs.filter(o => o.county === c).length;
fs.writeFileSync(out, JSON.stringify({ schema: 1, pipeline: 'v2.2.5p-Dec6', note: 'orgs = 1_group merged organizations; org_titles = distinct listing titles (trimmed, case-insensitive), the desk unique-organizations figure. Derived from the desk masters. Ids are permanent (R-5). Never edit by hand; regenerate and have the desk verify.', sources, counts: { ...counts, total }, orgs: orgCounts, org_titles: titleOrgCounts(rowsBy), ids }));
const tc = titleOrgCounts(rowsBy);
console.log(`manifest: ${total} listings (${COUNTIES.map(c => c + ' ' + counts[c]).join(', ')}); ${tc.total} distinct listing titles (${COUNTIES.map(c => c + ' ' + tc[c]).join(', ')}); 1_group merge -> ${orgCounts.total} orgs (${COUNTIES.map(c => c + ' ' + orgCounts[c]).join(', ')})`);
