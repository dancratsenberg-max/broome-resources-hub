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

// ---- v2: journeys, eligibility, related, exclusions, honest fallback
import { evaluateV2 } from '../tools/search_eval.mjs';
const corpus2 = loadListings('id,title,what,who\nA,Safe Haven Shelter,Emergency shelter for homeless adults,Adults 18+\nB,Teen Haven,Shelter for youth,Youth 12-17\nC,Paws Animal Shelter,Pet shelter,\nD,Legal Aid Society,Eviction defense,\nE,Pantry of Hope,Food pantry,\n');
const mk = (extra) => ({ q: 'x', set: 'journey', intents: [{ name: 'bed', ok: 'shelter' }], ...extra });
const plan = (terms) => ({ x: { library: [{ label: 'l', terms }], searchplus: [] } });

test('exclusions: an animal shelter in the top 5 for "a place to sleep" is counted against the system', () => {
  const { rows } = evaluateV2(corpus2, { singles: [mk({ set: 's', exclusions: ['animal|pet shelter'] })] }, plan(['shelter']));
  const r = rows.find(r => r.system === 'library'); assert.ok(r.exclusion_hits >= 1); assert.equal(r.pass, false);
});
test('eligibility: a youth-only shelter must not satisfy an adult when the who column is checked', () => {
  const t = { q: 'x', set: 'eligibility', intents: [{ name: 'adult bed', ok: 'shelter', bad: 'youth 12-17', field: 'all' }], exclusions: [] };
  const { rows } = evaluateV2(corpus2, { singles: [t] }, plan(['teen haven']));
  assert.equal(rows.find(r => r.system === 'library').pass, false);
  assert.equal(evaluateV2(corpus2, { singles: [t] }, plan(['safe haven'])).rows.find(r => r.system === 'library').pass, true);
});
test('related needs and ranking are scored separately from the primary need', () => {
  const t = mk({ set: 's', related: [{ name: 'legal', ok: 'eviction' }] });
  const { scores } = evaluateV2(corpus2, { singles: [t] }, plan(['safe haven', 'eviction']));
  assert.equal(scores.library.primary, '1/1'); assert.equal(scores.library.related, '1/1'); assert.equal(scores.library.ranking.mean_reciprocal_rank, 1);
});
test('fallback: an empty plan is honest; a title-level match on an unserved need is confidently wrong', () => {
  const t = { q: 'x', set: 'fallback', expect_none: true, intents: [] };
  assert.equal(evaluateV2(corpus2, { singles: [t] }, { x: { library: [] } }).rows[0].pass, true);
  assert.equal(evaluateV2(corpus2, { singles: [t] }, plan(['pantry of hope'])).rows[0].pass, false);
});
test('a journey passes only if every turn passes', () => {
  const spec = { journeys: [{ id: 'j', turns: [{ q: 'x', intents: [{ name: 'n', ok: 'shelter' }] }, { q: 'y', intents: [{ name: 'n', ok: 'pantry' }] }] }] };
  const plans = { x: { library: [{ label: 'a', terms: ['safe haven'] }] }, y: { library: [{ label: 'b', terms: ['zzz'] }] } };
  assert.equal(evaluateV2(corpus2, spec, plans).scores.library.journeys.startsWith('0/1 whole journeys; 1/2 turns'), true);
});

test('right answers may be named by listing id; sealed mode is handled by the CLI', () => {
  const t = { q: 'x', set: 's', intents: [{ name: 'bed', ids: ['A'] }] };
  assert.equal(evaluateV2(corpus2, { singles: [t] }, plan(['safe haven'])).rows.find(r => r.system === 'library').pass, true);
  assert.equal(evaluateV2(corpus2, { singles: [{ ...t, intents: [{ name: 'bed', ids: ['B'] }] }] }, plan(['safe haven'])).rows.find(r => r.system === 'library').pass, false);
});

test('trades score: a direct-name trade search needs the right trade AND a phone number (basic info only)', () => {
  const c = loadListings('id,title,what,who,phone\nA,Bright Electric LLC,Electrician,,607-555-0100\nB,Spark Electric Inc,Electrician,,\n');
  const t = { q: 'x', set: 'trades', intents: [{ name: 'electrician', ok: 'electric', phone: true }] };
  assert.equal(evaluateV2(c, { singles: [t] }, { x: { library: [{ label: 'l', terms: ['bright electric'] }] } }).scores.library.trades.startsWith('1/1'), true);
  assert.equal(evaluateV2(c, { singles: [t] }, { x: { library: [{ label: 'l', terms: ['spark electric'] }] } }).scores.library.trades.startsWith('0/1'), true);
});
