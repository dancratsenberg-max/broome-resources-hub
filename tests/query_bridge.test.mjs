// F-12: query_bridge.js matches words, not substrings. It ships to the live site: this branch changes nothing live until the desk merges and deploys.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { PIPELINE } from './helpers.mjs';

const { expandQueryTerms, searchListingsWithSemantics } = await import(pathToFileURL(path.join(PIPELINE, 'query_bridge.js')).href);
const L = [{ id: 'P-1', name: 'Isaac House', description: 'Recovery housing' }, { id: 'P-2', name: 'Ride Share Program', description: 'Rides to medical appointments' },
  { id: 'P-3', name: 'Binghamton Food Pantry', description: 'Groceries every Tuesday' }, { id: 'P-4', name: 'AA Meetings', description: 'Alcoholics Anonymous', semantic_situations: [{ id: 'S0001', score: 0.9 }] }];
const ids = (q, o) => searchListingsWithSemantics(L, q, o).map(r => r.item.id);

describe('F-12 expandQueryTerms', () => {
  test('punctuation is not part of a word: "hungry?" expands to its situation', () => assert.deepEqual(expandQueryTerms('hungry?').situationIds, ['S0002']));
  test('"food," and "(food)" still expand', () => { assert.deepEqual(expandQueryTerms('food,').situationIds, ['S0002']); assert.deepEqual(expandQueryTerms('(food)').situationIds, ['S0002']); });
  test('empty and whitespace queries give nothing', () => { assert.deepEqual(expandQueryTerms('  '), { terms: [], situationIds: [] }); assert.deepEqual(expandQueryTerms(''), { terms: [], situationIds: [] }); });
});
describe('F-12 matching', () => {
  test('"i need a ride" finds the ride listing, not everything', () => assert.deepEqual(ids('i need a ride'), ['P-2']));
  test('"aa" does not match "Isaac House"', () => assert.ok(!ids('aa').includes('P-1')));
  test('"aa" still finds the AA listing (whole word)', () => assert.ok(ids('aa').includes('P-4')));
  test('a 3+ letter prefix still finds the word ("pantr" -> Pantry)', () => assert.deepEqual(ids('pantr'), ['P-3']));
  test('a punctuated query matches the same listings as the plain one', () => assert.deepEqual(ids('Food Pantry?!'), ids('food pantry')));
  test('a query of only filler words matches nothing (it used to match every listing)', () => assert.equal(ids('i need a').length, 0));
  test('semantic boost still works: "drunk" ranks the AA listing with its situation score first', () => assert.equal(ids('drunk')[0], 'P-4'));
  test('listing ids and fields are preserved on results', () => assert.deepEqual(searchListingsWithSemantics(L, 'ride')[0].item, L[1]));
});
