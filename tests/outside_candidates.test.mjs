// R-3: the outside-candidates path stays. An org with no listing ids that answers an open situation with a verified quote is staged
// as a NEW CANDIDATE for review; it is never written as a blank-ID MATCHED row.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, get, exists, run, runVerify, org, okPage, parseCsv } from './helpers.mjs';

const URL1 = 'https://example.invalid/services', T = 'We run a Food Pantry every Tuesday';
const queue = { N1: { situations: [{ id: 'S0001', title: 'Hungry at night', county: 'Broome' }] } };
const reply = { situations: [{ id: 'S0001', answer: 'yes', quote: T, url: URL1 }] };
const outsideOrg = { ...org('N1'), listing_ids: [] };

describe('R-3: 4_verify keeps the evidence for an org with no listing ids', () => {
  const r = runVerify([{ org: outsideOrg, page: okPage(URL1, T + '.'), reply }], { queue });
  test('no MATCHED row is written', () => assert.equal(r.sits.length, 0));
  test('the item is still rejected with the named reason', () => assert.ok(r.rejected.some(x => x.reason === 'blank listing IDs')));
  test('out/outside_candidates.csv carries it as NEW CANDIDATE with the quote and source', () => {
    const rows = parseCsv(get(r.dir, 'out/outside_candidates.csv'));
    assert.equal(rows.length, 1); assert.equal(rows[0].state, 'NEW CANDIDATE'); assert.equal(rows[0].org_id, 'N1'); assert.equal(rows[0].quote, T); assert.equal(rows[0].source_url, URL1);
  });
  test('a quote that is NOT on the page is not staged', () => {
    const bad = runVerify([{ org: outsideOrg, page: okPage(URL1, 'Nothing relevant here at all.'), reply }], { queue });
    assert.equal(parseCsv(get(bad.dir, 'out/outside_candidates.csv')).length, 0);
  });
  test('an org that HAS listing ids never lands in the outside file', () => {
    const ok = runVerify([{ org: org('N1'), page: okPage(URL1, T + '.'), reply }], { queue });
    assert.equal(ok.sits.length, 1); assert.equal(parseCsv(get(ok.dir, 'out/outside_candidates.csv')).length, 0);
  });
});

describe('R-3: 7_enrich stages them for review', () => {
  test('outside_candidates_review.csv gets the row; no master is touched', () => {
    const v = runVerify([{ org: outsideOrg, page: okPage(URL1, T + '.'), reply }], { queue });
    put(v.dir, 'broome_master.csv', 'id,title,what,who,address,phone,hours,website,email\nP-9,Other,x,,,,,,\n');
    const before = get(v.dir, 'broome_master.csv');
    const e = run('7_enrich.mjs', ['broome_master.csv'], v.dir); assert.equal(e.status, 0, e.stderr);
    assert.match(e.stdout, /1 outside situation matches staged/);
    const rows = parseCsv(get(v.dir, 'out/outside_candidates_review.csv'));
    assert.equal(rows.length, 1); assert.equal(rows[0].state, 'NEW CANDIDATE'); assert.equal(rows[0].org_id, 'N1');
    assert.equal(get(v.dir, 'broome_master.csv'), before);
  });
});
