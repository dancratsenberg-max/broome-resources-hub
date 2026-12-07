// R-7: 8_queue reads the ledger's desk_listings / desk_evidence. Desk columns govern where present; worker columns fill only where empty.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, getJSON, run, org } from './helpers.mjs';

function queue(cols, row) {
  const dir = mkWork('brh-desk-');
  put(dir, 'data/orgs.json', [{ ...org('O1'), listing_ids: ['P-1'] }, { ...org('O2'), listing_ids: ['P-2'] }]);
  put(dir, 'ledger.csv', `county,id,situation,state,${cols.join(',')}\nBroome,S0001,Help paying a heating bill,STILL OPEN,${row.join(',')}\n`);
  const r = run('8_queue.mjs', ['ledger.csv'], dir); assert.equal(r.status, 0, r.stderr);
  return Object.keys(getJSON(dir, 'out/queue.json')).sort();
}
describe('8_queue: desk columns (R-7)', () => {
  test('worker listings alone are used (unchanged behaviour)', () => assert.deepEqual(queue(['listings', 'desk_listings'], ['P-1', '']), ['O1']));
  test('desk_listings governs when present, even if the worker named another listing', () => assert.deepEqual(queue(['listings', 'desk_listings'], ['P-1', 'P-2']), ['O2']));
  test('desk_listings with only whitespace does not override the worker column', () => assert.deepEqual(queue(['listings', 'desk_listings'], ['P-1', '" "']), ['O1']));
  test('desk_evidence governs over evidence', () => assert.deepEqual(queue(['evidence', 'desk_evidence'], ['P-1', 'P-2']), ['O2']));
  test('worker evidence fills when desk_evidence is empty', () => assert.deepEqual(queue(['evidence', 'desk_evidence'], ['P-1', '']), ['O1']));
  test('a ledger with no desk columns at all still works', () => assert.deepEqual(queue(['listings'], ['P-2']), ['O2']));
});
