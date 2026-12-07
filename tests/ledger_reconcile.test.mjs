// F-18: 9_ledger's reconcile line knows every ledger state, and --out no longer swallows a same-named input.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, get, run } from './helpers.mjs';

const UPD = 'county,situation_id,situation,state,listing_id,listing,quote,source_url,verified_on\n';
const ledger = states => 'county,id,state,basis,listings,evidence\n' + states.map((s, i) => `Broome,S000${i + 1},${s},,,`).join('\n') + '\n';
const go = (states, args = []) => { const d = mkWork('brh-rec-'); put(d, 'ledger.csv', ledger(states)); put(d, 'out/ledger_updates.csv', UPD); return { d, r: run('9_ledger.mjs', ['ledger.csv', ...args], d) }; };

describe('F-18', () => {
  test('a ledger with OUT OF AREA reconciles (was a false "DOES NOT ADD UP")', () => {
    const { r } = go(['MATCHED', 'STILL OPEN', 'OUT OF AREA']); assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Reconcile: 3 rows = MATCHED 1 \+ STILL OPEN 1 \+ OUT OF AREA 1 ✓/); assert.doesNotMatch(r.stdout, /✗/);
  });
  test('the three classic states still reconcile', () => assert.match(go(['MATCHED', 'NEW CANDIDATE', 'STILL OPEN']).r.stdout, /3 rows = MATCHED 1 \+ NEW CANDIDATE 1 \+ STILL OPEN 1 ✓/));
  test('an unrecognised state is named, not hidden', () => assert.match(go(['MATCHED', 'MAYBE']).r.stdout, /✗ UNRECOGNISED STATE: MAYBE/));
  test('a blank state is flagged', () => assert.match(go(['MATCHED', '']).r.stdout, /✗ UNRECOGNISED STATE: \(blank\)/));
  test('--out equal to the input ledger now runs and the fence refuses it (no longer a misleading usage message)', () => {
    const { d, r } = go(['STILL OPEN'], ['--out', 'ledger.csv']); assert.notEqual(r.status, 0); assert.match(r.stderr, /FENCE/); assert.doesNotMatch(r.stderr, /usage/);
    assert.equal(get(d, 'ledger.csv'), ledger(['STILL OPEN']));
  });
});
