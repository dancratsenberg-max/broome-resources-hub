// Step 0: sort crew piles (gap fills, extraction pulls, mappings, PDF lists) against the masters with the SAME grouping rules
// the pipeline uses (1_group.mjs): a phone number never merges anything; merges need name+website or name+street address.
// Usage: node 0_intake.mjs --masters broome_master.csv jefferson_master.csv tioga_master.csv --piles pileA.csv [pileB.csv ...]
// A pile CSV needs: title, and any of what, who, address, phone, website; plus county (Broome/Tioga/Jefferson) and,
// if it has them, id/rec, source (where the record came from) and pile (name of the pile).
// Writes out/intake_sorted.csv — every pile row gets exactly one state:
//   ALREADY IN MASTERS  same listing is already held (names the master id)
//   NEW CANDIDATE       not held (if its organization IS held, it names that org's listing ids: a new program = enrichment candidate)
//   REPEAT              duplicates an earlier pile row (names which one) — counted, not re-searched
//   OUT OF AREA         county is not one of the three
// Pile rows without a source are still sorted, but marked "no source — hold: Source not read" (never filed without one).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseCSV, toCSV, readJSON, normText, HOLD, domainOf, digits } from './lib.mjs';

const argv = process.argv.slice(2);
const grab = flag => { const i = argv.indexOf(flag); if (i < 0) return []; const out = []; for (let k = i + 1; k < argv.length && !argv[k].startsWith('--'); k++) out.push(argv[k]); return out; };
const masters = grab('--masters'), piles = grab('--piles');
if (!masters.length || !piles.length) { console.error('usage: node 0_intake.mjs --masters m1.csv m2.csv m3.csv --piles p1.csv [p2.csv ...]'); process.exit(1); }
const HERE = path.dirname(fileURLToPath(import.meta.url));   // F-09: a path with a space or non-ASCII character (or Windows) is not URL-encoded
const AREA = new Set(['Broome', 'Tioga', 'Jefferson']);
const STOPW = new Set('the inc llc corp corporation co company of and ny new york county a an at in for dba pllc pc ltd'.split(' '));
const toks = s => new Set(normText(s).replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(w => w && !STOPW.has(w)));
const jac = (a, b) => { const A = toks(a), B = toks(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(w => B.has(w) && n++); return n / (A.size + B.size - n); };
// containment: the shorter title's words all appear in the longer one (needs 3+ words, so "Summer Camp" can't swallow everything)
const contained = (a, b) => { const A = toks(a), B = toks(b); const [S, L] = A.size <= B.size ? [A, B] : [B, A]; if (S.size < 3) return 0; let n = 0; S.forEach(w => L.has(w) && n++); return n / S.size; };
// same listing: names mostly agree AND the pile title adds at most one word ("Bingo — Eastern Broome Senior Center" is a program, not the center)
// ...and that one extra word may not be a service word: "Mental Health Clinic" is not "Health Clinic" (Scott, Dec 6)
const SERVICE_WORDS = new Set('mental dental behavioral youth teen teens senior seniors veteran veterans crisis housing shelter legal wic clinic pantry food meal meals recovery addiction substance detox women womens men mens children child kids family families infant baby prenatal hospice respite transportation employment job jobs training camp school daycare childcare lgbt lgbtq pet pets vision eye hearing pharmacy health counseling therapy disability disabilities autism head start'.split(' '));
const same = (a, b) => { const A = toks(a), B = toks(b); const extra = [...A].filter(w => !B.has(w)); const missing = [...B].filter(w => !A.has(w));
  if ([...extra, ...missing].some(w => SERVICE_WORDS.has(w))) return false;
  return jac(a, b) >= 0.6 && extra.length <= 1; };
const part = (a, b) => contained(a, b) >= 0.85;     // one title holds the other: same org, possibly a program the description lacks
const GENERIC_HOSTS = /(^|\.)(facebook\.com|instagram\.com|google\.com|yelp\.com|linktr\.ee|211\.org|findhelp\.org)$/;
const addrKey = a => { const m = String(a || '').toLowerCase().split(/[,\n]/)[0].replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); return /^\d+ \w/.test(m) ? m : ''; };

// 1) load piles, give each row a stable id
const pileRows = [];
for (const f of piles) {
  const name = path.basename(f, '.csv');
  parseCSV(fs.readFileSync(f, 'utf8')).forEach((r, k) => {
    const id = r.id || r.rec || `${name}-${k + 2}`;
    pileRows.push({ ...r, __id: `PILE:${name}:${id}`, __rec: id, __pile: r.pile || name, county: (r.county || '').trim() });
  });
}
// 2) run the pipeline's own grouper on masters + pile rows together, in a scratch folder (nothing here touches data/orgs.json)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'intake-'));
// every file 1_group imports must be copied (1_group.mjs imports fence.mjs since the fence guard: forgetting it broke this step)
for (const f of ['lib.mjs', 'fence.mjs', '1_group.mjs']) fs.copyFileSync(path.join(HERE, f), path.join(tmp, f));
if (fs.existsSync('shared_phones.txt')) fs.copyFileSync('shared_phones.txt', path.join(tmp, 'shared_phones.txt'));   // F-10(a): same switchboard stoplist as the real run
fs.mkdirSync(path.join(tmp, 'data'), { recursive: true });
for (const f of masters) { const first = parseCSV(fs.readFileSync(f, 'utf8'))[0]; if (first && !('id' in first)) { console.error(`${f} has no id column: every listing would look new. Stop and ask the desk (F-10b).`); process.exit(1); } }
const masterIds = new Map(); const near = new Map(); // second look: same county + same website/phone/street, AND a matching title
for (const f of masters) {
  const stem = path.basename(f).toLowerCase().replace(/\.csv$/, '');
  fs.copyFileSync(f, path.join(tmp, stem + '.csv'));
  const county = stem.replace(/[_-]?master$/, '').replace(/^./, c => c.toUpperCase());
  parseCSV(fs.readFileSync(f, 'utf8')).forEach(r => {
    masterIds.set(r.id, { title: r.title, county });
    const keys = [domainOf(r.website), digits(r.phone).slice(0, 10), addrKey(r.address)];
    if (GENERIC_HOSTS.test(keys[0])) keys[0] = '';
    keys.forEach((k, j) => { if (k && k.length > 4) { const key = county + '|' + j + '|' + k; (near.get(key) || near.set(key, []).get(key)).push(r.id); } });
  });
}
const inArea = pileRows.filter(r => AREA.has(r.county));
fs.writeFileSync(path.join(tmp, 'piles_in_area.csv'), toCSV(inArea.map(r => ({ id: r.__id, title: r.title, what: r.what, who: r.who, address: r.address, phone: r.phone, website: r.website, county: r.county })), ['id', 'title', 'what', 'who', 'address', 'phone', 'website', 'county']));
execFileSync(process.execPath, ['1_group.mjs', ...masters.map(f => path.basename(f).toLowerCase()), 'piles_in_area.csv'], { cwd: tmp, stdio: ['ignore', 'ignore', 'inherit'] });
const orgs = readJSON(path.join(tmp, 'data/orgs.json'));
const orgOf = new Map(); orgs.forEach(o => o.listing_ids.forEach(id => orgOf.set(String(id), o)));

// 3) classify, in pile order
const firstSeen = new Map(); // org_id -> [{rec, title}]
const out = []; const c = {};
for (const r of pileRows) {
  let state, note;
  if (!AREA.has(r.county)) { state = 'OUT OF AREA'; note = `county "${r.county || 'blank'}"`; }
  else {
    const o = orgOf.get(r.__id);
    const allM = (o?.listing_ids || []).map(String).filter(id => masterIds.has(id));
    const mIds = allM.filter(id => masterIds.get(id).county === r.county); const otherCounty = allM.filter(id => masterIds.get(id).county !== r.county);
    const sameListing = mIds.map(id => [id, jac(r.title, masterIds.get(id).title)]).sort((a, b) => b[1] - a[1])[0];
    const earlier = (firstSeen.get(o?.org_id) || []).map(e => [e, jac(r.title, e.title)]).sort((a, b) => b[1] - a[1])[0];
    const keys = [domainOf(r.website), digits(r.phone).slice(0, 10), addrKey(r.address)];
    const nearIds = [...new Set(keys.flatMap((k, j) => k && k.length > 4 && !(j === 0 && GENERIC_HOSTS.test(k)) ? (near.get(r.county + '|' + j + '|' + k) || []) : []))].slice(0, 400);
    const nearHit = nearIds.find(id => same(r.title, masterIds.get(id).title));
    const partHit = [...mIds, ...nearIds].find(id => part(r.title, masterIds.get(id).title));
    if (sameListing && same(r.title, masterIds.get(sameListing[0]).title)) { state = 'ALREADY IN MASTERS'; note = `${sameListing[0]} (${masterIds.get(sameListing[0]).title.slice(0, 60)})`; }
    else if (nearHit) { state = 'ALREADY IN MASTERS'; note = `${nearHit} (${masterIds.get(nearHit).title.slice(0, 60)}) — same website/phone/street and matching name`; }
    else if (partHit) { state = 'NEW CANDIDATE'; note = `program/part of a held listing: ${partHit} (${masterIds.get(partHit).title.slice(0, 50)}) — enrichment candidate: check that listing's description says this`; }
    else if (earlier && same(r.title, earlier[0].title)) { state = 'REPEAT'; note = `repeats ${earlier[0].rec}`; }
    else { state = 'NEW CANDIDATE'; const rel = mIds.length ? mIds : nearIds;
      note = (otherCounty.length && !rel.length ? `held only in another county's master (${otherCounty.slice(0, 3).join(', ')}) — statewide/regional candidate for this county · ` : '') + (rel.length ? `new program/person at an org already held: ${rel.slice(0, 4).join(', ')}${rel.length > 4 ? ' +' + (rel.length - 4) : ''} — enrichment candidate` : 'organization not held'); }
    if (o) (firstSeen.get(o.org_id) || firstSeen.set(o.org_id, []).get(o.org_id)).push({ rec: r.__rec, title: r.title });
  }
  const source = r.source || r.source_url || r.source_link || r.verification || '';
  if (state === 'NEW CANDIDATE' && !source && !r.website) note += ` · no source — hold: ${HOLD.NOT_READ}`;
  c[r.__pile] ||= {}; c[r.__pile][state] = (c[r.__pile][state] || 0) + 1;
  out.push({ pile: r.__pile, rec: r.__rec, county: r.county, state, note, title: r.title, phone: r.phone, website: r.website, address: r.address, source });
}
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/intake_sorted.csv', toCSV(out, ['pile', 'rec', 'county', 'state', 'note', 'title', 'phone', 'website', 'address', 'source']));
fs.rmSync(tmp, { recursive: true, force: true });
const S = ['ALREADY IN MASTERS', 'NEW CANDIDATE', 'REPEAT', 'OUT OF AREA'];
for (const [p, m] of Object.entries(c)) console.log(`${p.padEnd(34)} total ${String(S.reduce((n, s) => n + (m[s] || 0), 0)).padStart(6)}  ` + S.map(s => `${s.toLowerCase()} ${m[s] || 0}`).join(' · '));
console.log(`${out.length} pile rows sorted -> out/intake_sorted.csv`);
