// Step 1: group listings into one record per organization (v2).
// Usage: node 1_group.mjs master1.csv [master2.csv ...] [--high 10]
// Columns: name, website, phone, county, (optional: id, address, category)
// If a file has no county column, the file name is used as the county.
//
// MERGE RULES (phone can NEVER cause a merge on its own):
//   A) same county + same base name + same website domain
//   B) same county + same base name + same street address
//   C) shared phone only CORROBORATES: names must also be very similar (>=0.6 word overlap),
//      the phone must not be a known shared switchboard, and domains must not conflict.
// Anything suspicious goes to out/review_queue.csv instead of merging silently.
import fs from 'node:fs';
import path from 'node:path';
import { parseCSV, toCSV, domainOf, digits, slug, writeJSON, arg, normalizeListing, isSocialUrl } from './lib.mjs';
import { guardDerivedWebsite } from './fence.mjs';

const files = process.argv.slice(2).filter((a, i, arr) => !a.startsWith('--') && !(arr[i - 1] || '').startsWith('--'));
const HIGH = +arg('high', 10);
const GENERIC = ['facebook.com', 'instagram.com', 'linkedin.com', 'twitter.com', 'x.com', 'yelp.com', 'google.com', 'goo.gl', 'bit.ly',
  '211.org', 'findhelp.org', 'unitedway.org', 'linktr.ee', 'eventbrite.com', 'wixsite.com', 'weebly.com', 'sites.google.com',
  'yellowpages.com', 'mapquest.com', 'bbb.org', 'manta.com', 'tripadvisor.com', 'nextdoor.com', 'youtube.com', 'amazon.com', 'etsy.com',
  'ebay.com', 'patch.com', 'chamberofcommerce.com', 'opentable.com', 'doordash.com', 'grubhub.com', 'zillow.com', 'indeed.com', 'glassdoor.com'];
// Institutional domains hold MANY unrelated programs; their listings are never merged by program-prefix.
const INSTITUTIONAL = /\.(edu|gov|mil|us)$/;
const MEGA = +arg('mega', 6); // a base name with >= this many distinct full titles on one domain is treated as an umbrella, not one org
const isGeneric = d => GENERIC.some(g => d === g || d.endsWith('.' + g));
const cleanDomain = u => { const d = domainOf(u); return d && !isGeneric(d) ? d : ''; };

const SUFFIX = /\b(inc|llc|ltd|corp|corporation|co|company|the)\b/g;
const normName = n => String(n).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim();
// Base name: drop trailing program/location tails like " - Dental" or "(Binghamton)".
const baseName = n => normName(String(n).split(/\s[-–—|:]\s|\(/)[0]);
const nameTokens = n => new Set(normName(n).split(' ').filter(w => w.length > 1));
const jaccard = (a, b) => { const A = nameTokens(a), B = nameTokens(b); let i = 0; A.forEach(x => B.has(x) && i++); return i / (A.size + B.size - i || 1); };
const STREET = { street: 'st', avenue: 'ave', road: 'rd', drive: 'dr', boulevard: 'blvd', lane: 'ln', court: 'ct', place: 'pl', highway: 'hwy', route: 'rt' };
function normAddr(a) {
  let s = String(a || '').toLowerCase().split(/[,\n]/)[0];
  s = s.replace(/\b(suite|ste|apt|unit|floor|fl|room|rm|bldg|building)\b.*$/, '').replace(/#.*$/, '').replace(/[^a-z0-9 ]+/g, ' ');
  s = s.split(' ').map(w => STREET[w] || w).join(' ').replace(/\s+/g, ' ').trim();
  return /^\d/.test(s) ? s : '';
}

// ---- load
const rows = [];
for (const f of files.length ? files : ['listings.csv']) {
  const stem = path.basename(f).replace(/\.[^.]+$/, '');
  for (const r of parseCSV(fs.readFileSync(f, 'utf8'))) { normalizeListing(r, stem); r.__file = stem; rows.push(r); }
}
const noName = rows.filter(r => !r.name).length;
if (noName > rows.length * 0.2) { console.error(`STOP: ${noName} of ${rows.length} rows have no name. Check the title/name column.`); process.exit(1); }
rows.forEach((r, i) => { r.__i = i; r.__base = baseName(r.name); r.__dom = cleanDomain(r.website); r.__addr = normAddr(r.address); r.__phone = digits(r.phone); });

// ---- shared-phone stoplist: file + auto-detected
const stop = new Set(fs.existsSync('shared_phones.txt') ? fs.readFileSync('shared_phones.txt', 'utf8').split(/\s+/).map(digits).filter(Boolean) : []);
const byPhone = new Map();
rows.forEach(r => { if (r.__phone.length === 10) (byPhone.get(r.__phone) || byPhone.set(r.__phone, []).get(r.__phone)).push(r); });
const auto = [];
for (const [p, rs] of byPhone) {
  const bases = new Set(rs.map(r => r.county + '|' + r.__base)), doms = new Set(rs.map(r => r.__dom).filter(Boolean));
  if (!stop.has(p) && (bases.size >= 3 || (bases.size >= 2 && doms.size >= 2))) { stop.add(p); auto.push(p + '  (' + [...bases].slice(0, 4).join(' / ') + ')'); }
}
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/auto_shared_phones.txt', auto.join('\n'));

// ---- mega-domain guard: umbrella domains (universities, county government, hospital systems) must not be glued by program prefix.
const fullName = n => normName(n);
const variants = new Map();
rows.forEach(r => { if (r.__dom) { const k = `${r.county}|${r.__dom}|${r.__base}`; (variants.get(k) || variants.set(k, new Set()).get(k)).add(fullName(r.name)); } });
const megaLog = new Map();
rows.forEach(r => {
  r.__key = r.__base;
  if (!r.__dom) return;
  const nv = variants.get(`${r.county}|${r.__dom}|${r.__base}`).size;
  if (INSTITUTIONAL.test(r.__dom) || nv >= MEGA) {
    r.__key = fullName(r.name);   // split by full title instead of program prefix
    const k = r.county + '|' + r.__dom; const m = megaLog.get(k) || { county: r.county, domain: r.__dom, listings: 0, base_names: new Set(), reason: INSTITUTIONAL.test(r.__dom) ? 'institutional_tld' : 'many_variants' };
    m.listings++; m.base_names.add(r.__base); megaLog.set(k, m);
  }
});

// ---- union-find
const parent = rows.map((_, i) => i);
const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
const seen = new Map();
const link = (key, i) => { if (seen.has(key)) union(seen.get(key), i); else seen.set(key, i); };
rows.forEach(r => {
  if (!r.__base) return;
  if (r.__dom) link(`A|${r.county}|${r.__key}|${r.__dom}`, r.__i);
  if (r.__addr) link(`B|${r.county}|${r.__key}|${r.__addr}`, r.__i);
});
// C: phone corroboration (never alone)
for (const [p, rs] of byPhone) {
  if (stop.has(p) || rs.length > 6) continue;
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
    const x = rs[a], y = rs[b];
    if (x.county !== y.county) continue;
    if (x.__dom && y.__dom && x.__dom !== y.__dom) continue;
    if (jaccard(x.name, y.name) >= 0.6) union(x.__i, y.__i);
  }
}

// ---- clusters + safety checks
const clusters = new Map();
rows.forEach(r => { const k = find(r.__i); (clusters.get(k) || clusters.set(k, []).get(k)).push(r); });
const review = [];
const final = [];
for (const rs of clusters.values()) {
  const doms = new Set(rs.map(r => r.__dom).filter(Boolean));
  if (doms.size > 1) { // conflicting websites: do NOT merge; split by domain, queue for a human
    review.push({ reason: 'multiple_domains_split', listings: rs.length, domains: [...doms].join(' ; '), names: rs.map(r => r.name).slice(0, 8).join(' | ') });
    const sub = new Map();
    rs.forEach(r => { const k = r.__dom || ('n:' + r.__base); (sub.get(k) || sub.set(k, []).get(k)).push(r); });
    sub.forEach(v => final.push(v));
  } else {
    if (rs.length > HIGH) review.push({ reason: 'unusually_many_listings', listings: rs.length, domains: [...doms].join(' ; '), names: [...new Set(rs.map(r => r.name))].slice(0, 8).join(' | ') });
    final.push(rs);
  }
}

// ---- same domain, different base names: suggest, never merge
const cand = [];
const byDom = new Map();
rows.forEach(r => { if (r.__dom) { const k = r.county + '|' + r.__dom; (byDom.get(k) || byDom.set(k, new Map()).get(k)).set(r.__base, r.name); } });
byDom.forEach((m, k) => { if (m.size > 1) cand.push({ county: k.split('|')[0], domain: k.split('|')[1], names: [...m.values()].join(' | ') }); });

// ---- write orgs
const used = new Map();
const orgs = final.map(rs => {
  const names = [...new Set(rs.map(r => r.name))];
  const name = names.slice().sort((a, b) => a.length - b.length)[0];
  const county = rs[0].county;
  let id = slug(name + '-' + county); const n = (used.get(id) || 0) + 1; used.set(id, n); if (n > 1) id += '-' + n;
  const site = rs.find(r => r.__dom)?.website || '';
  // R-1 / F-01: carry the org's own Facebook/Instagram page in an ADDITIVE field, so a social-only org reads as needs_person, not no_site. `website` is unchanged.
  const social = rs.map(r => String(r.website || '').trim()).find(w => w && isSocialUrl(/^https?:/i.test(w) ? w : 'https://' + w)) || '';
  return {
    org_id: id, name, county, website: site && (/^https?:/i.test(site) ? site : 'https://' + site),
    social_url: social && (/^https?:/i.test(social) ? social : 'https://' + social),
    phones: [...new Set(rs.map(r => r.__phone).filter(Boolean))], addresses: [...new Set(rs.map(r => r.address).filter(Boolean))],
    listing_ids: rs.map(r => r.id || r.__i + 1), listing_names: names, what: [...new Set(rs.map(r => String(r.what || '').slice(0, 140)).filter(Boolean))].slice(0, 4), categories: [...new Set(rs.map(r => r.category).filter(Boolean))]
  };
});
// fence (R-8): the derived website must be a copy of the master's. WARN mode until F-01 is fixed (then flip to 'enforce').
const fenceHits = guardDerivedWebsite(orgs, new Map(rows.filter(r => r.id).map(r => [String(r.id), r.website])), { mode: 'warn' });
writeJSON('data/orgs.json', orgs);
if (fenceHits.length) fs.writeFileSync('out/fence_violations.csv', toCSV(fenceHits, ['org_id', 'name', 'county', 'derived_website', 'master_websites', 'problem']));
fs.writeFileSync('out/review_queue.csv', toCSV(review, ['reason', 'listings', 'domains', 'names']));
fs.writeFileSync('out/mega_domains.csv', toCSV([...megaLog.values()].map(m => ({ county: m.county, domain: m.domain, listings: m.listings, distinct_base_names: m.base_names.size, reason: m.reason })).sort((a, b) => b.listings - a.listings), ['county', 'domain', 'listings', 'distinct_base_names', 'reason']));
fs.writeFileSync('out/merge_candidates.csv', toCSV(cand, ['county', 'domain', 'names']));

const counties = [...new Set(rows.map(r => r.county))];
console.log(`${rows.length} listings -> ${orgs.length} organizations\n`);
console.log('county'.padEnd(18), 'listings'.padStart(9), 'orgs'.padStart(7), 'with site'.padStart(10));
counties.forEach(c => console.log(c.padEnd(18), String(rows.filter(r => r.county === c).length).padStart(9), String(orgs.filter(o => o.county === c).length).padStart(7), String(orgs.filter(o => o.county === c && o.website).length).padStart(10)));
console.log(`\nshared phones auto-detected (never used as merge evidence): ${auto.length}  -> out/auto_shared_phones.txt (copy confirmed ones into shared_phones.txt)`);
console.log(`mega/umbrella domains (merged by full title only): ${megaLog.size}  -> out/mega_domains.csv`);
console.log(`human review queue: ${review.length}  -> out/review_queue.csv`);
console.log(`same-site-different-name suggestions (NOT merged): ${cand.length}  -> out/merge_candidates.csv`);
if (fenceHits.length) console.log(`FENCE WARNING: ${fenceHits.length} org(s) carry a website that is not a copy of the master's (R-8; see F-01) -> out/fence_violations.csv`);
