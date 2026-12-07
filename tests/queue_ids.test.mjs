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
