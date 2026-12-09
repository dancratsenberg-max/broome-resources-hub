import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { buildIds, diff, parseCsv, normId } from '../tools/shelf_count_diff.mjs';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'site');
test('ids normalise with or without the r- prefix', () => { assert.equal(normId('r-p-001'), 'P-001'); assert.equal(normId(' P-001 '), 'P-001'); });
test('reads every shelf item once', () => { assert.equal(buildIds(site, 'food-assistance').size, 3); });
test('names ids missing each way and duplicates', () => {
  const rows = parseCsv('id,name\nP-001,Alpha\nP-002,Beta\nP-004,Delta\nP-004,Delta again\n');
  const d = diff(buildIds(site, 'food-assistance'), rows);
  assert.deepEqual(d.missingFromBuild, ['P-004']); assert.deepEqual(d.notInRecord, ['P-003']); assert.deepEqual(d.dupes, ['P-004']);
  assert.equal(d.recordCount, 3);
});
test('csv parser keeps quoted commas', () => { assert.equal(parseCsv('id,name\nP-1,"A, B"\n')[0].name, 'A, B'); });
