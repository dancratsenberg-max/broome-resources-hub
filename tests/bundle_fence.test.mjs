// Item 2(c): fence tests against the unzipped site bundle. The bundle is NOT in the repo; point BRH_BUNDLE_DIR at it
// (read-only; nothing here writes to it). Skipped visibly when unset. Pattern-based while Q-1/Q-2 are open: the crisis numbers
// (988 / 911 / 741741), Quick Exit and brh_mylist are protected wherever they appear, not only in the files R-5 names.
// A failure means a protected file changed: route it to the desk, do not "fix" the baseline.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { scanBundle, treeHash, PATTERNS } from './bundle_lib.mjs';
import { mkWork, put, run } from './helpers.mjs';

describe('bundle inventory: scanner (synthetic tree, always runs)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brh-bundle-'));
  fs.mkdirSync(path.join(root, 'assets')); fs.mkdirSync(path.join(root, 'node_modules'));
  fs.writeFileSync(path.join(root, 'index.html'), '<a>Quick Exit</a> call 988 or 911 or text 741741');
  fs.writeFileSync(path.join(root, 'assets/a.js'), "localStorage.setItem('brh_mylist', x); const n = 19880; const p = 1.911;");
  fs.writeFileSync(path.join(root, 'node_modules/x.js'), '988');
  const inv = scanBundle(root);
  test('finds crisis numbers, Quick Exit and brh_mylist', () => {
    assert.deepEqual(inv['index.html'].counts, { crisis_988: 1, crisis_911: 1, crisis_741741: 1, quick_exit: 1, brh_mylist: 0 });
    assert.equal(inv['assets/a.js'].counts.brh_mylist, 1);
  });
  test('numbers inside other numbers are not crisis numbers', () => { assert.equal(inv['assets/a.js'].counts.crisis_988, 0); assert.equal(inv['assets/a.js'].counts.crisis_911, 0); });
  test('node_modules is ignored', () => assert.equal(inv['node_modules/x.js'], undefined));
  test('every pattern is global (counts are exact)', () => Object.values(PATTERNS).forEach(rx => assert.ok(rx.flags.includes('g'))));
});

const dir = process.env.BRH_BUNDLE_DIR;
describe('bundle fence: real bundle', { skip: dir ? false : 'BRH_BUNDLE_DIR not set (bundle stays out of the repo)' }, () => {
  const baseline = JSON.parse(fs.readFileSync(new URL('./fixtures/bundle_protected_baseline.json', import.meta.url), 'utf8'));
  const now = dir ? scanBundle(dir) : {};
  test('the same files carry the protected patterns as in the baseline', () => {
    const a = Object.keys(baseline.files).sort(), b = Object.keys(now).sort();
    assert.deepEqual({ added: b.filter(x => !a.includes(x)), removed: a.filter(x => !b.includes(x)) }, { added: [], removed: [] });
  });
  test('no protected file changed (sha256) and no count moved', () => {
    const changed = Object.keys(baseline.files).filter(f => now[f] && (now[f].sha256 !== baseline.files[f].sha256 || JSON.stringify(now[f].counts) !== JSON.stringify(baseline.files[f].counts)));
    assert.deepEqual(changed, []);
  });
  test('index.html still carries Quick Exit and all three crisis numbers', () => {
    const c = now['index.html']?.counts; assert.ok(c, 'index.html missing from the inventory');
    for (const k of ['crisis_988', 'crisis_911', 'crisis_741741', 'quick_exit']) assert.ok(c[k] > 0, `index.html lost ${k}`);
  });
  test('brh_mylist writers are exactly the known set (BRHMyList files plus the two flagged in Q-2)', () => {
    const writers = Object.keys(now).filter(f => now[f].counts.brh_mylist).sort();
    assert.deepEqual(writers, Object.keys(baseline.files).filter(f => baseline.files[f].counts.brh_mylist).sort());
    for (const known of ['assets/my-list-drawer.js', 'restore69.js', 'mylist-store.js']) assert.ok(writers.includes(known), `${known} no longer in the inventory`);
  });
  test('running the pipeline leaves the bundle byte-identical', () => {
    const before = treeHash(dir), w = mkWork('brh-bundle-run-');
    put(w, 'data/.keep', ''); put(w, 'broome_master.csv', 'id,title,what,who,address,phone,hours,website,email\nP-1,Acme Pantry,x,,,,,https://acme.invalid,\n');
    assert.equal(run('1_group.mjs', ['broome_master.csv'], w).status, 0);
    assert.equal(treeHash(dir), before);
  });
});
