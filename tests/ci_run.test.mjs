import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSummary, judge } from '../ci/run.mjs';
const tap = '# tests 12\n# pass 9\n# fail 0\n# skipped 1\n# todo 2\n';
test('parses the runner summary and keeps todo and skipped apart from pass', () => {
  assert.deepEqual(parseSummary(tap), { tests: 12, pass: 9, fail: 0, skipped: 1, todo: 2 });
});
test('passes only when no failures, scanner clean and count at or above the floor', () => {
  const s = parseSummary(tap);
  assert.deepEqual(judge(s, 0, 12), []);
  assert.match(judge({ ...s, fail: 1 }, 0, 12).join(), /failed/);
  assert.match(judge(s, 1, 12).join(), /scanner/);
  assert.match(judge(s, 0, 13).join(), /below the accepted floor/);
});
test('an unreadable summary fails closed', () => { assert.match(judge(parseSummary('garbage'), 0, 1).join(), /could not read/); });
test('workflow uses no third-party actions and a read-only token', async () => {
  const fs = await import('node:fs'); const y = fs.readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.doesNotMatch(y, /^\s*-?\s*uses:/m); assert.match(y, /contents: read/); assert.doesNotMatch(y, /secrets\./);
});
