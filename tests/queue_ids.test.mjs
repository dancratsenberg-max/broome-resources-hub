// F-23: ledger rows that name a lettered master id (TI-K055, TI-DSS, JE-AER, JE-FRC) must reach the queue.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, getJSON, run, org } from './helpers.mjs';

function queueFor(listingId) {
  const dir = mkWork('brh-queue-');
  put(dir, 'data/orgs.json', [{ ...org('Q1'), county: 'Tioga', listing_ids: [listingId] }]);
  put(dir, 'ledger.csv', `county,id,situation,state,listings,evidence\nTioga,S0001,Help paying a heating bill,STILL OPEN,${listingId},\n`);
  const r = run('8_queue.mjs', ['ledger.csv'], dir); assert.equal(r.status, 0, r.stderr);
  return getJSON(dir, 'out/queue.json');
}
describe('8_queue: ledger listing ids', () => {
  test('a numeric id (TI-100) is read', () => assert.ok(queueFor('TI-100').Q1));
  for (const id of ['TI-K055', 'TI-DSS', 'JE-AER', 'JE-FRC'])
    test(`a lettered id (${id}) is read, not dropped`, () => assert.ok(queueFor(id).Q1, `${id} was ignored`));
});

describe('F-21: id prefixes live in one table; unknown prefixes are reported', () => {
  test('8_queue warns about a ledger id with an unknown prefix instead of silently ignoring it', () => {
    const dir = mkWork('brh-queue-'); put(dir, 'data/orgs.json', [{ ...org('Q1'), listing_ids: ['P-1'] }]);
    put(dir, 'ledger.csv', 'county,id,situation,state,listings,evidence\nBroome,S0001,Help paying a heating bill,STILL OPEN,XY-123 P-1,\n');
    const r = run('8_queue.mjs', ['ledger.csv'], dir); assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /WARNING \(F-21\).*XY-123/); assert.ok(getJSON(dir, 'out/queue.json').Q1, 'the known id P-1 is still used');
  });
  test('known prefixes produce no warning', () => { const dir = mkWork('brh-queue-'); put(dir, 'data/orgs.json', [{ ...org('Q1'), listing_ids: ['TI-K055'] }]); put(dir, 'ledger.csv', 'county,id,situation,state,listings,evidence\nTioga,S0001,Heating bill,STILL OPEN,TI-K055 JE-AER P-9,\n'); assert.doesNotMatch(run('8_queue.mjs', ['ledger.csv'], dir).stderr, /F-21/); });
});

describe('F-21: 7_enrich reports a listing with no county instead of dropping it silently', () => {
  test('a master file with no county in its name and an unknown id prefix is named in a warning', () => {
    const dir = mkWork('brh-enrich-'); put(dir, 'masters.csv', 'id,title,what,who,address,phone,hours,website,email\nXY-1,Odd Listing,x,,,,,,\n');
    put(dir, 'out/situation_matches.csv', 'county,situation_id,situation,state,org_id,org,listing_ids,quote,source_url,verified_on\nBroome,S0001,Heat,MATCHED,o1,Odd,XY-1,We help with heating bills,https://e.invalid/a,2026-12-06\n');
    const r = run('7_enrich.mjs', ['masters.csv'], dir); assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /WARNING \(F-21\).*XY-1/);
  });
});
