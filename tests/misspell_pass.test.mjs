import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadLiveMatcher, variantsOfWord, phraseVariants, recovered, run } from '../tools/misspell_pass.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, 'fixtures', 'live_matcher_block.js'), 'utf8'); // verbatim matcher block lifted from the live search file
const m = loadLiveMatcher(src);
test('the live matcher loads with the pieces the harness needs', () => { for (const k of ['norm', 'stop', 'aliases', 'tokens', 'distanceOne']) assert.ok(m[k], k); });
test('word variants never include the word itself and stay one slip away', () => {
  const v = variantsOfWord('pantry'); assert.ok(v.length > 10); assert.ok(!v.includes('pantry'));
  assert.ok(v.every(x => m.distanceOne('pantry', x) || m.distanceOne(x, 'pantry')));
});
test('short words and non-letters get no variants', () => { assert.deepEqual(variantsOfWord('rent'.slice(0, 3)), []); assert.deepEqual(variantsOfWord('9am7'), []); });
test('phrase variants are deterministic', () => { assert.deepEqual(phraseVariants('I need food help'), phraseVariants('I need food help')); });
test('live rule: a slip on a filler word kills the match; the proposed rule forgives it', () => {
  assert.equal(recovered(m, 'I need food', 'i nwed food').ok, false);
  assert.equal(recovered(m, 'I need food', 'i nwed food').cause, 'typo in a filler word (becomes a required word)');
  assert.equal(recovered(m, 'I need food', 'i nwed food', 'proposed').ok, true);
});
test('live rule: a slip in a 4-letter word is not recovered; proposed recovers it only when the match is unique', () => {
  assert.equal(recovered(m, 'rent help', 'rnet help').ok, false);
  assert.equal(recovered(m, 'rent help', 'rnet help', 'proposed', new Set(['rent', 'help'])).ok, true);
  assert.equal(recovered(m, 'good food', 'goox food', 'proposed', new Set(['good', 'goof', 'food'])).ok, false); // two look-alikes in the listings: refuse
  assert.equal(recovered(m, 'good food', 'gooe food', 'proposed', new Set(['good', 'food', 'wood', 'gold'])).ok, true); // only one look-alike: accept
});
test('a slip in a 5+ letter word is already recovered by the live rule', () => { assert.equal(recovered(m, 'I need a shelter', 'i need a shleter').ok, true); });
test('crisis phrases get no typo rows and are held for the desk instead', () => {
  const r = run({ searchSrc: src + '\nfunction searchDisplayTitle(){}', seeds: ['I feel like hurting myself', 'I need a plumber'] });
  assert.ok(r.rows.every(x => x.phrase === 'I need a plumber')); assert.ok(r.crisis.length > 0 && r.crisis.every(x => x.phrase === 'I feel like hurting myself'));
});
