// Step 7: write the description fixes. Plain code, no AI. Nothing here edits a master — it writes a review file.
// Usage: node 7_enrich.mjs broome_master.csv jefferson_master.csv tioga_master.csv
// Reads out/verified_services.json, out/verified_details.json, out/situation_matches.csv (from 4_verify).
// Writes:
//   out/enrichment_review.csv  one row per proposed change: listing id, field, action, current text, proposed text, the org's own quote, source url, date
//      action = fill     (the master field is empty and the org publishes it)
//             = add      (the org's own words show a service the description doesn't mention)
//             = correct  (the master disagrees with the org's own site — the org site is the referee, per the Source-Website Rule)
//   out/ledger_updates.csv     one row per situation x listing now MATCHED, ready to fold into the Section 59 ledger
// Rules carried in code: never write "unknown"; an unpublished detail produces no row; one listing = one row per field.
import fs from 'node:fs';
import path from 'node:path';
import { parseCSV, readJSON, toCSV, normText, digits, dateNY, countyOfId } from './lib.mjs';
import { guardProposals, guardOutputPath } from './fence.mjs';
const P = parseCSV;

const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!files.length) { console.error('usage: node 7_enrich.mjs <master.csv> [...]'); process.exit(1); }
const M = new Map();
for (const f of files) for (const r of parseCSV(fs.readFileSync(f, 'utf8'))) M.set(r.id, { ...r, __file: path.basename(f) });
const vs = fs.existsSync('out/verified_services.json') ? readJSON('out/verified_services.json') : [];
const vd = fs.existsSync('out/verified_details.json') ? readJSON('out/verified_details.json') : {};
const sm = fs.existsSync('out/situation_matches.csv') ? P(fs.readFileSync('out/situation_matches.csv', 'utf8')) : [];
const today = dateNY();   // R-2: America/New_York
const out = []; const seen = new Set();
const push = r => { const k = r.listing_id + '|' + r.field + '|' + normText(r.proposed); if (!seen.has(k)) { seen.add(k); out.push({ ...r, verified_on: r.verified_on || today }); } };
const FIELD = { hours: 'hours', phone: 'phone', address: 'address', email: 'email', who: 'who' };
const GENERIC = new Set(('service services program programs center centre resource resources community help support supports assistance office agency provides provide '
  + 'providing offer offers offered individuals families family people residents local county broome tioga jefferson binghamton watertown owego york state free '
  + 'with from that this their they your will available including also more about other each through which') .split(/\s+/));
const words = (s, drop = new Set()) => new Set(normText(s).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !GENERIC.has(w) && !drop.has(w)));

// v2.2.5p (found by Otis's live hand test, Dec 6): an org with several listings (an office AND its shelter, say) must not have every finding
// copied onto every listing. Each quote goes to the ONE listing whose own words fit it best; org-wide details may only FILL blanks there,
// never "correct" a program listing (the shelter's 24-hour line is not wrong just because the office number differs).
const pageText = org_id => { const f = `data/pages/${org_id}.json`; try { return normText(readJSON(f).pages.map(p => p.text).join(' ')); } catch { return ''; } };
const orgOfListing = new Map(); for (const [org_id, d] of Object.entries(vd)) for (const id of d.listing_ids || []) orgOfListing.set(String(id), org_id);
const bestListing = (ids, text) => { ids = (ids || []).map(String).filter(id => M.has(id)); if (ids.length <= 1) return ids;
  const q = words(text); let best = [], top = -1;
  for (const id of ids) { const m = M.get(id); const lw = words(m.title + ' ' + m.what + ' ' + m.who); const sc = [...q].filter(w => lw.has(w)).length;
    if (sc > top) { top = sc; best = [id]; } else if (sc === top) best.push(id); }
  return top > 0 ? best.slice(0, 1) : ids.slice(0, 1); };

// details -> fill / correct
for (const [org_id, d] of Object.entries(vd)) for (const id of d.listing_ids || []) {
  const m = M.get(String(id)); if (!m) continue;
  const multi = (d.listing_ids || []).filter(x => M.has(String(x))).length > 1, pages = pageText(org_id);
  for (const [f, col] of Object.entries(FIELD)) {
    const x = d[f]; if (!x) continue;
    const cur = String(m[col] || '').trim();
    const same = f === 'phone' ? (digits(cur).includes(digits(x.value).slice(-10)) && digits(x.value).length >= 10)
      : normText(cur).includes(normText(x.value)) || normText(x.value).includes(normText(cur)) && cur.length > 5;
    if (same) continue;
    if (cur && multi) continue;                                   // several listings: org-wide values only fill blanks
    if (cur && pages && normText(cur).length > 5 && pages.includes(normText(cur))) continue;  // the master's value is ALSO on the org's own pages: not wrong
    push({ listing_id: id, county: d.county, title: m.title, field: col, action: cur ? 'correct' : 'fill', current: cur, proposed: x.value, quote: x.quote, source_url: x.source_url, verified_on: x.verified_on });
  }
}
// services -> add to "what" when the description doesn't already say it (by word overlap with the org's quote)
for (const s of vs) for (const id of bestListing(s.listing_ids, s.evidence_quote + ' ' + s.service)) {
  const m = M.get(String(id)); if (!m) continue;
  // compare only distinctive words (generic words and the org's own name words removed); add when the quote brings 2+ new ones (Scott, Dec 6)
  const own = words(m.title), have = words(m.what + ' ' + m.who, own), q = words(s.evidence_quote + ' ' + s.service, own);
  const fresh = [...q].filter(w => !have.has(w));
  if (fresh.length < 2) continue;
  push({ listing_id: id, county: s.county, title: m.title, field: 'what', action: 'add', current: String(m.what || '').slice(0, 300), proposed: s.evidence_quote, quote: s.evidence_quote, source_url: s.source_url, verified_on: s.verified_on, tag: s.tag });
}
// situation matches -> ledger rows (+ add the quote to the description if it isn't already there)
// R-3: 4_verify now files these in out/outside_candidates.csv (it never writes a blank-ID MATCHED row). The old derivation stays as a fallback for older runs.
const outsideFile = fs.existsSync('out/outside_candidates.csv') ? P(fs.readFileSync('out/outside_candidates.csv', 'utf8')) : [];
const outsideCandidates = [...outsideFile, ...sm.filter(r => r.state === 'MATCHED' && !String(r.listing_ids || '').trim()).map(r => ({ ...r, state: 'NEW CANDIDATE' }))]
  .filter((r, i, a) => a.findIndex(x => x.county === r.county && x.situation_id === r.situation_id && x.org_id === r.org_id) === i);
const led = []; const noCounty = new Set();
for (const r of sm) for (const id of bestListing(String(r.listing_ids).split(/\s+/).filter(Boolean), r.quote + ' ' + r.situation)) {
  const m = M.get(id); if (!m) continue;
  // county comes from which master file the listing sits in (not from the id prefix); only if the file name says nothing, fall back to the prefix
  const fc = /jefferson/i.test(m.__file) ? 'Jefferson' : /tioga/i.test(m.__file) ? 'Tioga' : /broome/i.test(m.__file) ? 'Broome'
    : countyOfId(id);   // F-21: one prefix table in lib.mjs
  if (!fc) { noCounty.add(id); continue; }   // F-21: reported below, not dropped silently
  if (fc !== r.county) continue; // a listing answers a situation only in its own county's ledger
  led.push({ county: r.county, situation_id: r.situation_id, situation: r.situation, state: 'MATCHED', listing_id: id, listing: m.title, quote: r.quote, source_url: r.source_url, verified_on: r.verified_on });
  if (!normText(m.what).includes(normText(r.quote).slice(0, 60)))
    push({ listing_id: id, county: r.county, title: m.title, field: 'what', action: 'add', current: String(m.what || '').slice(0, 300), proposed: r.quote, quote: r.quote, source_url: r.source_url, verified_on: r.verified_on, situation_id: r.situation_id });
}
// one listing, one "add" per idea: drop an added quote that sits inside a longer added quote for the same listing
for (let k = out.length - 1; k >= 0; k--) { const r = out[k]; if (r.action !== 'add') continue;
  if (out.some((x, j) => j !== k && x.listing_id === r.listing_id && x.action === 'add' && normText(x.proposed).length > normText(r.proposed).length && normText(x.proposed).includes(normText(r.proposed)))) out.splice(k, 1); }
fs.mkdirSync('out', { recursive: true });
guardProposals(out, 'enrichment_review'); for (const f of ['out/enrichment_review.csv', 'out/outside_candidates_review.csv', 'out/ledger_updates.csv']) guardOutputPath(f, files);
fs.writeFileSync('out/enrichment_review.csv', toCSV(out, ['listing_id', 'county', 'title', 'field', 'action', 'current', 'proposed', 'quote', 'source_url', 'verified_on', 'tag', 'situation_id']));
fs.writeFileSync('out/outside_candidates_review.csv', toCSV(outsideCandidates, [
  'county', 'situation_id', 'situation', 'state', 'org_id', 'org', 'quote', 'source_url', 'verified_on'
]));
console.log(`${outsideCandidates.length} outside situation matches staged for candidate review.`);
fs.writeFileSync('out/ledger_updates.csv', toCSV(led, ['county', 'situation_id', 'situation', 'state', 'listing_id', 'listing', 'quote', 'source_url', 'verified_on']));
const by = out.reduce((m, r) => (m[r.action] = (m[r.action] || 0) + 1, m), {});
console.log(`${out.length} proposed changes on ${new Set(out.map(r => r.listing_id)).size} listings (fill ${by.fill || 0} · add ${by.add || 0} · correct ${by.correct || 0}). ${led.length} situation x listing rows now MATCHED.`);
if (noCounty.size) console.warn(`WARNING (F-21): ${noCounty.size} listing id(s) have no county (file name and id prefix both unknown): ${[...noCounty].slice(0, 5).join(', ')}. Their situation rows were NOT written.`);
console.log('Nothing was changed in any master. Review file: out/enrichment_review.csv');
