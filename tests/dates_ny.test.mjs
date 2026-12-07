// R-2: verified_on is an America/New_York calendar day.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PIPELINE, mkWork, put, getJSON, run, org, okPage, TAXONOMY } from './helpers.mjs';
import { dateNY } from '../pipeline/lib.mjs';

describe('R-2: record dates are America/New_York', () => {
  test('03:30Z on Dec 7 is still Dec 6 in New York (EST)', () => assert.equal(dateNY(new Date('2026-12-07T03:30:00Z')), '2026-12-06'));
  test('03:30Z on Jul 7 is still Jul 6 in New York (EDT)', () => assert.equal(dateNY(new Date('2026-07-07T03:30:00Z')), '2026-07-06'));
  test('noon UTC is the same day', () => assert.equal(dateNY(new Date('2026-12-06T12:00:00Z')), '2026-12-06'));
  test('format is YYYY-MM-DD', () => assert.match(dateNY(), /^\d{4}-\d{2}-\d{2}$/));
  test('4_verify stamps verified_on with the New York day', () => {
    const dir = mkWork('brh-ny-'); const p = 'Our Food Pantry is open every Tuesday.';
    put(dir, 'taxonomy.json', TAXONOMY); put(dir, 'data/orgs.json', [org('N1')]);
    put(dir, 'data/pages/N1.json', okPage('https://example.invalid/s', p));
    put(dir, 'data/responses/N1.json', { services: [{ tag: 'food_pantry', name: 'Food pantry', quote: 'Our Food Pantry is open every Tuesday.', url: 'https://example.invalid/s' }] });
    assert.equal(run('4_verify.mjs', [], dir).status, 0);
    const v = getJSON(dir, 'out/verified_services.json'); assert.ok(v.length, 'a service should verify');
    assert.equal(v[0].verified_on, dateNY());
  });
  test('no script builds a record date from raw UTC', () => {
    for (const f of fs.readdirSync(PIPELINE).filter(n => /\.mjs$/.test(n)))
      assert.doesNotMatch(fs.readFileSync(path.join(PIPELINE, f), 'utf8'), /toISOString\(\)\.slice\(0, ?10\)/, `${f} stamps a UTC date`);
  });
});
