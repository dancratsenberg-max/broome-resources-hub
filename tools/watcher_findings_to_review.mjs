#!/usr/bin/env node
// Turn Site Watcher findings into a REVIEW FILE for a person. Never edits a master, an id, a source link or a listing.
// Input : findings CSV (python watcher changes_*.csv, or a D1 export with the same or aliased columns) + data/orgs.json
// Output: out/watcher_review.csv (one row per affected listing id), out/watcher_unmatched.csv (findings no org owns)
// Usage : node tools/watcher_findings_to_review.mjs --findings <csv> --orgs data/orgs.json [--out out/watcher_review.csv] [--min-severity LOW|MEDIUM|HIGH]
// Rules : the watcher is evidence, not a verdict. Only ONE hold reason is ever proposed (Source not read, for a site failing 2+ runs).
//         Closures, phone and domain changes go to a person. A proposed new source link is NEVER written; the old one is protected.
import fs from 'node:fs';
import { parseCSV, toCSV, domainOf, HOLD, dateNY } from '../pipeline/lib.mjs';
import { guardProposals, guardOutputPath } from '../pipeline/fence.mjs';

const SEV = { HIGH: 0, MEDIUM: 1, LOW: 2 };
// column aliases so a D1 export works without a rewrite
const ALIAS = { severity: ['severity', 'sev', 'level'], kind: ['kind', 'type', 'finding_type', 'finding'], url: ['url', 'site', 'site_url', 'website'], name: ['name', 'org', 'org_name'], detail: ['detail', 'details', 'note', 'message'] };
const pick = (row, key) => { for (const a of ALIAS[key]) if (row[a] !== undefined && String(row[a]).trim() !== '') return String(row[a]).trim(); return ''; };

// what a person should do, by finding kind. hold is set ONLY where the four hold reasons honestly apply.
export function triage(kind, detail) {
  const k = kind.toLowerCase();
  if (k === 'site_down') {
    const m = /failing (\d+) run/.exec(detail || ''); const n = m ? Number(m[1]) : 1;
    return n >= 2
      ? { action: 'recheck_by_person', hold: HOLD.NOT_READ, note: `Own site failing ${n} runs in a row. A hold means "we could not read it", never "closed".` }
      : { action: 'wait_one_more_run', hold: '', note: 'First failure only. No action until it repeats.' };
  }
  if (k === 'closure_wording') return { action: 'person_review', hold: '', note: 'Closure wording appeared. A person reads the org\'s own page before anything changes. Not a verdict.' };
  if (k === 'phone_changed') return { action: 'person_review', hold: '', note: 'Phone on the org\'s own page changed. A person confirms, then the desk files a review proposal. Never auto-applied.' };
  if (k === 'moved_domain') return { action: 'person_review', hold: '', note: 'Site now lands on another domain. The listing\'s source link is protected; the new address goes to the desk as a proposal only.' };
  if (['hours_changed', 'address_changed', 'email_changed'].includes(k)) return { action: 'person_review', hold: '', note: 'Detail on the org\'s own page changed; compare with the listing.' };
  if (['content_changed', 'title_changed', 'file_changed', 'recovered'].includes(k)) return { action: 'info_only', hold: '', note: 'Informational; no listing change implied.' };
  return { action: 'person_review', hold: '', note: `Unrecognized finding kind "${kind}". Passed to a person; the tool does not guess.` };
}

const normUrl = u => { const d = domainOf(u); return d; };

export function buildOrgIndex(orgs) {
  const byDomain = new Map();
  for (const o of orgs) for (const u of [o.website, o.social_url]) { const d = normUrl(u); if (d) { if (!byDomain.has(d)) byDomain.set(d, []); if (!byDomain.get(d).includes(o)) byDomain.get(d).push(o); } }
  return byDomain;
}

export function toReview(findings, orgs, { minSeverity = 'LOW' } = {}) {
  const idx = buildOrgIndex(orgs), floor = SEV[minSeverity] ?? 2;
  // one flag, one place: collapse repeats of the same (url, kind) to the worst severity
  const merged = new Map();
  for (const f of findings) {
    const sev = pick(f, 'severity').toUpperCase(), kind = pick(f, 'kind'), url = pick(f, 'url');
    if (!(sev in SEV) || !kind || !url || SEV[sev] > floor) continue;
    const key = `${normUrl(url) || url}|${kind}`, cur = merged.get(key);
    if (!cur || SEV[sev] < SEV[cur.severity]) merged.set(key, { severity: sev, kind, url, name: pick(f, 'name'), detail: pick(f, 'detail') });
  }
  const review = [], unmatched = [];
  for (const f of [...merged.values()].sort((a, b) => SEV[a.severity] - SEV[b.severity] || a.url.localeCompare(b.url))) {
    const t = triage(f.kind, f.detail), owners = idx.get(normUrl(f.url)) || [];
    if (!owners.length) { unmatched.push({ ...f, why: 'no org in orgs.json owns this site' }); continue; }
    for (const o of owners) for (const id of o.listing_ids || []) {
      review.push({ field: 'review_status', listing_id: String(id), org_id: o.org_id, org_name: o.name, county: o.county, severity: f.severity, kind: f.kind,
        watcher_url: f.url, proposed_action: t.action, proposed_hold_reason: t.hold, needs_person: t.action === 'info_only' || t.action === 'wait_one_more_run' ? 'no' : 'yes', note: t.note, detail: f.detail, shared_site_orgs: owners.length > 1 ? owners.length : '' });
    }
  }
  guardProposals(review, 'watcher review');           // no protected field, every row carries a listing id
  return { review, unmatched };
}

const REVIEW_COLS = ['severity', 'kind', 'listing_id', 'org_id', 'org_name', 'county', 'watcher_url', 'proposed_action', 'proposed_hold_reason', 'needs_person', 'note', 'detail', 'shared_site_orgs'];
const UN_COLS = ['severity', 'kind', 'name', 'url', 'detail', 'why'];

function main() {
  const a = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
  if (!a.findings || !a.orgs) { console.error('need --findings <csv> --orgs <orgs.json>'); process.exit(2); }
  const out = a.out || 'out/watcher_review.csv', unOut = out.replace(/\.csv$/, '') + '_unmatched.csv';
  const outAbs = guardOutputPath(out, [a.findings, a.orgs]), unAbs = guardOutputPath(unOut, [a.findings, a.orgs]);
  const rows = parseCSV(fs.readFileSync(a.findings, 'utf8').replace(/^﻿/, ''));
  const orgs = JSON.parse(fs.readFileSync(a.orgs, 'utf8'));
  const { review, unmatched } = toReview(rows, orgs, { minSeverity: (a['min-severity'] || 'LOW').toUpperCase() });
  if (!review.length && !unmatched.length) { console.log('No findings to review. Nothing written.'); return; }   // silent when nothing is broken
  fs.mkdirSync(outAbs.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
  fs.writeFileSync(outAbs, toCSV(review, REVIEW_COLS) + '\n'); if (unmatched.length) fs.writeFileSync(unAbs, toCSV(unmatched, UN_COLS) + '\n');
  const hi = review.filter(r => r.severity === 'HIGH').length;
  console.log(`${dateNY()}: ${review.length} listing row(s) (${hi} HIGH), ${unmatched.length} unmatched finding(s) -> ${out}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
