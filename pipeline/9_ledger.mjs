// Step 9: fold confirmed matches back into the Section 59 situation ledger. Writes a NEW ledger file; the old one is untouched.
// Usage: node 9_ledger.mjs ledger.csv [out/ledger_updates.csv] [--out out/ledger_new.csv]
// A row turns MATCHED only from a quote-verified update (4_verify + 7_enrich). Rows already MATCHED keep their evidence and gain the new listings.
// Prints the reconcile line: rows = MATCHED + NEW CANDIDATE + STILL OPEN.
import fs from 'node:fs';
import path from 'node:path';
import { parseCSV, toCSV, arg } from './lib.mjs';
import { guardOutputPath } from './fence.mjs';

const pos = process.argv.slice(2).filter(a => !a.startsWith('--') && a !== arg('out', ''));
const [ledgerFile, updFile = 'out/ledger_updates.csv'] = pos;
if (!ledgerFile) { console.error('usage: node 9_ledger.mjs ledger.csv [out/ledger_updates.csv] [--out out/ledger_new.csv]'); process.exit(1); }
const outFile = arg('out', 'out/ledger_new.csv');
guardOutputPath(outFile, [ledgerFile, updFile], { requireDir: false });   // writes a NEW file; never overwrites the input ledger
const text = fs.readFileSync(ledgerFile, 'utf8');
const cols = text.split(/\r?\n/)[0].split(',').map(c => c.trim());
const rows = parseCSV(text);                      // parseCSV lower-cases headers; map back to the file's own header names on write
const lc = cols.map(c => c.toLowerCase());
const upd = fs.existsSync(updFile) ? parseCSV(fs.readFileSync(updFile, 'utf8')) : [];
const by = new Map(); upd.forEach(u => { const k = u.county + '|' + u.situation_id; (by.get(k) || by.set(k, []).get(k)).push(u); });
let turned = 0, added = 0;
for (const r of rows) {
  const u = by.get(r.county + '|' + r.id); if (!u) continue;
  const ids = [...new Set(u.map(x => x.listing_id))];
  const ev = u.slice(0, 3).map(x => `${x.listing_id}: "${x.quote}" ${x.source_url} (${x.verified_on})`).join(' | ');
  if (r.state === 'MATCHED') { r.listings = [...new Set([...(r.listings || '').split(/;\s*/).filter(Boolean), ...ids])].join('; '); added++; }
  else { r.state = 'MATCHED'; r.basis = 'pipeline v2.2.5p: quote found on the org\'s own page'; r.listings = ids.join('; '); r.evidence = ev; turned++; }
}
const count = rows.reduce((m, r) => (m[r.state] = (m[r.state] || 0) + 1, m), {});
fs.mkdirSync(path.dirname(outFile), { recursive: true });   // F-08
fs.writeFileSync(outFile, toCSV(rows.map(r => Object.fromEntries(cols.map((c, k) => [c, r[lc[k]]]))), cols));
console.log(`${turned} situation rows turned MATCHED, ${added} already-matched rows gained listings. New ledger: ${outFile}`);
console.log(`Reconcile: ${rows.length} rows = MATCHED ${count['MATCHED'] || 0} + NEW CANDIDATE ${count['NEW CANDIDATE'] || 0} + STILL OPEN ${count['STILL OPEN'] || 0}` + ((count['MATCHED'] || 0) + (count['NEW CANDIDATE'] || 0) + (count['STILL OPEN'] || 0) === rows.length ? ' ✓' : '  ✗ DOES NOT ADD UP'));
