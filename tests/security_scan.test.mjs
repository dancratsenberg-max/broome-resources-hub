import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { scanText, scanFileName, luhnOk } from '../security/scan.mjs';
const rules = (t) => scanText('x', t).map(f => f.rule);
test('finds secrets by shape', () => {
  assert.deepEqual(rules('-----BEGIN RSA PRIVATE KEY-----'), ['private-key']); // scan-allow: fixture
  assert.deepEqual(rules('k = "AKIAABCDEFGHIJKLMNOP"'), ['aws-key']); // scan-allow: fixture
  assert.deepEqual(rules('t=ghp_' + 'a'.repeat(30)), ['github-token']);
  assert.deepEqual(rules('const password = "hunter2hunter2hunter2"'), ['generic-secret-assign']); // scan-allow: fixture
});
test('SSN and card numbers: card needs a valid Luhn so ordinary numbers are not flagged', () => {
  assert.deepEqual(rules('ssn 123-45-6789'), ['ssn']); // scan-allow: fixture
  assert.deepEqual(rules('card 4111 1111 1111 1111'), ['card-number']); // scan-allow: fixture
  assert.deepEqual(rules('id 1234 5678 9012 3456'), []);
  assert.ok(luhnOk('4111111111111111')); assert.ok(!luhnOk('4111111111111112')); // scan-allow: fixture
});
test('phone numbers, urls and resource ids are not flagged', () => {
  assert.deepEqual(rules('call 607-555-0100 or 988; https://example.org/a-b-c; id: r-0001'), []);
});
test('scan-allow marker suppresses a deliberate fixture line', () => { assert.deepEqual(rules('ssn 123-45-6789 // scan-allow: fixture'), []); });
test('master CSVs, env files and keys are forbidden by name', () => {
  for (const n of ['master_catalog.csv', 'data/Master-Broome.csv', '.env', '.env.local', 'k.pem']) assert.equal(scanFileName(n).length, 1, n);
  assert.equal(scanFileName('docs/readme.md').length, 0);
});
test('CLI: clean tree exits 0, planted secret exits 1 and the value is never printed', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-')); const g = (...a) => execFileSync('git', a, { cwd: d });
  g('init', '-q'); fs.writeFileSync(path.join(d, 'a.txt'), 'hello\n');
  const run = () => { try { return { code: 0, out: execFileSync('node', [new URL('../security/scan.mjs', import.meta.url).pathname, '--root', d], { encoding: 'utf8' }) }; } catch (e) { return { code: e.status, out: e.stdout }; } };
  assert.equal(run().code, 0);
  fs.writeFileSync(path.join(d, 'b.txt'), 'ssn 123-45-6789\n'); // scan-allow: fixture
  const r = run(); assert.equal(r.code, 1); assert.match(r.out, /ssn\tb\.txt:1/); assert.doesNotMatch(r.out, /123-45-6789/); // scan-allow: fixture
});

test('allowlist: the one reviewed public token line passes; a real secret on a similar line is still caught', async () => {
  const { scanText } = await import('../security/scan.mjs');
  assert.equal(scanText('pipeline/robots.mjs', "export const TOKEN = 'broomeresourceshub';").length, 0); // scan-allow: fixture
  assert.equal(scanText('pipeline/robots.mjs', "export const TOKEN = 'abcd1234efgh5678ijkl';").length, 1); // scan-allow: fixture
  assert.equal(scanText('x.js', "const token = 'broomeresourceshub';").length, 1); // scan-allow: fixture
});
