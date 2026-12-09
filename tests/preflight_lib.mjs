// Preflight logic: compare masters (and the orgs 1_group makes from them) to the manifest. Pure functions + two I/O helpers.
// No dependencies. Returns a list of problems; an empty list means the masters and the grouping reconcile.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './helpers.mjs';

export const COUNTIES = ['Broome', 'Tioga', 'Jefferson'];
const PIPELINE = process.env.BRH_PIPELINE_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pipeline');

// Find the three master CSVs in a directory by county word in the file name ("Broome County — VERIFIED MASTER.csv", "broome_master.csv").
export function findMasters(dir) {
  const names = fs.readdirSync(dir).filter(n => /\.csv$/i.test(n)), out = {};
  for (const c of COUNTIES) {
    const hit = names.filter(n => n.toLowerCase().includes(c.toLowerCase()));
    if (hit.length !== 1) throw new Error(`expected exactly one ${c} master CSV in ${dir}, found ${hit.length}`);
    out[c] = path.join(dir, hit[0]);
  }
  return out;
}
export const readMaster = file => parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));

// Problems with the master ids and counts against the manifest.
export function checkMasters(masterIds, manifest) {
  const p = []; let total = 0;
  for (const c of COUNTIES) {
    const ids = masterIds[c] || [], want = manifest.ids[c] || []; total += ids.length;
    if (ids.length !== manifest.counts[c]) p.push(`${c}: ${ids.length} listings, manifest says ${manifest.counts[c]}`);
    if (ids.some(i => !String(i).trim())) p.push(`${c}: blank id(s)`);
    const seen = new Set(), dup = new Set(); ids.forEach(i => (seen.has(i) ? dup.add(i) : seen.add(i)));
    if (dup.size) p.push(`${c}: duplicate id(s) ${[...dup].slice(0, 5).join(', ')}`);
    const w = new Set(want), missing = want.filter(i => !seen.has(i)), extra = [...seen].filter(i => !w.has(i));
    if (missing.length) p.push(`${c}: ${missing.length} manifest id(s) missing from the master (renumbered or dropped?) e.g. ${missing.slice(0, 5).join(', ')}`);
    if (extra.length) p.push(`${c}: ${extra.length} master id(s) not in the manifest (new listings need a deliberate manifest update) e.g. ${extra.slice(0, 5).join(', ')}`);
  }
  const all = COUNTIES.flatMap(c => masterIds[c] || []);
  if (new Set(all).size !== all.length) p.push('an id appears in more than one county');
  if (total !== manifest.counts.total) p.push(`total ${total} listings, manifest says ${manifest.counts.total}`);
  return p;
}

// Distinct listing titles per county, trimmed and case-insensitive. This is the desk's "unique organizations" figure
// (Dec 9: 35,759). It is NOT the same measurement as 1_group's merged organization count (manifest.orgs).
export function titleOrgCounts(rowsByCounty) {
  const out = { total: 0 };
  for (const c of COUNTIES) { out[c] = new Set((rowsByCounty[c] || []).map(r => String(r.title || '').trim().toLowerCase())).size; out.total += out[c]; }
  return out;
}
export function checkTitles(rowsByCounty, manifest) {
  const p = [], t = titleOrgCounts(rowsByCounty), w = manifest.org_titles;
  if (!w) return ['manifest has no org_titles (distinct listing titles); regenerate it with tools/make_manifest.mjs'];
  if (t.total !== w.total) p.push(`${t.total} distinct listing titles, manifest says ${w.total}`);
  for (const c of COUNTIES) if (t[c] !== w[c]) p.push(`${c}: ${t[c]} distinct listing titles, manifest says ${w[c]}`);
  return p;
}

// Problems with 1_group's output: org counts and "every listing id exactly once".
export function checkOrgs(orgs, masterIds, manifest) {
  const p = [], tot = orgs.length;
  if (tot !== manifest.orgs.total) p.push(`${tot} organizations, manifest says ${manifest.orgs.total}`);
  for (const c of COUNTIES) { const n = orgs.filter(o => o.county === c).length; if (n !== manifest.orgs[c]) p.push(`${c}: ${n} organizations, manifest says ${manifest.orgs[c]}`); }
  const seen = new Map(); for (const o of orgs) for (const i of o.listing_ids) seen.set(i, (seen.get(i) || 0) + 1);
  const all = COUNTIES.flatMap(c => masterIds[c] || []);
  const lost = all.filter(i => !seen.has(i)), twice = [...seen].filter(([, n]) => n > 1).map(([i]) => i), stray = [...seen.keys()].filter(i => !all.includes(i));
  if (lost.length) p.push(`${lost.length} listing id(s) missing from orgs.json e.g. ${lost.slice(0, 5).join(', ')}`);
  if (twice.length) p.push(`${twice.length} listing id(s) in more than one org e.g. ${twice.slice(0, 5).join(', ')}`);
  if (stray.length) p.push(`${stray.length} id(s) in orgs.json that are not in any master e.g. ${stray.slice(0, 5).join(', ')}`);
  return p;
}

// Run the pipeline's own 1_group on temp COPIES of the masters; the originals are never touched.
export function groupMasters(files) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brh-preflight-')); fs.mkdirSync(path.join(tmp, 'data'));
  for (const c of COUNTIES) fs.copyFileSync(files[c], path.join(tmp, c.toLowerCase() + '_master.csv'));
  const r = spawnSync(process.execPath, [path.join(PIPELINE, '1_group.mjs'), ...COUNTIES.map(c => c.toLowerCase() + '_master.csv')], { cwd: tmp, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('1_group failed: ' + r.stderr.split('\n').slice(0, 3).join(' | '));
  return { orgs: JSON.parse(fs.readFileSync(path.join(tmp, 'data', 'orgs.json'), 'utf8')), stdout: r.stdout };
}

// Everything in one call. Returns { problems, summary }.
export function preflight(dir, manifest) {
  const files = findMasters(dir), masterIds = {}, rowsOf = {};
  for (const c of COUNTIES) { rowsOf[c] = readMaster(files[c]); masterIds[c] = rowsOf[c].map(r => r.id); }
  const problems = checkMasters(masterIds, manifest);
  problems.push(...checkTitles(Object.fromEntries(COUNTIES.map(c => [c, rowsOf[c]])), manifest));
  const { orgs, stdout } = groupMasters(files);
  problems.push(...checkOrgs(orgs, masterIds, manifest));
  const total = COUNTIES.reduce((n, c) => n + masterIds[c].length, 0);
  return { problems, summary: `${total} listings -> ${orgs.length} organizations by 1_group merge (${stdout.split('\n')[0].trim()})` };
}
