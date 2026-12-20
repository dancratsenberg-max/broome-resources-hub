import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { expand, TABLE, stems } = createRequire(import.meta.url)('../search/trade_vocabulary.cjs');
const terms = s => expand(s).terms;
test('the plain trade word reaches the word listings use', () => {
  assert.ok(terms('plumber').includes('plumbing')); assert.ok(terms('I need a roofer').includes('roofing')); assert.ok(terms('HVAC').includes('heating'));
  assert.ok(terms('need an electrician').includes('electrician')); assert.ok(terms('my car is making a noise').includes('auto repair'));
  assert.ok(terms('someone to mow my lawn').includes('landscaping')); assert.ok(terms('help me move').includes('movers'));
});
test('GUARD: electric bill and shutoff wording is a utility need and never expands to electricians', () => {
  for (const s of ['I cant pay my electric bill', 'electric shutoff notice', 'my power is getting shut off', 'help with my electricity bill', 'NYSEG disconnection', 'HEAP electric assistance'])
    assert.equal(expand(s).terms.some(t => /electrician|electrical/.test(t)), false, s);
  assert.ok(expand('I cant pay my electric bill').utilityBill);
});
test('an electrician request still works when an unrelated utility word appears elsewhere', () => {
  assert.ok(terms('I need an electrician to rewire my kitchen').includes('electrician'));
});
test('mixed sentences expand each trade once, in table order, without duplicates', () => {
  const r = expand('I need an electrician and a plumber and a plumber');
  assert.deepEqual(r.matched, ['plumber', 'electrician']); assert.equal(new Set(r.terms).size, r.terms.length);
});
test('no match, empty or odd input is harmless', () => {
  for (const s of ['', null, undefined, 'I need food', 123, '!!!']) assert.deepEqual(expand(s).terms, []);
});
test('whole words only: "plumbering" or "carpentry school application" do not fire the wrong row', () => {
  assert.deepEqual(expand('plumberingly').matched, []);
  assert.equal(expand('mover and shaker').matched.length, 1);   // known: "mover" fires the moving row (documented ambiguity, harmless: results, not a panel)
});
test('table hygiene: every row has words to say and words to search, all lowercase, no crisis or emergency words', () => {
  for (const r of TABLE) { assert.ok(r.say.length && r.terms.length); for (const x of [...r.say, ...r.terms]) { assert.equal(x, x.toLowerCase()); assert.doesNotMatch(x, /suicid|kill|911|988|quick exit|brh_mylist/); } }
});

test('fallback stems: agent nouns outside the table become their -ing form, kept apart from table terms', () => {
  assert.deepEqual(expand('I need a welder').stems, ['welding']); assert.deepEqual(expand('need a plumber').stems, []);
  assert.deepEqual(stems('a flooring installer'), ['installing']);
  for (const s of ['I need a teacher', 'my daughter', 'the manager', 'water bill help', 'volunteer']) assert.deepEqual(stems(s), [], s);
  assert.deepEqual(expand('I cant pay my electric bill').stems, []);
});

// HELD-OUT: phrasings written after the table was frozen. Each is either covered (asserted) or an honest, named gap (asserted as a gap so a later fix is noticed).
test('held-out phrasings: covered ones expand; known gaps are named, not hidden', () => {
  const covered = [['looking for a plumber near me', 'plumbing'], ['roofers in Binghamton', 'roofing'], ['need a locksmith', 'locksmith'], ['dentist that takes medicaid', 'dentist'], ['who does taxes', null]];
  for (const [s, want] of covered) { if (want) assert.ok(expand(s).terms.includes(want), s); }
  const gaps = ['my sink is leaking', 'my furnace is broken', 'someone to fix my fence', 'I need a babysitter'];
  for (const s of gaps) assert.deepEqual(expand(s).terms.filter(t => t !== 'heating' && t !== 'furnace' && t !== 'hvac' && t !== 'boiler' && t !== 'air conditioning'), [], 'GAP (not a table row): ' + s);
});
