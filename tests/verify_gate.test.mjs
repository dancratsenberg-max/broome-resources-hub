// P0 regression: the 4_verify trust gate. A quote must appear word for word on the org's own cited page.
// Tests marked `todo` assert the CORRECT behaviour for a known defect (see docs/mechanic-report.md);
// they report as TODO until the fix branch lands, then the fix removes the todo flag.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { runVerify, org, okPage, exists } from './helpers.mjs';

const URL1 = 'https://example.invalid/services';
const PAGE = 'We run a Food Pantry every Tuesday. Call us at (607) 555-0142. Fax: (607) 555-0199. Our office is at 12 Main St, Binghamton, NY. Hours: Mon-Fri 9-5. Email help@example.invalid';
const svc = (quote, over = {}) => ({ tag: 'food_pantry', name: 'Food pantry', quote, url: URL1, ...over });
const one = (reply, o = org('A1'), extra = {}) => runVerify([{ org: o, page: okPage(URL1, PAGE), reply }], extra);

describe('4_verify: services', () => {
  test('confirms a service whose quote is on the cited page (case, spacing and smart quotes ignored)', () => {
    const r = one({ services: [svc('we run a  FOOD pantry every tuesday')] });
    assert.equal(r.res.status, 0); assert.equal(r.services.length, 1); assert.equal(r.services[0].tag, 'food_pantry');
    assert.equal(r.rejected.length, 0);
  });
  test('a bad quote drops that ONE item; the good one still files', () => {
    const r = one({ services: [svc('We run a Food Pantry every Tuesday'), svc('We feed everyone in the county for free')] });
    assert.equal(r.services.length, 1);
    assert.deepEqual(r.rejected.map(x => x.reason), ['quote_not_found_on_cited_page']);
    assert.equal(r.holds.length, 0, 'a listing with one confirmed item is not held');
  });
  test('quote too short and quote too long are rejected', () => {
    const r = one({ services: [svc('Food'), svc('x'.repeat(301))] });
    assert.deepEqual(r.rejected.map(x => x.reason).sort(), ['quote_too_long', 'quote_too_short']);
    assert.equal(r.services.length, 0);
  });
  test('a quote citing a page that was never fetched is rejected', () => {
    const r = one({ services: [svc('We run a Food Pantry every Tuesday', { url: 'https://example.invalid/other' })] });
    assert.deepEqual(r.rejected.map(x => x.reason), ['cited_url_not_fetched']);
  });
  test('a tag outside the taxonomy is rejected', () => {
    const r = one({ services: [svc('We run a Food Pantry every Tuesday', { tag: 'made_up_tag' })] });
    assert.deepEqual(r.rejected.map(x => x.reason), ['tag_not_in_taxonomy']);
  });
  test('a trailing slash on the cited url still matches the fetched page', () => {
    const r = one({ services: [svc('We run a Food Pantry every Tuesday', { url: URL1 + '/' })] });
    assert.equal(r.services.length, 1);
  });
});

describe('4_verify: situations', () => {
  const queue = { A1: { situations: [{ id: 'S0001', title: 'Hungry at night', county: 'Broome' }] } };
  const yes = (id = 'S0001') => ({ situations: [{ id, answer: 'yes', quote: 'We run a Food Pantry every Tuesday', url: URL1 }] });
  test('an asked situation with a good quote and listing ids becomes a MATCHED row', () => {
    const r = one(yes(), org('A1'), { queue });
    assert.equal(r.sits.length, 1); assert.equal(r.sits[0].state, 'MATCHED'); assert.equal(r.sits[0].situation_id, 'S0001');
    assert.equal(r.sits[0].listing_ids, 'P-0001');
  });
  test('a situation the org was not asked about is rejected', () => {
    const r = one(yes('S0099'), org('A1'), { queue });
    assert.equal(r.sits.length, 0); assert.deepEqual(r.rejected.map(x => x.reason), ['situation_not_asked']);
  });
  test('no_evidence is never recorded as a match', () => {
    const r = one({ situations: [{ id: 'S0001', answer: 'no_evidence' }], services: [svc('We run a Food Pantry every Tuesday')] }, org('A1'), { queue });
    assert.equal(r.sits.length, 0);
  });
  for (const ids of [[], [''], ['  ']]) {
    test(`v2.2.5p patch: a yes for an org with listing ids ${JSON.stringify(ids)} is rejected as "blank listing IDs", never a blank MATCHED row`, () => {
      const r = one(yes(), org('A1', { listing_ids: ids }), { queue });
      assert.equal(r.sits.length, 0);
      const rej = r.rejected.find(x => x.reason === 'blank listing IDs');
      assert.ok(rej, 'rejection is named'); assert.equal(rej.situation, 'S0001'); assert.ok(rej.quote && rej.source_url, 'evidence is preserved');
    });
  }
});

describe('4_verify: holds name exactly one of the four reasons', () => {
  const NOT_READ = 'Source not read', UNSUPPORTED = 'Unsupported description';
  test('needs_person (social page only) is held as Source not read', () => {
    const r = runVerify([{ org: org('B1'), page: { status: 'needs_person', pages: [] } }]);
    assert.equal(r.holds[0].hold_reason, NOT_READ); assert.match(r.holds[0].detail, /Facebook\/Instagram/);
  });
  test('no_site is held as Source not read', () => {
    const r = runVerify([{ org: org('B2'), page: { status: 'no_site', pages: [] } }]);
    assert.equal(r.holds[0].hold_reason, NOT_READ); assert.match(r.holds[0].detail, /no website on record/);
  });
  test('pages fetched but no response yet is held as Source not read', () => {
    const r = runVerify([{ org: org('B3'), page: okPage(URL1, PAGE) }]);
    assert.equal(r.holds[0].hold_reason, NOT_READ); assert.match(r.holds[0].detail, /3_extract/);
  });
  test('read, nothing confirmable is Unsupported description, and says it is NOT proof they lack services', () => {
    const r = one({ services: [], situations: [], details: {} }, org('B4'));
    assert.equal(r.holds[0].hold_reason, UNSUPPORTED); assert.match(r.holds[0].detail, /NOT proof/);
  });
  test('an invalid-JSON reply is rejected and held, and the run carries on to the next org', () => {
    const r = runVerify([
      { org: org('B5'), page: okPage(URL1, PAGE), reply: 'Sorry, I cannot do that.' },
      { org: org('B6'), page: okPage(URL1, PAGE), reply: { services: [svc('We run a Food Pantry every Tuesday')] } }]);
    assert.equal(r.res.status, 0);
    assert.ok(r.rejected.some(x => x.org_id === 'B5' && x.reason === 'response_not_valid_json'));
    assert.equal(r.holds.filter(h => h.org_id === 'B5').length, 1);
    assert.equal(r.services.length, 1);
  });
  test('a reply wrapped in a code fence or chatter still parses', () => {
    const body = JSON.stringify({ services: [svc('We run a Food Pantry every Tuesday')] });
    assert.equal(one('```json\n' + body + '\n```').services.length, 1);
    assert.equal(one('Here you go:\n' + body + '\nHope that helps.').services.length, 1);
  });
});

describe('4_verify: details', () => {
  const det = (f, value, quote) => ({ details: { [f]: { value, quote, url: URL1 } } });
  test('phone: the value must be one of the quote\'s own numbers', () => {
    const ok = one(det('phone', '(607) 555-0142', 'Call us at (607) 555-0142.'));
    assert.equal(ok.details.A1.phone.value, '(607) 555-0142');
    const bad = one(det('phone', '(607) 555-9999', 'Call us at (607) 555-0142.'));
    assert.ok(bad.rejected.some(x => x.reason === 'value_not_in_its_quote'));
  });
  test('"unknown", "n/a", "none" and "call" values are skipped, not stored', () => {
    for (const v of ['unknown', 'N/A', 'none', 'call for hours']) {
      const r = one(det('hours', v, 'Hours: Mon-Fri 9-5.'));
      assert.equal(Object.keys(r.details).length, 0, v);
    }
  });
  test('a PO box is not a street address', () => {
    const t = 'Mail to PO Box 12, Binghamton';
    const r = runVerify([{ org: org('C1'), page: okPage(URL1, t), reply: det('address', 'PO Box 12, Binghamton', t) }]);
    assert.ok(r.rejected.some(x => x.reason === 'po_box_is_mailing_only'));
  });
  test('fax guard: a fax number quoted as "Fax: <number>" is not the phone', () => {
    const r = one(det('phone', '(607) 555-0199', 'Fax: (607) 555-0199'));
    assert.ok(r.rejected.some(x => x.reason === 'fax_number_not_phone'));
    assert.equal(r.details && r.details.A1, undefined);
  });
  test('F-02: a fax number is rejected even when the value is formatted differently from the quote', { todo: 'F-02: guard looks for the value text inside the quote, so 607-555-0199 vs (607) 555-0199 slips through' }, () => {
    const p = 'Fax 607-555-0199 for referrals';
    const r = runVerify([{ org: org('F2'), page: okPage(URL1, p), reply: det('phone', '(607) 555-0199', p) }]);
    assert.ok(r.rejected.some(x => x.reason === 'fax_number_not_phone'), 'fax must not be confirmed as the phone');
  });
});

describe('4_verify: own-source conflicts', () => {
  const two = { org: org('D1'), page: { status: 'ok', pages: [{ url: 'https://example.invalid/a', text: 'Open Mon-Fri 9 to 5 at our main office.' }, { url: 'https://example.invalid/b', text: 'Open Tue-Sat 10 to 6 at the annex.' }] } };
  test('flags a conflict only when BOTH values are on the org\'s own pages', () => {
    const r = runVerify([{ ...two, reply: { conflicts: [{ field: 'hours', values: ['Open Mon-Fri 9 to 5', 'Open Tue-Sat 10 to 6'], urls: ['https://example.invalid/a', 'https://example.invalid/b'] }] } }]);
    assert.equal(r.flags.length, 1); assert.equal(r.flags[0].field, 'hours');
  });
  test('no flag when one of the values is not actually on its page', () => {
    const r = runVerify([{ ...two, reply: { conflicts: [{ field: 'hours', values: ['Open Mon-Fri 9 to 5', 'Open Sundays only'], urls: ['https://example.invalid/a', 'https://example.invalid/b'] }] } }]);
    assert.equal(r.flags.length, 0);
  });
});

describe('4_verify: robustness', () => {
  test('F-03: a reply that parses to null must not abort the whole run', { todo: 'F-03: resp.services on null throws a TypeError at 4_verify line 60 and no outputs are written' }, () => {
    const r = runVerify([
      { org: org('E1'), page: okPage(URL1, PAGE), reply: 'null' },
      { org: org('E2'), page: okPage(URL1, PAGE), reply: { services: [svc('We run a Food Pantry every Tuesday')] } }]);
    assert.equal(r.res.status, 0, r.res.stderr.split('\n').slice(0, 3).join(' | '));
    assert.equal(r.services && r.services.length, 1, 'the good org still files');
  });
  test('F-03: a reply whose fields are the wrong type must not abort the whole run', { todo: 'F-03: a non-array services field is not iterable and throws' }, () => {
    const r = runVerify([
      { org: org('E3'), page: okPage(URL1, PAGE), reply: { services: 5 } },
      { org: org('E4'), page: okPage(URL1, PAGE), reply: { services: [svc('We run a Food Pantry every Tuesday')] } }]);
    assert.equal(r.res.status, 0, r.res.stderr.split('\n').slice(0, 3).join(' | '));
    assert.equal(r.services && r.services.length, 1);
  });
  test('every output file is written on a normal run', () => {
    const r = one({ services: [svc('We run a Food Pantry every Tuesday')] });
    assert.equal(r.res.status, 0);
    for (const f of ['verified_services.json', 'verified_details.json', 'rejected.json', 'situation_matches.csv', 'holds.csv', 'flags.csv']) assert.ok(exists(r.dir, 'out/' + f), f);
  });
});
