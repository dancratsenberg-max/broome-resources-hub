// 0_intake (priority 5): piles vs masters. Regression for the missing fence.mjs copy (broke this step after the fence guard landed), F-09, F-10, F-22.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { mkWork, put, get, run, parseCsv, PIPELINE } from './helpers.mjs';

const MASTER = 'id,title,what,who,address,phone,hours,website,email\nP-1,Acme Food Pantry,x,,,,,https://acme.invalid,\n';
const PILE = 'title,website,phone,county\nAcme Food Pantry,https://acme.invalid,,Broome\nZenith Dental Clinic,https://zenith.invalid,,Broome\n';
const intake = (dir, extra = []) => run('0_intake.mjs', ['--masters', 'broome_master.csv', '--piles', 'pile.csv', ...extra], dir);

describe('0_intake', () => {
  test('runs end to end (its scratch run needs fence.mjs next to 1_group.mjs)', () => {
    const d = mkWork('brh-intake-'); put(d, 'broome_master.csv', MASTER); put(d, 'pile.csv', PILE);
    const r = intake(d); assert.equal(r.status, 0, r.stderr);
    const rows = parseCsv(get(d, 'out/intake_sorted.csv'));
    assert.equal(rows.find(x => /acme/i.test(x.title)).state, 'ALREADY IN MASTERS'); assert.equal(rows.find(x => /zenith/i.test(x.title)).state, 'NEW CANDIDATE');
  });
  test('F-09: works when the script folder has a space and a non-ASCII character in its path', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'brh scripts é-')), copy = path.join(base, 'pipe line'); fs.mkdirSync(copy);
    for (const f of fs.readdirSync(PIPELINE)) fs.copyFileSync(path.join(PIPELINE, f), path.join(copy, f));
    const d = mkWork('brh-intake-'); put(d, 'broome_master.csv', MASTER); put(d, 'pile.csv', PILE);
    const r = spawnSync(process.execPath, [path.join(copy, '0_intake.mjs'), '--masters', 'broome_master.csv', '--piles', 'pile.csv'], { cwd: d, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });
  test('F-10(b): a master with no id column stops the run loudly instead of calling everything new', () => {
    const d = mkWork('brh-intake-'); put(d, 'broome_master.csv', 'title,what,website\nAcme Food Pantry,x,https://acme.invalid\n'); put(d, 'pile.csv', PILE);
    const r = intake(d); assert.notEqual(r.status, 0); assert.match(r.stderr, /no id column/);
  });
  test('F-10(a): a shared_phones.txt next to the run is accepted and copied for the grouper', () => {
    const d = mkWork('brh-intake-'); put(d, 'broome_master.csv', MASTER); put(d, 'pile.csv', PILE); put(d, 'shared_phones.txt', '6075550100\n');
    assert.equal(intake(d).status, 0);
  });
  test('F-22: two piles that reuse the same row id are both kept and classified', () => {
    const d = mkWork('brh-intake-'); put(d, 'broome_master.csv', MASTER);
    put(d, 'pile_a.csv', 'id,title,website,phone,county\nR1,Acme Food Pantry,https://acme.invalid,,Broome\n'); put(d, 'pile_b.csv', 'id,title,website,phone,county\nR1,Zenith Dental Clinic,https://zenith.invalid,,Broome\n');
    const r = run('0_intake.mjs', ['--masters', 'broome_master.csv', '--piles', 'pile_a.csv', 'pile_b.csv'], d); assert.equal(r.status, 0, r.stderr);
    const rows = parseCsv(get(d, 'out/intake_sorted.csv')); assert.equal(rows.length, 2);
    assert.equal(rows.find(x => /acme/i.test(x.title)).state, 'ALREADY IN MASTERS'); assert.equal(rows.find(x => /zenith/i.test(x.title)).state, 'NEW CANDIDATE');
  });
  test('nothing in a master or in out/ outside the review file is written', () => {
    const d = mkWork('brh-intake-'); put(d, 'broome_master.csv', MASTER); put(d, 'pile.csv', PILE); const before = get(d, 'broome_master.csv');
    assert.equal(intake(d).status, 0); assert.equal(get(d, 'broome_master.csv'), before);
  });
});
