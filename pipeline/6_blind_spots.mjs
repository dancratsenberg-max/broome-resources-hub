// Blind-spot audit v2: which listings can the search NOT find?  (inverted index: minutes, not hours)
// Usage: node 6_blind_spots.mjs masters.csv [more.csv ...] [--categories situations.csv] [--plain plain_probes.json] [--top 10] [--sample 5000]
// Listing columns (any may be empty): id,name,description,category,city,address,county,website,phone
// --categories: a sheet mapping listing titles to Hub categories. Title column: title|name|listing|listing_title.
//               Category column: hub_category|suggested_hub_category|suggested_category|category.
//               Only fills listings whose own category is empty.
import fs from 'node:fs';
import { parseCSV, toCSV, readJSON, arg, normalizeListing, positionals } from './lib.mjs';
import path from 'node:path';

const files = positionals(['top', 'sample', 'situations', 'category-terms', 'categories', 'plain']);   // F-19
const TOP = +arg('top', 10), SAMPLE = +arg('sample', 0);
const STOP = new Set(('a an and the of for to in on at with by or our your we you is are be as from this that it inc llc corp co ltd ' +
  'i me my mine can t s not no do does did need needs want how where what who get got find have has am im dont cant').split(' '));
const GENERIC = new Set('service services program programs center centre resource resources community help support assistance office agency organization association group network project initiative county department dept family families people health care'.split(' '));
const stem = w => w.replace(/s$/, '');
const tok = s => (String(s || '').toLowerCase().match(/[a-z0-9]+/g) || []).map(stem).filter(w => w.length > 1 && !STOP.has(w));
// Probes are written with the ORIGINAL words (never pre-stemmed), so the search stems them exactly once.
const pairs = s => (String(s || '').toLowerCase().match(/[a-z0-9]+/g) || []).map(raw => ({ raw, st: stem(raw) })).filter(p => p.st.length > 1 && !STOP.has(p.st));
const nkey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// ---- load listings
let rows = [];
for (const f of files.length ? files : ['listings.csv']) { const stem = path.basename(f).replace(/\.[^.]+$/, ''); for (const r of parseCSV(fs.readFileSync(f, 'utf8'))) rows.push(normalizeListing(r, stem)); }
if (SAMPLE && rows.length > SAMPLE) { const step = rows.length / SAMPLE; rows = Array.from({ length: SAMPLE }, (_, i) => rows[Math.floor(i * step)]); }

// ---- attach categories from the situations sheet
let attached = 0;
const catFile = arg('categories', null);
if (catFile) {
  const sheet = parseCSV(fs.readFileSync(catFile, 'utf8'));
  const cols = Object.keys(sheet[0] || {});
  const tcol = ['title', 'name', 'listing', 'listing_title'].find(c => cols.includes(c));
  const ccol = cols.find(c => /categor/.test(c));
  if (!tcol || !ccol) { console.error(`--categories sheet needs a title column and a category column. Found: ${cols.join(', ')}`); process.exit(1); }
  const map = new Map(); sheet.forEach(r => { const k = nkey(r[tcol]); if (k && r[ccol] && !map.has(k)) map.set(k, r[ccol]); });
  rows.forEach(r => { if (!r.category) { const c = map.get(nkey(r.name)); if (c) { r.category = c; r.__catsrc = 'sheet'; attached++; } } });
  if (attached < rows.length * 0.01) console.log(`WARNING: only ${attached} listings matched the --categories sheet by title. If its titles are SITUATIONS ("I'm hungry at night") rather than listing names, use --situations instead.`);
}
const withCat = rows.filter(r => r.category).length;

const docs = rows.map((r, i) => ({
  i, r, title: tok(r.name),
  all: [...tok(r.name), ...tok(r.name), ...tok(r.name), ...tok(r.category), ...tok(r.category), ...tok(r.description), ...tok(r.city), ...tok(r.address), ...tok(r.county)]
}));
const N = docs.length;

// ---- inverted index: term -> (doc ids, capped tf). A query only touches documents that contain a query term.
function buildIndex(field) {
  const post = new Map();
  for (const d of docs) {
    const tf = new Map(); for (const t of d[field]) tf.set(t, (tf.get(t) || 0) + 1);
    for (const [t, c] of tf) { let p = post.get(t); if (!p) post.set(t, p = { ids: [], tfs: [] }); p.ids.push(d.i); p.tfs.push(Math.min(c, 3)); }
  }
  const idf = new Map(); for (const [t, p] of post) idf.set(t, Math.log(1 + N / (1 + p.ids.length)));
  const scores = new Float64Array(N);
  function search(q, K = TOP) {
    const qs = [...new Set(tok(q))].filter(t => post.has(t)); if (!qs.length) return [];
    const touched = [];
    for (const t of qs) { const p = post.get(t), w = idf.get(t); for (let j = 0; j < p.ids.length; j++) { const id = p.ids[j]; if (scores[id] === 0) touched.push(id); scores[id] += w * p.tfs[j]; } }
    const top = []; // small sorted list [id, score], best first
    for (const id of touched) {
      const s = scores[id];
      if (top.length < K || s > top[top.length - 1][1]) {
        let k = top.length; while (k > 0 && top[k - 1][1] < s) k--; top.splice(k, 0, [id, s]); if (top.length > K) top.pop();
      }
    }
    for (const id of touched) scores[id] = 0;
    return top.map(x => x[0]);
  }
  const df = t => (post.get(t) ? post.get(t).ids.length : 0);
  return { search, idf, df };
}
console.log(`indexing ${N} listings...`); let t0 = Date.now();
const T = buildIndex('title'), A = buildIndex('all');
console.log(`indexed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// ---- 1) listing-derived probes
t0 = Date.now();
const out = docs.map(d => {
  const r = d.r, flags = [];
  if (d.title.filter(t => !GENERIC.has(t)).length === 0) flags.push('generic_title');
  if (!r.city && !r.address) flags.push('no_location');
  if ((r.description || '').length < 40) flags.push('thin_description');
  if (!r.category) flags.push('no_category');
  // Probe types. A category-only probe ("Health Broome") matches thousands of listings, so it cannot prove one
  // listing is findable. The description probe (its rarest words) is the discriminating one and decides the status;
  // category/city probes decide only when a listing has no usable description.
  const probes = [];
  const seenW = new Set();
  const rarePairs = pairs(r.description).filter(p => !d.title.includes(p.st) && !seenW.has(p.st) && seenW.add(p.st)).sort((a, b) => (A.idf.get(b.st) || 0) - (A.idf.get(a.st) || 0)).slice(0, 3);
  const rarestDf = rarePairs.length ? A.df(rarePairs[0].st) : 0;   // how many listings share this listing's rarest description word
  if (rarePairs.length >= 2) probes.push({ type: 'description', q: rarePairs.map(p => p.raw).join(' ') });
  if (r.category) probes.push({ type: 'category', q: `${r.category} ${r.county || ''}` });
  if (r.city && r.category) probes.push({ type: 'city_category', q: `${r.city} ${r.category}` });
  const strong = probes.some(p => p.type === 'description') ? probes.filter(p => p.type === 'description') : probes;
  const hit = (idx, list) => list.filter(p => idx.search(p.q).includes(d.i)).length;
  const th = hit(T, strong), ah = hit(A, strong);
  const ty = t => { const p = probes.find(x => x.type === t); return p ? (A.search(p.q).includes(d.i) ? 'yes' : 'no') : ''; };
  // CROWDED = its description is made of common words (many other listings match as well as it does), so nothing about it
  // is distinctive enough to surface it. That is a DATA gap (add its real programs/services), not a search bug.
  // BURIED = it has a distinctive word (<= TOP listings share it) yet still ranked below the top results, because other listings
  // repeat common words more. That is a RANKING weakness (title weight / repeated words), fixable in the search, not in the data.
  const usedDesc = strong[0]?.type === 'description';
  const status = !strong.length ? 'UNTESTABLE' : ah > 0 ? (th === 0 ? 'ONLY_VIA_FULL_TEXT' : 'findable') : (usedDesc && rarestDf > TOP ? 'CROWDED_GENERIC_TEXT' : 'BURIED');
  return { id: r.id || d.i + 1, name: r.name, county: r.county, category: r.category || '', category_source: r.__catsrc || (r.category ? 'master' : ''), flags: flags.join('; '), probe_basis: strong[0]?.type || '', title_only_hits: th, full_text_hits: ah, found_by_description: ty('description'), found_by_category: ty('category'), found_by_city_category: ty('city_category'), status };
});
console.log(`listing probes done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// ---- 2) plain-language probes (how residents actually type)
const plainFile = arg('plain', fs.existsSync('plain_probes.json') ? 'plain_probes.json' : null);
let plain = [];
if (plainFile) {
  const hayOf = id => (docs[id].r.name + ' ' + (docs[id].r.category || '') + ' ' + (docs[id].r.description || '')).toLowerCase();
  plain = readJSON(plainFile).probes.map(p => {
    const rel = idx => idx.search(p.q).filter(id => p.expect_terms.some(t => hayOf(id).includes(t)));
    const rt = rel(T), ra = rel(A);
    return { query: p.q, title_pass: rt.length ? 'yes' : 'NO', full_text_pass: ra.length ? 'yes' : 'NO', relevant_in_top: ra.length, top3: A.search(p.q, 3).map(id => docs[id].r.name).join(' | ') };
  });
}

// ---- 3) situations sheet as a real-phrasing probe set (thousands of probes, graded per category)
const sitFile = arg('situations', null); let sit = [];
if (sitFile) {
  const sheet = parseCSV(fs.readFileSync(sitFile, 'utf8')); const cols = Object.keys(sheet[0] || {});
  const tcol = ['title', 'situation', 'name', 'query'].find(c => cols.includes(c)), ccol = cols.find(c => /categor/.test(c));
  if (!tcol || !ccol) { console.error(`--situations needs a title column and a category column. Found: ${cols.join(', ')}`); process.exit(1); }
  const termsFile = arg('category-terms', 'category_terms.json');
  if (!fs.existsSync(termsFile)) { console.error(`${termsFile} not found. It is a canonical input that is not in the repo (CLAUDE.md section 4): stop and ask the desk; never invent one.`); process.exit(1); }   // F-19
  const terms = readJSON(termsFile);
  const hayOf = id => (docs[id].r.name + ' ' + (docs[id].r.category || '') + ' ' + (docs[id].r.description || '')).toLowerCase();
  for (const row of sheet) {
    const cats = String(row[ccol]).split(';').map(x => x.trim()).filter(Boolean);
    const want = [...new Set(cats.flatMap(c => terms[c] || []))]; if (!want.length) continue;
    const ra = A.search(row[tcol]).filter(id => want.some(t => hayOf(id).includes(t)));
    const rt = T.search(row[tcol]).filter(id => want.some(t => hayOf(id).includes(t)));
    sit.push({ situation: row[tcol], categories: cats.join('; '), title_pass: rt.length ? 'yes' : 'NO', full_text_pass: ra.length ? 'yes' : 'NO', relevant_in_top: ra.length, top3: A.search(row[tcol], 3).map(id => docs[id].r.name).join(' | ') });
  }
}

fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/blind_spots.csv', toCSV(out, out.length ? Object.keys(out[0]) : ['id', 'name', 'county', 'category', 'category_source', 'flags', 'probe_basis', 'title_only_hits', 'full_text_hits', 'found_by_description', 'found_by_category', 'found_by_city_category', 'status']));   // F-19: zero rows
if (plain.length) fs.writeFileSync('out/plain_language.csv', toCSV(plain, Object.keys(plain[0])));
const c = s => out.filter(o => o.status === s).length;
console.log(`\n${N} listings (${withCat} have a category${catFile ? `, ${attached} attached from the situations sheet` : ''}), top-${TOP} per probe`);
console.log(`  findable by a title search AND full text: ${c('findable')}   (probes avoid title words on purpose, so ~0 is expected)`);
console.log(`  findable via full text only:             ${c('ONLY_VIA_FULL_TEXT')}`);
console.log(`  CROWDED (generic description):           ${c('CROWDED_GENERIC_TEXT')}   <- fix the DATA: nothing distinctive to find it by`);
console.log(`  BURIED despite a distinctive word:       ${c('BURIED')}   <- ranking weakness: fix in the SEARCH`);
console.log(`  untestable (no category or description): ${c('UNTESTABLE')}   <- thinnest records`);
console.log(`  generic titles: ${out.filter(o => o.flags.includes('generic_title')).length} | no location: ${out.filter(o => o.flags.includes('no_location')).length} | thin description: ${out.filter(o => o.flags.includes('thin_description')).length} | no category: ${out.filter(o => o.flags.includes('no_category')).length}`);
if (plain.length) {
  console.log(`\nPLAIN-LANGUAGE probes: ${plain.filter(p => p.full_text_pass === 'yes').length}/${plain.length} pass full-text, ${plain.filter(p => p.title_pass === 'yes').length}/${plain.length} pass title-only`);
  plain.filter(p => p.full_text_pass !== 'yes').forEach(p => console.log('  FAIL:', p.query));
}
if (sit.length) {
  fs.writeFileSync('out/situations_audit.csv', toCSV(sit, Object.keys(sit[0])));
  console.log(`\nSITUATION probes (real resident phrasing): ${sit.filter(p => p.full_text_pass === 'yes').length}/${sit.length} return a relevant listing in the top ${TOP} (full text); ${sit.filter(p => p.title_pass === 'yes').length}/${sit.length} for title-only`);
  const by = {}; sit.forEach(p => p.categories.split('; ').forEach(c => { (by[c] = by[c] || { n: 0, ok: 0 }).n++; if (p.full_text_pass === 'yes') by[c].ok++; }));
  console.log('  weakest categories (pass rate):'); Object.entries(by).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 8).forEach(([c, v]) => console.log(`    ${String(Math.round(100 * v.ok / v.n) + '%').padStart(4)}  ${c} (${v.n})`));
}
console.log('\nWrote out/blind_spots.csv' + (plain.length ? ', out/plain_language.csv' : ''));
