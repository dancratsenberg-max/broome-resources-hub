// The pre-deploy check run against small REAL-SHAPED trees written to a temp dir (never the real sites, never the network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkTree } from '../tools/tree_integrity_lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.join(here, '..', 'tools', 'predeploy_check.mjs');
const mk = (files) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-')); for (const [f, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); } return d; };
const byId = (r, id) => r.find((x) => x.id === id);
const good = () => ({
  'index.html': '<html><head><link rel="stylesheet" href="/a.css"><script src="/app.js"></script></head><body><a href="/about.html">x</a><a href="https://example.invalid/">y</a><a href="#top">z</a></body></html>',
  'about.html': '<html><body><img src="img/p.png"></body></html>', 'about/img/p.png': 'x', 'img/p.png': 'x',
  'a.css': 'body{}', 'app.js': 'var a=1;', 'data.json': '{"ok":true}', '_routes.json': '{"version":1,"include":["/api/*"],"exclude":[]}',
  'sw.js': "const CACHE='brh-v1';",
});

test('a clean tree passes every integrity check', () => {
  const r = checkTree(mk(good()));
  assert.deepEqual(r.filter((x) => x.status === 'FAIL'), []);
  assert.equal(byId(r, 'refs_critical').status, 'PASS');
});
test('a page whose script is missing FAILS when judged with the live tree', () => {
  const t = mk({ ...good(), 'index.html': '<html><script src="/gone.js"></script></html>' }), live = mk({ 'x.txt': '1' });
  assert.equal(byId(checkTree(t, { liveDir: live }), 'refs_critical').status, 'FAIL');
});
test('without --live a missing root script is a WARN, not a verdict (overlay builds ship no root scripts)', () => {
  const t = mk({ ...good(), 'index.html': '<html><script src="/urgent66.js"></script></html>' });
  assert.equal(byId(checkTree(t), 'refs_critical').status, 'WARN');
});
test('with --live a root script that the live tree provides resolves', () => {
  const t = mk({ ...good(), 'index.html': '<html><script src="/urgent66.js"></script></html>' }), live = mk({ 'urgent66.js': 'var u=1;' });
  assert.equal(byId(checkTree(t, { liveDir: live }), 'refs_critical').status, 'PASS');
});
test('broken JSON and broken JS FAIL by name', () => {
  const r = checkTree(mk({ ...good(), 'bad.json': '{nope', 'bad.js': 'function(' }));
  assert.equal(byId(r, 'json_parse').status, 'FAIL'); assert.match(byId(r, 'json_parse').items[0], /bad\.json/);
  assert.equal(byId(r, 'js_syntax').status, 'FAIL'); assert.match(byId(r, 'js_syntax').items[0], /bad\.js/);
});
test('a script is compiled, never executed', () => {
  const marker = path.join(os.tmpdir(), `pd-ran-${process.pid}`);
  checkTree(mk({ ...good(), 'side.js': `require('fs').writeFileSync(${JSON.stringify(marker)},'ran')` }));
  assert.equal(fs.existsSync(marker), false);
});
test('service worker cache name must change when any file differs from live', () => {
  const live = mk({ 'index.html': 'a', 'sw.js': "const CACHE='brh-v1';" });
  const same = mk({ 'index.html': 'b', 'sw.js': "const CACHE='brh-v1';" });
  const bumped = mk({ 'index.html': 'b', 'sw.js': "const CACHE='brh-v2';" });
  assert.equal(byId(checkTree(same, { liveDir: live }), 'sw_cache').status, 'FAIL');
  assert.equal(byId(checkTree(bumped, { liveDir: live }), 'sw_cache').status, 'PASS');
});
test('a bad _routes.json FAILS', () => {
  assert.equal(byId(checkTree(mk({ ...good(), '_routes.json': '{"exclude":[]}' })), 'routes').status, 'FAIL');
});
test('the tool never writes to the tree it checks', () => {
  const t = mk(good()); const snap = () => JSON.stringify(fs.readdirSync(t).map((f) => [f, fs.statSync(path.join(t, f)).mtimeMs]));
  const before = snap(); spawnSync('node', [TOOL, t, '--county', 'broome'], { encoding: 'utf8' }); assert.equal(snap(), before);
});
test('the command exits 1 on a tree that lacks the crisis strip, and says it is not a full check without --live', () => {
  const r = spawnSync('node', [TOOL, mk(good()), '--county', 'tioga'], { encoding: 'utf8' });
  assert.equal(r.status, 1); assert.match(r.stdout, /NOT a full pre-deploy check/); assert.match(r.stdout, /Crisis strip/);
});
test('bad arguments exit 2, not 0', () => {
  assert.equal(spawnSync('node', [TOOL], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync('node', [TOOL, '/no/such/dir'], { encoding: 'utf8' }).status, 2);
});
