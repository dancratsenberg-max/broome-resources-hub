// Step 8 (run before 2_fetch): turn the situation ledger into a fetch queue.
// Each org gets the list of OPEN situations its listings might answer, and the words to look for on its site.
// Usage: node 8_queue.mjs ledger.csv [broome_master.csv jefferson_master.csv tioga_master.csv] [--engine pass1.json] [--dict search_dictionary.json] [--top 5] [--max-per-org 25] [--county Jefferson] [--states "STILL OPEN"]
// --dict (v2.2.4): the regional search dictionary. A situation's words spot needs ("behind on rent" -> rent help); the need's local
//   agency and program names (Neighbors of Watertown, STEHP, HEAP ...) then FIND master listings that carry those names, even when the
//   listing never uses the resident's words. The dictionary only suggests WHICH listings to check; it is never a source for what they say.
// Each org gets at most --max-per-org situations (crew-researched leads first, then the engine's strongest), so prompts stay sharp.
// Needs data/orgs.json from 1_group.mjs (so listing ids map to organizations).
// Writes: out/queue.json  { org_id: { county, name, website, listing_ids, situations:[{id,title,county}], terms:[...] } }
//         out/queue_orgs.txt (one org_id per line, most situations first) and out/queue_summary.txt
import fs from 'node:fs';
import { parseCSV, readJSON, arg, idRegex, strayIds } from './lib.mjs';

const ledgerFile = process.argv.slice(2).find(a => !a.startsWith('--') && /\.csv$/i.test(a));
if (!ledgerFile) { console.error('usage: node 8_queue.mjs ledger.csv [--engine pass1.json] [--top 5]'); process.exit(1); }
const top = +arg('top', 5), maxPer = +arg('max-per-org', 25), countyF = arg('county', null), engineFile = arg('engine', null), dictFile = arg('dict', null);
const states = new Set(String(arg('states', 'STILL OPEN')).split(',').map(s => s.trim().toUpperCase()));

// resident words -> extra provider words to look for (kept short on purpose; the AI reader does the real matching)
const STOP = new Set(`i im i'm my me we our you your a an the and or but to for of in on at by with from as is are was be been being it its it's this that
these those there here what which who how when where why can can't cant cannot don't dont do does did not no need needs want wants help get got getting
have has had just some any someone something anyone thing things know find looking look like would could should will about out up into over after before
still also only very too more most other than then so if because while right now today place way make made one two new use used go going keep kept say
said tell told sure ask asked lot really back home time day free cheap afford`.split(/\s+/));
const SYN = { hungry: ['food', 'meal', 'pantry'], kids: ['children', 'youth'], teeth: ['dental'], glasses: ['eyeglasses', 'vision'], lawyer: ['legal', 'attorney'],
  job: ['employment'], car: ['vehicle', 'auto'], baby: ['infant', 'newborn'], pills: ['prescription', 'medication'], heat: ['heating', 'heap'],
  rent: ['rental', 'housing'], ride: ['transportation'], laundry: ['laundry'], coat: ['coats', 'clothing'], clothes: ['clothing'], shower: ['showers'],
  sleep: ['shelter'], drunk: ['alcohol'], drinking: ['alcohol'], older: ['senior'], elderly: ['senior'], bills: ['utility', 'assistance'], doctor: ['medical', 'clinic'] };
const termsOf = title => { const out = new Set();
  for (let w of title.toLowerCase().match(/[a-z][a-z'-]+/g) || []) { w = w.replace(/^'|'$/g, ''); if (STOP.has(w) || w.length < 4) continue; out.add(w.replace(/s$/, '')); (SYN[w] || []).forEach(s => out.add(s)); }
  return [...out]; };

const orgs = readJSON('data/orgs.json');
// v2.2.3 (idea from the crew's rank_candidates.mjs, adapted):
//  - orgs already confirmed for some situation (ledger MATCHED rows) get +60: their site is known-good and worth reading for more
//  - listings whose description is only a directory template ("X: Aging services — Program types: ...", "Programs: Food Distribution; Vivery...")
//    get -40 unless a crew lead points at them, so they stop crowding out real candidates. Real services (meals, aging) are NOT demoted by topic.
const TEMPLATE = /(services?|Program types?)\s*[—:-]\s*Program types:|^Programs?:\s|TaxExemptWorld profile|Vivery\/AccessFood|^(Employer or industrial business|Sports facility|Charity organization) in /i;
const masterWhat = new Map(), masterRows = [];
// v2.2.5 (Scott): masters can be named with --masters a.csv,b.csv,c.csv; a missing/unreadable file or a name with no county in it stops the run.
const mArg = arg('masters', null);
const masterFiles = mArg ? String(mArg).split(',').map(x => x.trim()).filter(Boolean) : process.argv.slice(2).filter(a => /master\.csv$/i.test(a));
const die = m => { console.error('STOP: ' + m); process.exit(2); };
if (dictFile && !masterFiles.length) die('--dict needs the master CSVs (pass them by name, or --masters a.csv,b.csv,c.csv). Nothing was written.');
if (!masterFiles.length) console.warn('NOTE: no master CSVs given: template rows cannot be spotted and --dict is off.');
for (const f of masterFiles) {
  if (!fs.existsSync(f)) die(`master file not found: ${f}`);
  const county = /broome/i.test(f) ? 'Broome' : /jefferson/i.test(f) ? 'Jefferson' : /tioga/i.test(f) ? 'Tioga' : null;
  if (!county) die(`cannot tell the county from the file name: ${f} (it must contain Broome, Jefferson or Tioga)`);
  for (const r of parseCSV(fs.readFileSync(f, 'utf8'))) { masterWhat.set(r.id, r.what || ''); masterRows.push({ id: r.id, county, title: r.title || '', what: r.what || '' }); } }
const isTemplate = id => TEMPLATE.test(masterWhat.get(id) || '') || /^JE-10\d{3}$/.test(id) && (masterWhat.get(id) || '').length < 140;
const orgOf = new Map(); orgs.forEach(o => (o.listing_ids || []).forEach(id => orgOf.set(String(id), o)));
const engine = engineFile ? new Map(readJSON(engineFile).map(e => [e.county + '|' + e.ID, e])) : new Map();


// ---------- v2.2.4: regional search dictionary ----------
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normQ = s => ' ' + String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9+]+/g, ' ').trim() + ' ';
const DICT = dictFile ? readJSON(dictFile) : null;
const dictStats = { spotted: 0, crisis: 0, newCand: 0, rescued: 0 };
let spotNeeds = () => [], dictCands = () => new Map(), isCrisis = () => false;
if (DICT) {
  const AMB = new Set(DICT.ambiguous || []);
  const crisis = (DICT.crisis_terms || []).filter(t => t.length > 3).map(normQ);
  isCrisis = title => { const q = normQ(title); return crisis.some(t => q.includes(t)); };
  const GENERIC_TAIL = /\s+(pantry|meal|narcan|glasses)$/i;
  const UMBRELLA = /^(St\.? Vincent de Paul|Catholic Charities.*|Salvation Army.*|YMCA.*|YWCA.*|CAPC.*|Community Action Planning Council|Rescue Mission|Tioga Opportunities|Children's Home|Boys & Girls Club|BOCES|UHS|United Health Services|Samaritan Medical Center|River Hospital|Carthage Area Hospital|Guthrie.*|Volunteers of America|Broome County Council of Churches|Watertown Urban Mission|Office for Aging|OFA)$/i;
  const DISTINCT_PROGRAMS = /^(HEAP|Emergency HEAP|ERAP|STEHP|EmPower\+|Project Share|Section 8|EPIC|NY Connects|SEPP|Solutions to End Homelessness|Emergency Rental Assistance|Home Energy Assistance Program)$/i;
  // one matcher per name: single words and acronyms are case-sensitive whole words (so "Achieve" the agency is not "achieve your goals")
  const matcher = n => { n = n.trim(); if (n.length < 3) return null;
    const one = !/\s/.test(n);
    return one ? new RegExp('(^|[^A-Za-z0-9])' + esc(n) + '([^A-Za-z0-9]|$)') : new RegExp('\\b' + esc(n).replace(/\\ /g, '\\s+') + '\\b', 'i'); };
  for (const c of DICT.clusters) {
    c._spot = c.resident_terms.filter(t => t.length > 2 || /^[a-z]{2}$/.test(t) === false).map(t => ({ t, amb: AMB.has(t), q: normQ(t) }));
    c._names = [];
    for (const n of c.local_names) for (const v of [n.name, n.name.replace(GENERIC_TAIL, ''), ...n.aliases]) { const m = matcher(v); if (m) c._names.push({ v, m, counties: new Set(n.counties) }); }
    for (const pt of c.program_terms) if (DISTINCT_PROGRAMS.test(pt)) { const m = matcher(pt); if (m) c._names.push({ v: pt, m, counties: null, program: true }); }
  }
  // index once: cluster -> county -> [{id, inTitle, names}]
  for (const c of DICT.clusters) { c._hits = {};
    for (const r of masterRows) { if (!r.county) continue; const got = [];
      let inTitle = false;
      for (const n of c._names) { if (n.counties && !n.counties.has(r.county)) continue;
        if (n.m.test(r.title)) { inTitle = true; got.push(n.v); } else if (n.m.test(r.what)) got.push(n.v); }
      if (got.length) (c._hits[r.county] ||= []).push({ id: r.id, inTitle, names: [...new Set(got)], text: normQ(r.title + ' ' + r.what) }); }
    // how many listings each name pulls in a county: a big agency (20 CAPC rows) must show it fits THIS need, a small one need not
    c._spread = {}; for (const [cty, hs] of Object.entries(c._hits)) for (const h of hs) for (const v of h.names) c._spread[cty + '|' + v] = (c._spread[cty + '|' + v] || 0) + 1;
    c._words = [...new Set(c.resident_terms.filter(t => t.length >= 4 && !AMB.has(t)).concat(c.program_terms.map(t => t.toLowerCase())))].map(normQ); }
  // v2.2.5 (Scott): words that describe WHO someone is (veteran, senior, youth ...) are not needs. Alone they spot a need only when the
  // situation also says what is wrong ("homeless veteran", "senior needs a ride"), not in "veteran business owner".
  const WHO = new Set(['veteran', 'veterans', 'vet', 'military', 'army', 'senior', 'seniors', 'senior citizen', 'elderly', 'aging', 'youth', 'student',
    'disabled', 'immigrant', 'refugee', 'teen', 'military spouse']);
  const NEEDWORD = /\b(homeless|housing|shelter|rent|evict\w*|benefit\w*|claim\w*|clinic|care|caregiv\w*|help|assist\w*|food|hungry|meals?|ride|transport\w*|ptsd|treatment|counsel\w*|job|work|pay|bills?|heat|legal|lawyer|doctor|medical|health|dental|support|aid|apply|application|card|id|records?|dd214|va|ssvf|hud-vash|discharge|lonely|isolat\w*|abuse|safe|unsafe)\b/;
  spotNeeds = title => { const q = normQ(title);
    return DICT.clusters.filter(c => { const hit = c._spot.filter(s => q.includes(s.q));
      const strong = hit.filter(s => !s.amb && !WHO.has(s.t));
      if (strong.length || hit.length >= 2) return true;
      return hit.some(s => WHO.has(s.t)) && NEEDWORD.test(q); }); };
  dictCands = (title, county) => { const out = new Map(); if (isCrisis(title)) { dictStats.crisis++; return out; }
    const needs = spotNeeds(title); if (needs.length) dictStats.spotted++;
    const own = termsOf(title).filter(t => t.length >= 4).map(t => ' ' + t);
    for (const c of needs) for (const h of c._hits[county] || []) {
      const fit = c._words.filter(w => h.text.includes(w)).length + own.filter(w => h.text.includes(w)).length;
      const big = Math.max(...h.names.map(v => c._spread[county + '|' + v] || 0)) > 3;
      if (big && !fit) continue;                     // one of many rows of a big agency, and nothing says it is the right program
      if (!fit && h.names.some(v => UMBRELLA.test(v))) continue;   // v2.2.5 (Scott): many-program / parish orgs must show a fitting word even on a title hit
      if (!h.inTitle && (isTemplate(h.id) || !fit)) continue;   // name only in a description: needs a fitting word too
      const p = fit ? 10 + (h.inTitle ? 10 : 0) + 5 * Math.min(3, fit) : 12;   // v2.2.5: a zero-fit title hit (12) always ranks below any fitting hit (25+)
      if (p > (out.get(h.id) || 0)) out.set(h.id, p); }
    return new Map([...out].sort((a, b) => b[1] - a[1]).slice(0, 8)); };
  const unused = []; for (const c of DICT.clusters) for (const n of c.local_names) {
    const anyHit = Object.values(c._hits).flat().some(h => h.names.includes(n.name) || h.names.includes(n.name.replace(GENERIC_TAIL, '')) || n.aliases.some(a => h.names.includes(a)));
    if (!anyHit) unused.push(n.name + ' [' + n.counties.join('/') + ']'); }
  fs.mkdirSync('out', { recursive: true });
  fs.writeFileSync('out/dict_names_not_in_masters.txt', '# Dictionary names that match NO master listing. Possible gaps for the outside hunt (Johnny), or names the dictionary got wrong. Not facts.\n' + unused.join('\n') + '\n');
}

// F-23: master ids are P-123, JE-10001 AND lettered ones (TI-K055, TI-DSS, JE-AER, JE-FRC); the pattern must take them all
// R-7: the ledger's desk columns govern where present; the worker columns (listings, evidence) fill only where the desk column is empty.
const deskOr = (r, desk, worker) => String(r[desk] || '').trim() ? r[desk] : (r[worker] || '');
const listingsOf = r => deskOr(r, 'desk_listings', 'listings'), evidenceOf = r => deskOr(r, 'desk_evidence', 'evidence');
const confirmedIds = new Set(); parseCSV(fs.readFileSync(ledgerFile, 'utf8')).filter(r => r.state === 'MATCHED').forEach(r => (listingsOf(r).match(idRegex()) || []).forEach(x => confirmedIds.add(x)));
const rows = parseCSV(fs.readFileSync(ledgerFile, 'utf8')).filter(r => states.has(String(r.state).toUpperCase()) && (!countyF || r.county === countyF));
const stray = new Set(); const Q = {}; let noCand = 0, pairs = 0, trimmed = 0; const cand = new Map(); // org_id -> [{prio, sit}]
for (const r of rows) {
  strayIds(listingsOf(r) + ' ' + evidenceOf(r)).forEach(x => stray.add(x));   // F-21: an id with an unknown prefix is reported, never dropped silently
  const crew = new Set(listingsOf(r).match(idRegex()) || []);
  const ev = new Set(evidenceOf(r).match(idRegex()) || []);
  const e = engine.get(r.county + '|' + r.id);
  const eng = new Map((e?.top || []).slice(0, top).map((t, k) => [t.id, (top - k) * 2 + t.score / 2 + String(t.hits || '').split(';').filter(Boolean).length * 3]));
  const dc = dictCands(r.situation || '', r.county);
  const ids = new Set([...crew, ...ev, ...eng.keys(), ...dc.keys()]);
  const best = new Map(); // org -> priority for this situation
  let otherSource = false;
  for (const id of ids) { const o = orgOf.get(id); if (!o) continue;
    const d = dc.get(id) || 0;
    let p = (crew.has(id) ? 100 : 0) + (confirmedIds.has(id) ? 60 : 0) + (eng.get(id) || (ev.has(id) ? 5 : 0)) + d;
    if (!crew.has(id) && isTemplate(id) && !d) p -= 40;   // a listing the dictionary found by the agency's own name is not a template guess
    if (d && !eng.has(id) && !crew.has(id) && !ev.has(id)) dictStats.newCand++;
    if (p <= 0) continue; // a template row with no other evidence is not worth a fetch
    if (p - d > 0) otherSource = true;
    best.set(o, Math.max(p, best.get(o) || 0)); }
  if (!best.size) { noCand++; continue; }
  if (!otherSource) dictStats.rescued++;
  for (const [o, p] of best) (cand.get(o) || cand.set(o, []).get(o)).push({ p, r });
}
for (const [o, list] of cand) {
  list.sort((a, b) => b.p - a.p); trimmed += Math.max(0, list.length - maxPer);
  const q = Q[o.org_id] = { county: o.county, name: o.name, website: o.website || '', listing_ids: o.listing_ids, situations: [], terms: [] };
  for (const { r } of list.slice(0, maxPer)) {
    q.situations.push({ id: r.id, county: r.county, title: r.situation }); pairs++;
    termsOf(r.situation || '').forEach(t => { if (!q.terms.includes(t)) q.terms.push(t); });
    if (!isCrisis(r.situation || '')) for (const c of spotNeeds(r.situation || '')) for (const t of c.program_terms) { const lt = t.toLowerCase(); if (!q.dict_terms?.includes(lt)) (q.dict_terms ||= []).push(lt); }
  }
}
// most situations first; orgs with a website before those without (no-site orgs still listed: they go to a person)
const order = Object.entries(Q).sort((a, b) => (!!b[1].website - !!a[1].website) || b[1].situations.length - a[1].situations.length);
// situation words first (25), then up to 8 program names from the dictionary (HEAP, STEHP ...) as page-hunting hints for 2_fetch
Object.values(Q).forEach(q => { q.terms = q.terms.slice(0, 25); for (const t of (q.dict_terms || []).slice(0, 8)) if (!q.terms.includes(t)) q.terms.push(t); delete q.dict_terms; });
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/queue.json', JSON.stringify(Object.fromEntries(order), null, 1));
fs.writeFileSync('out/queue_orgs.txt', order.map(([k]) => k).join('\n') + '\n');
const withSite = order.filter(([, q]) => q.website).length;
if (stray.size) console.warn(`WARNING (F-21): ${stray.size} ledger id(s) have a prefix the pipeline does not know (${[...stray].slice(0, 5).join(', ')}${stray.size > 5 ? ', ...' : ''}). They were NOT used. Prefixes live in lib.mjs ID_PREFIX_COUNTY; a new one needs a desk order.`);
const msg = `${rows.length} open situation rows read; ${rows.length - noCand} have candidate listings, ${noCand} have none (outside hunt).
${order.length} organizations queued (${withSite} with a website, ${order.length - withSite} without -> person or phone), ${pairs} org-situation pairs to check (${trimmed} weaker pairs trimmed by --max-per-org ${maxPer}).`;
const dmsg = DICT ? `\nDictionary: needs spotted in ${dictStats.spotted} situation rows; ${dictStats.newCand} listing candidates added that the engine/crew did not have; ${dictStats.rescued} situations now have a candidate ONLY because of the dictionary; ${dictStats.crisis} crisis-worded rows left unexpanded. Names with no master match: out/dict_names_not_in_masters.txt` : '';
fs.writeFileSync('out/queue_summary.txt', msg + dmsg + '\n'); console.log(msg + dmsg);
