import test from 'node:test'; import assert from 'node:assert/strict';
import { patchBlocks, check } from '../tools/patch_vocab_check.mjs';
const mk = (p, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${p}${i}`, `meaning ${p}${i}`]));
function world() {
  const baseTags = mk('old', 23), newTags = mk('new', 61), lengthened = { old0: 'longer 0', old1: 'longer 1', old2: 'longer 2' };
  const baseShelves = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/cat/o${i}.html`, ['a']]));
  const newShelves = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`/cat/n${i}.html`, ['b']]));
  const baseP = Array.from({ length: 24 }, (_, i) => ({ q: `old q${i}`, expect_terms: ['x'] })), newP = Array.from({ length: 42 }, (_, i) => ({ q: `new q${i}`, expect_terms: ['y'] }));
  const patch = { newTags, lengthened, shelves: newShelves, probes: newP };
  const base = { taxonomy: { tags: baseTags }, category_terms: { _note: 'n', ...baseShelves }, plain_probes: { probes: baseP } };
  const now = { taxonomy: { tags: { ...baseTags, ...lengthened, ...newTags } }, category_terms: { _note: 'n', ...baseShelves, ...newShelves }, plain_probes: { probes: [...baseP, ...newP] } };
  return { patch, base, now };
}
test('a correctly applied patch passes every check', () => { const w = world(); assert.ok(check(w.patch, w.now, w.base).every(x => x.pass)); });
test('a missing new tag is caught', () => { const w = world(); delete w.now.taxonomy.tags.new5; const r = check(w.patch, w.now, w.base); assert.ok(r.some(x => !x.pass && /61 new tags present/.test(x.name))); });
test('a renamed original tag is caught', () => { const w = world(); delete w.now.taxonomy.tags.old7; const r = check(w.patch, w.now, w.base); assert.ok(r.some(x => !x.pass && /original names/.test(x.name))); });
test('an unapproved change to an old tag meaning is caught', () => { const w = world(); w.now.taxonomy.tags.old9 = 'sneaky'; const r = check(w.patch, w.now, w.base); assert.ok(r.some(x => !x.pass && /only the 3/.test(x.name))); });
test('a dropped shelf or probe is caught', () => { const w = world(); delete w.now.category_terms['/cat/n3.html']; w.now.plain_probes.probes.pop(); const r = check(w.patch, w.now, w.base); assert.ok(r.filter(x => !x.pass).length >= 3); });
test('patch parser needs exactly four json blocks', () => { assert.throws(() => patchBlocks('```json\n{}\n```')); });
