// Step 4: the trust gate. Plain code, no AI.
// A service, a situation "yes", or a detail is CONFIRMED only if its quote appears word for word (after light normalization)
// on the org's own page it cites. v2.2 adds situations, details, the four hold reasons and the own-source conflict flag.
//
// Outputs:
//   out/verified_services.json   confirmed services (as before)
//   out/outside_candidates.csv   situation answers for orgs with NO listing ids: state NEW CANDIDATE, quote verified on the org's own page (R-3); 7_enrich stages them for review
//   out/situation_matches.csv    confirmed situation answers: county, situation id, org, listing ids, quote, source url, date
//   out/verified_details.json    confirmed details per org (hours, phone, address, email, who, how_to_get) — only what is published
//   out/holds.csv                every org that could not be confirmed, with ONE of the four valid hold reasons
//   out/flags.csv                ONLY where the org's OWN sources conflict with each other (the only valid flag)
//   out/rejected.json            item-level rejections (a bad quote drops that ONE item; it never holds the whole listing)
//                                canonical v2.2.5p adds: a situation "yes" for an org with no listing ids is rejected here
//                                with reason "blank listing IDs" (org, situation, quote and url preserved) — never a blank MATCHED row
import fs from 'node:fs';
import { readJSON, writeJSON, normText, toCSV, HOLD, arg, parseReply, dateNY } from './lib.mjs';

const tax = readJSON(arg('taxonomy', 'taxonomy.json')).tags;
const orgs = readJSON('data/orgs.json');
const queue = fs.existsSync(arg('queue', 'out/queue.json')) ? readJSON(arg('queue', 'out/queue.json')) : {};
const today = dateNY();   // R-2: America/New_York
const verified = [], rejected = [], sits = [], outside = [], details = {}, holds = [], flags = [];
const DETAIL_FIELDS = ['hours', 'phone', 'address', 'email', 'who', 'how_to_get'];
const digitsIn = s => String(s || '').replace(/\D/g, '');
// phone numbers found in a text, each as exactly 10 digits, with number boundaries (so "607-555-1234 ext. 5678" can't yield 5551234567)
const PHONE_RX = /(?<![\d-])(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?![\d])/g;
const phonesIn = s => [...String(s || '').matchAll(PHONE_RX)].map(m => m[1] + m[2] + m[3]);
const MAXQ = 300;

for (const o of orgs) {
  const pf = `data/pages/${o.org_id}.json`, rf = `data/responses/${o.org_id}.json`;
  if (!fs.existsSync(pf)) continue;
  const rec = readJSON(pf);
  if (rec.status !== 'ok') {
    const why = rec.status === 'needs_person' ? 'social page only — a person reads the org\'s own Facebook/Instagram'
      : rec.status === 'no_site' ? 'no website on record — published phone is the fallback route' : rec.status;
    holds.push({ org_id: o.org_id, org: o.name, county: o.county, listing_ids: (o.listing_ids || []).join(' '), hold_reason: HOLD.NOT_READ, detail: why });
    continue;
  }
  if (!fs.existsSync(rf)) { holds.push({ org_id: o.org_id, org: o.name, county: o.county, listing_ids: (o.listing_ids || []).join(' '), hold_reason: HOLD.NOT_READ, detail: 'pages fetched, not yet extracted (run 3_extract)' }); continue; }
  let resp;
  try { resp = parseReply(fs.readFileSync(rf, 'utf8')); if (!resp || typeof resp !== 'object' || Array.isArray(resp)) throw new Error('reply is not an object'); }
  catch { rejected.push({ org_id: o.org_id, reason: 'response_not_valid_json' }); holds.push({ org_id: o.org_id, org: o.name, county: o.county, listing_ids: (o.listing_ids || []).join(' '), hold_reason: HOLD.NOT_READ, detail: 'extractor reply was not valid JSON; re-run 3_extract for this org' }); continue; }
  // F-03: a reply with the wrong shape never aborts the run. A wrong-typed field is dropped as one item; list entries that are not objects are skipped.
  for (const f of ['services', 'situations', 'conflicts']) {
    if (resp[f] === undefined) continue;
    if (!Array.isArray(resp[f])) { rejected.push({ org_id: o.org_id, field: f, reason: 'response_field_not_a_list', hold: HOLD.UNSUPPORTED }); resp[f] = []; }
    resp[f] = resp[f].filter(x => x && typeof x === 'object' && !Array.isArray(x));
  }
  if (resp.details !== undefined && (!resp.details || typeof resp.details !== 'object' || Array.isArray(resp.details))) { rejected.push({ org_id: o.org_id, field: 'details', reason: 'response_field_not_an_object', hold: HOLD.UNSUPPORTED }); resp.details = {}; }
  for (const c of resp.conflicts || []) { if (!Array.isArray(c.values)) c.values = []; if (!Array.isArray(c.urls)) c.urls = []; }
  const pageText = new Map(rec.pages.map(p => [p.url.replace(/\/$/, ''), normText(p.text)]));
  const onPage = (quote, url) => {
    const q = normText(quote);
    if (q.length < 8) return 'quote_too_short';
    if (q.length > MAXQ) return 'quote_too_long';
    const cited = pageText.get(String(url || '').replace(/\/$/, ''));
    if (cited === undefined) return 'cited_url_not_fetched';
    return cited.includes(q) ? null : 'quote_not_found_on_cited_page';
  };
  // services
  const seen = new Set();
  for (const s of resp.services || []) {
    if (!tax[s.tag]) { rejected.push({ org_id: o.org_id, tag: s.tag, quote: s.quote, reason: 'tag_not_in_taxonomy', hold: HOLD.UNSUPPORTED }); continue; }
    const bad = onPage(s.quote, s.url); if (bad) { rejected.push({ org_id: o.org_id, tag: s.tag, quote: s.quote, reason: bad, hold: HOLD.UNSUPPORTED }); continue; }
    const key = s.tag + '|' + normText(s.quote); if (seen.has(key)) continue; seen.add(key);
    verified.push({ org_id: o.org_id, org: o.name, county: o.county, listing_ids: o.listing_ids, tag: s.tag, service: s.name, evidence_quote: s.quote, source_url: s.url, verified_on: today });
  }
  // situations (only ids this org was asked about)
  const asked = new Map((queue[o.org_id]?.situations || []).map(s => [s.id, s]));
  for (const s of resp.situations || []) {
    if (s.answer !== 'yes') continue;
    const q = asked.get(s.id); if (!q) { rejected.push({ org_id: o.org_id, situation: s.id, reason: 'situation_not_asked' }); continue; }
    const bad = onPage(s.quote, s.url); if (bad) { rejected.push({ org_id: o.org_id, situation: s.id, quote: s.quote, reason: bad, hold: HOLD.UNSUPPORTED }); continue; }
    // desk patch (canonical v2.2.5p, Dec 6): a "yes" for an org with NO listing ids can never be a match — there is no listing to match it to.
    // Reject the item with the named reason and keep the evidence; never write a MATCHED row with blank listing_ids.
    // R-3 mechanism fix: the evidence is kept as a NEW CANDIDATE row in its own file (out/outside_candidates.csv) so 7_enrich can stage it for review.
    if (!(o.listing_ids || []).map(String).filter(id => id.trim()).length) { rejected.push({ org_id: o.org_id, org: o.name, county: o.county, situation: s.id, situation_title: q.title, quote: s.quote, source_url: s.url, reason: 'blank listing IDs' });
      outside.push({ county: q.county, situation_id: s.id, situation: q.title, state: 'NEW CANDIDATE', org_id: o.org_id, org: o.name, quote: s.quote, source_url: s.url, verified_on: today }); continue; }
    sits.push({ county: q.county, situation_id: s.id, situation: q.title, state: 'MATCHED', org_id: o.org_id, org: o.name, listing_ids: (o.listing_ids || []).join(' '), quote: s.quote, source_url: s.url, verified_on: today });
  }
  // details: the quote must be on the page AND must actually contain the value (phones compared by digits)
  const d = {};
  for (const f of DETAIL_FIELDS) {
    const x = resp.details?.[f]; if (!x || !x.value || /^(unknown|n\/?a|none|call)/i.test(String(x.value).trim())) continue;
    const bad = onPage(x.quote, x.url); if (bad) { rejected.push({ org_id: o.org_id, detail: f, quote: x.quote, reason: bad, hold: HOLD.UNSUPPORTED }); continue; }
    // the WHOLE value must sit inside its quote (phones: one of the quote's own numbers, by boundaries)
    const inQuote = f === 'phone' ? phonesIn(x.quote).includes(digitsIn(x.value).slice(-10)) && digitsIn(x.value).length >= 10
      : normText(x.quote).includes(normText(x.value));
    if (!inQuote) { rejected.push({ org_id: o.org_id, detail: f, value: x.value, reason: 'value_not_in_its_quote', hold: HOLD.UNSUPPORTED }); continue; }
    // field guards: a fax number is not the phone; a PO box is not a street address
    // F-02: for a phone, locate the number inside the quote BY ITS DIGITS (so 607-555-0199 and (607) 555-0199 are the same number), then look at the words just before it
    let nq = normText(x.quote), at = nq.indexOf(normText(x.value).slice(0, 12)), before;
    if (f === 'phone') {
      const want = digitsIn(x.value).slice(-10), q = String(x.quote);
      const hit = [...q.matchAll(PHONE_RX)].find(m => m[1] + m[2] + m[3] === want);
      before = hit ? normText(q.slice(Math.max(0, hit.index - 25), hit.index)) : '';
    } else before = at > -1 ? nq.slice(Math.max(0, at - 25), at) : '';
    if (f === 'phone' && /fax|facsimile/.test(before)) { rejected.push({ org_id: o.org_id, detail: f, value: x.value, reason: 'fax_number_not_phone', hold: HOLD.UNSUPPORTED }); continue; }
    if (f === 'address' && /\bp\.?\s?o\.?\s?box\b/.test(normText(x.value))) { rejected.push({ org_id: o.org_id, detail: f, value: x.value, reason: 'po_box_is_mailing_only', hold: HOLD.UNSUPPORTED }); continue; }
    d[f] = { value: x.value, quote: x.quote, source_url: x.url, verified_on: today };
  }
  if (Object.keys(d).length) details[o.org_id] = { org: o.name, county: o.county, listing_ids: o.listing_ids, ...d };
  // the ONLY valid flag: the org's own pages disagree. Both values must really be on the org's own pages.
  for (const c of resp.conflicts || []) {
    const vals = (c.values || []).filter((v, k) => { const u = (c.urls || [])[k]; const t = pageText.get(String(u || '').replace(/\/$/, '')); return t && t.includes(normText(v).slice(0, 40)); });
    if (vals.length >= 2) flags.push({ org_id: o.org_id, org: o.name, county: o.county, field: c.field, values: vals.join(' | '), urls: (c.urls || []).join(' | '), note: 'org\'s own sources conflict — take the org site\'s main page version and file; flag stays on the record' });
  }
  if (!(resp.services || []).length && !(resp.situations || []).some(s => s.answer === 'yes') && !Object.keys(d).length)
    holds.push({ org_id: o.org_id, org: o.name, county: o.county, listing_ids: (o.listing_ids || []).join(' '), hold_reason: HOLD.UNSUPPORTED, detail: 'pages read, nothing confirmable found — NOT proof they lack services; check by hand or re-read with --render' });
}
fs.mkdirSync('out', { recursive: true });
writeJSON('out/verified_services.json', verified);
writeJSON('out/verified_details.json', details);
writeJSON('out/rejected.json', rejected);
fs.writeFileSync('out/outside_candidates.csv', toCSV(outside, ['county', 'situation_id', 'situation', 'state', 'org_id', 'org', 'quote', 'source_url', 'verified_on']));
fs.writeFileSync('out/situation_matches.csv', toCSV(sits, ['county', 'situation_id', 'situation', 'state', 'org_id', 'org', 'listing_ids', 'quote', 'source_url', 'verified_on']));
fs.writeFileSync('out/holds.csv', toCSV(holds, ['org_id', 'org', 'county', 'listing_ids', 'hold_reason', 'detail']));
fs.writeFileSync('out/flags.csv', toCSV(flags, ['org_id', 'org', 'county', 'field', 'values', 'urls', 'note']));
const hc = holds.reduce((m, h) => (m[h.hold_reason] = (m[h.hold_reason] || 0) + 1, m), {});
console.log(`${verified.length} services confirmed, ${sits.length} situation matches confirmed, ${Object.keys(details).length} orgs with confirmed details.`);
console.log(`${rejected.length} single items dropped (bad or missing quote — the rest of each listing still files). ${flags.length} own-source conflicts flagged.`);
console.log(`Holds by reason: ${Object.entries(hc).map(([k, v]) => `${k} ${v}`).join(' · ') || 'none'}`);
