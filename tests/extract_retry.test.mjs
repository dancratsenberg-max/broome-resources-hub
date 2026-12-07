// P0 regression: 3_extract. Only --mode prompts and --mode batch are ever run here (they write files, nothing else).
// --mode api calls the paid Anthropic API and is fenced off: helpers.run() throws if a test tries it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, get, exists, run, org, okPage, TAXONOMY } from './helpers.mjs';

const URL1 = 'https://example.invalid/services';
function setup({ responses = {}, down = [] } = {}) {
  const dir = mkWork('brh-extract-');
  const ids = ['X1', 'X2', 'X3'];
  put(dir, 'taxonomy.json', TAXONOMY);
  put(dir, 'data/orgs.json', ids.map(i => org(i)));
  for (const i of ids) put(dir, `data/pages/${i}.json`, down.includes(i) ? { status: 'no_site', pages: [] } : okPage(URL1, 'We run a Food Pantry every Tuesday.'));
  for (const [i, body] of Object.entries(responses)) put(dir, `data/responses/${i}.json`, body);
  return dir;
}
const batchIds = dir => { const idx = JSON.parse(get(dir, 'out/batch_index.json')); return Object.values(idx).sort(); };

describe('3_extract: safety fences', () => {
  test('the test harness refuses to run --mode api', () => {
    assert.throws(() => run('3_extract.mjs', ['--mode', 'api'], mkWork()), /fence/);
    assert.throws(() => run('2_fetch.mjs', ['--render'], mkWork()), /fence/);
  });
});

describe('3_extract: prompts mode', () => {
  test('writes one prompt per org that was read OK, and none for orgs that were not', () => {
    const dir = setup({ down: ['X3'] });
    const r = run('3_extract.mjs', [], dir);
    assert.equal(r.status, 0);
    assert.ok(exists(dir, 'data/prompts/X1.txt') && exists(dir, 'data/prompts/X2.txt'));
    assert.ok(!exists(dir, 'data/prompts/X3.txt'));
    assert.match(get(dir, 'data/prompts/X1.txt'), /ALLOWED SERVICE TAGS/);
    assert.match(get(dir, 'data/prompts/X1.txt'), /food_pantry/);
  });
});

describe('3_extract: batch mode', () => {
  const GOOD = JSON.stringify({ services: [] });
  test('queues every org with no response yet, and skips orgs with a valid response', () => {
    const dir = setup({ responses: { X1: GOOD } });
    const r = run('3_extract.mjs', ['--mode', 'batch'], dir);
    assert.equal(r.status, 0); assert.deepEqual(batchIds(dir), ['X2', 'X3']);
    assert.equal(get(dir, 'out/batch_requests.jsonl').trim().split('\n').length, 2);
  });
  test('never queues an org whose pages were not read OK', () => {
    const dir = setup({ down: ['X3'] });
    run('3_extract.mjs', ['--mode', 'batch'], dir);
    assert.deepEqual(batchIds(dir), ['X1', 'X2']);
  });
  test('F-04: an org whose saved reply is invalid JSON is queued again', { todo: 'F-04: any existing response file is treated as answered, valid or not, so a bad reply is never retried' }, () => {
    const dir = setup({ responses: { X1: 'Sorry, I cannot help with that.', X2: GOOD } });
    run('3_extract.mjs', ['--mode', 'batch'], dir);
    assert.deepEqual(batchIds(dir), ['X1', 'X3'], 'X1 (bad reply) and X3 (none) are queued; X2 (valid) is not');
  });
  test('F-04: an org whose saved reply was cut off mid-JSON is queued again', { todo: 'F-04: truncated replies (max_tokens) are never retried' }, () => {
    const dir = setup({ responses: { X1: '{"org_id":"X1","services":[{"tag":"food_pantry","na', X2: GOOD } });
    run('3_extract.mjs', ['--mode', 'batch'], dir);
    assert.deepEqual(batchIds(dir), ['X1', 'X3']);
  });
});
