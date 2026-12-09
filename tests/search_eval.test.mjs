// The listing-level search evaluator on a tiny synthetic corpus. Proves the scoring rules, not any real search quality.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, evaluate, loadListings, phraseRx } from '../tools/search_eval.mjs';

const csv = 'id,title,what,who\nP-1,Sunny Barber Shop,Haircuts,\nP-2,Wash World Laundromat,Coin laundry,\nP-3,Pantry of Hope,Food pantry,Families\nP-4,Harbor Dental,Dentist,\nP-5,Barbell Gym,Fitness,\n';
const L = loadListings(csv);

test('terms match whole words only ("barber" does not hit "barbell")', () => {
  assert.deepEqual(rank(L, ['barber']).map(l => l.id), ['P-1']);
  assert.ok(phraseRx('food pantry').test('a food  pantry here'));
});
test('title hits outrank description hits; a term nobody has returns nothing', () => {
  const l2 = loadListings('id,title,what,who\nA,Misc,Has a dentist on staff,\nB,Dentist Office,General,\n');
  assert.deepEqual(rank(l2, ['dentist']).map(l => l.id), ['B', 'A']);
  assert.deepEqual(rank(L, ['zzz']), []);
});
test('a sentence passes only when EVERY need has a right listing in its own plan intent', () => {
  const queries = [{ q: 'cut and wash', set: 'multi', intents: [{ name: 'hair', ok: 'barber|hair' }, { name: 'laundry', ok: 'laundr' }] }];
  const both = { 'cut and wash': { crisis: false, safety: false, library: [{ label: 'a', terms: ['barber'] }, { label: 'b', terms: ['laundromat'] }], searchplus: [{ label: 'x', terms: ['barber'] }] } };
  const { rows } = evaluate(L, queries, both);
  assert.equal(rows.find(r => r.system === 'library').pass, true);
  const sp = rows.find(r => r.system === 'searchplus'); assert.equal(sp.pass, false); assert.match(sp.missed, /laundry/);
});
test('an empty plan is a fail and is counted as empty, never a pass', () => {
  const { rows, summary } = evaluate(L, [{ q: 'x', set: 's', intents: [{ name: 'n', ok: '.' }] }], { x: { library: [] } });
  assert.equal(rows[0].pass, false); assert.equal(summary.library.s.empty, 1);
});
test('crisis sentences pass only when a crisis screen fired; routing is not consulted', () => {
  const { rows } = evaluate(L, [{ q: 'c', set: 'crisis', crisis: true, intents: [] }], { c: { crisis: true, library: [] } });
  assert.equal(rows[0].pass, true);
  const no = evaluate(L, [{ q: 'c', set: 'crisis', crisis: true, intents: [] }], { c: { crisis: false, safety: false, library: [] } });
  assert.equal(no.rows[0].pass, false); assert.match(no.rows[0].why, /DID NOT fire/);
});
test('a missing plan is an error, not a silent pass', () => {
  assert.throws(() => evaluate(L, [{ q: 'nope', set: 's', intents: [] }], {}), /no plan/);
});
