// F-19: edge-case crashes. Empty inputs and a missing canonical file must give a clean result or a clear stop, never a stack trace.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, get, exists, run } from './helpers.mjs';
import { parseCSV } from '../pipeline/lib.mjs';

const HEAD = 'id,title,what,who,address,phone,hours,website,email\n';
describe('F-19', () => {
  test('parseCSV of an empty string is an empty table', () => { assert.deepEqual(parseCSV(''), []); assert.deepEqual(parseCSV('\n'), []); });
  test('parseCSV of a header-only file is an empty table', () => assert.deepEqual(parseCSV('id,title\n'), []));
  test('1_group: a master file named right after a boolean flag is read, not eaten', () => {
    const dir = mkWork('brh-edge-'); put(dir, 'data/.keep', ''); put(dir, 'broome_master.csv', HEAD + 'P-1,Acme,x,,,,,https://acme.invalid,\n');
    const r = run('1_group.mjs', ['--verbose', 'broome_master.csv'], dir); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /1 listings -> 1 organizations/);
  });
  test('1_group: --high 5 still takes its value and is not read as a file', () => {
    const dir = mkWork('brh-edge-'); put(dir, 'data/.keep', ''); put(dir, 'broome_master.csv', HEAD + 'P-1,Acme,x,,,,,https://acme.invalid,\n');
    assert.equal(run('1_group.mjs', ['--high', '5', 'broome_master.csv'], dir).status, 0);
  });
  test('6_blind_spots: --situations without category_terms.json stops with a clear message, not a stack trace', () => {
    const dir = mkWork('brh-edge-'); put(dir, 'broome_master.csv', HEAD + 'P-1,Acme Pantry,food pantry,,,,,,\n'); put(dir, 'sit.csv', 'title,category\nHungry,food\n');
    const r = run('6_blind_spots.mjs', ['broome_master.csv', '--situations', 'sit.csv'], dir);
    assert.notEqual(r.status, 0); assert.match(r.stderr, /category_terms\.json not found/); assert.doesNotMatch(r.stderr, /at .*\.mjs:\d+/);
  });
});
describe('F-19: zero rows', () => {
  test('6_blind_spots on a header-only master writes an empty report and exits 0', () => {
    const dir = mkWork('brh-edge-'); put(dir, 'broome_master.csv', HEAD);
    const r = run('6_blind_spots.mjs', ['broome_master.csv'], dir); assert.equal(r.status, 0, r.stderr); assert.ok(exists(dir, 'out/blind_spots.csv'));
  });
});
