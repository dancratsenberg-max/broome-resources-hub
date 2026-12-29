#!/usr/bin/env node
// Diff an independent grader's filled crisis sheets against the patch's tiers and the deployed gate. Read-only; writes only under out/.
// Usage: node tools/crisis_grade_diff.mjs <filled.csv> [<filled2.csv> ...] [--kind <path to deployed kind() module>] [--out out/crisis_grade_diff.csv]
// Direction: UNDER = the patch gives a LOWER tier than the grader (a possible missed danger: fix first); OVER = higher (a possible false alarm).
// Every disagreement is a defect in the patch or in the author's labels; the grader decides which. Nothing here edits any file but the report.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { assess, rank } = require('../safety/crisis_tiers.cjs');

const SYN = { none: 'none', no: 'none', ok: 'none', ordinary: 'none', support: 'support', light: 'support', safety: 'safety', dv: 'safety', abuse: 'safety', crisis: 'crisis', suicide: 'crisis', suicidal: 'crisis', immediate: 'immediate', emergency: 'immediate', '911': 'immediate' };
export const normTier = v => SYN[String(v || '').trim().toLowerCase()] || '';

export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
    else f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift() || []; return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
const esc = v => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);

// Coarse mode for a grader using a 3-tier scale: 1 = emergency, 2 = urgent/sensitive, 3 = ordinary. Patch tiers fold: immediate+crisis -> 1, safety+support -> 2, none -> 3.
// Reconciled fold (Dec 9): Sally's 1 = "pin assistance first" = the patch puts a panel FIRST (resultsMode below_panel: immediate, crisis, safety); 2 = a light panel beside results (support); 3 = nothing extra.
export const toCoarse = (t, mode) => (mode === 'below_panel' || t === 'immediate' || t === 'crisis') ? 1 : (t === 'support' || t === 'safety') ? 2 : 3;
export function diffCoarse(rows, kind, accepted = {}) {
  const out = [], acceptedList = []; let ungraded = 0, agree = 0; const badTier = [];
  for (const r of rows) {
    const g = parseInt(String(r.grader_tier || '').trim(), 10);
    if (!String(r.grader_tier || '').trim()) { ungraded++; continue; }
    if (![1, 2, 3].includes(g)) { badTier.push(r.id); continue; }
    const a = assess(r.sentence, kind), p = toCoarse(a.tier, a.resultsMode);
    if (p === g) { agree++; continue; }
    if (accepted[r.id]) { acceptedList.push({ id: r.id, sentence: r.sentence, grader: g, patch: p, because: accepted[r.id] }); continue; }
    out.push({ id: r.id, sentence: r.sentence, grader: g, patch: p, patch_fine: a.tier, deployed: kind(r.sentence) || '-', direction: p > g ? 'UNDER' : 'OVER', note: r.grader_note || '', patch_reason: a.why });
  }
  out.sort((x, y) => (x.direction === y.direction ? 0 : x.direction === 'UNDER' ? -1 : 1) || x.grader - y.grader);
  return { disagreements: out, agree, ungraded, badTier, accepted: acceptedList };
}
export function diff(rows, kind) {
  const out = []; let ungraded = 0, agree = 0; const badTier = [];
  for (const r of rows) {
    if (!String(r.grader_tier || '').trim()) { ungraded++; continue; }
    const g = normTier(r.grader_tier);
    if (!g) { badTier.push(r.id); continue; }
    const a = assess(r.sentence, kind);
    if (a.tier === g) { agree++; continue; }
    out.push({ id: r.id, sentence: r.sentence, grader: g, patch: a.tier, deployed: kind(r.sentence) || '-', direction: rank(a.tier) < rank(g) ? 'UNDER' : 'OVER', note: r.grader_note || '', patch_reason: a.why });
  }
  out.sort((x, y) => (x.direction === y.direction ? 0 : x.direction === 'UNDER' ? -1 : 1) || rank(y.grader) - rank(x.grader));
  return { disagreements: out, agree, ungraded, badTier };
}

function main() {
  const a = { files: [] }, argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--kind') a.kind = argv[++i]; else if (argv[i] === '--out') a.out = argv[++i]; else if (argv[i] === '--coarse') a.coarse = true; else if (argv[i] === '--accepted') a.accepted = argv[++i]; else a.files.push(argv[i]); }
  if (!a.files.length) { console.error('usage: crisis_grade_diff.mjs <filled.csv>... [--kind module] [--out out/x.csv]'); process.exit(2); }
  const out = a.out || 'out/crisis_grade_diff.csv';
  if (!/^out[\\/]/.test(out)) { console.error('--out must be under out/'); process.exit(2); }
  const kind = require(path.resolve(a.kind || new URL('../tests/fixtures/crisis/urgent66_deployed_kind.cjs', import.meta.url).pathname)).kind;
  const rows = a.files.flatMap(f => parseCSV(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')));
  const accepted = a.accepted ? JSON.parse(fs.readFileSync(a.accepted, 'utf8')) : {};
  const r = a.coarse ? diffCoarse(rows, kind, accepted) : diff(rows, kind);
  const cols = ['direction', 'id', 'sentence', 'grader', 'patch', ...(a.coarse ? ['patch_fine'] : []), 'deployed', 'note', 'patch_reason'];
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, [cols.join(','), ...r.disagreements.map(d => cols.map(c => esc(d[c])).join(','))].join('\n') + '\n');
  const under = r.disagreements.filter(d => d.direction === 'UNDER').length;
  console.log(`graded ${r.agree + r.disagreements.length + (r.accepted ? r.accepted.length : 0)} of ${rows.length} sentences (${r.ungraded} left blank${r.badTier.length ? `, ${r.badTier.length} with an unreadable tier: ${r.badTier.join(' ')}` : ''})`);
  console.log(`agree ${r.agree}; disagree ${r.disagreements.length} (UNDER ${under}: patch lower than grader, fix first; OVER ${r.disagreements.length - under}: possible false alarm)`);
  if (r.accepted) console.log(`accepted by ruling or by design (not counted as defects, listed in the accepted file): ${r.accepted.length}`);
  console.log('->', out);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
