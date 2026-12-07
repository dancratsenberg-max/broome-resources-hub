// F-08: a cloud routine starts on a fresh checkout (no data/ or out/); scripts must not crash on missing folders, and JSON writes are atomic.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { mkWork, put, get, exists, run } from './helpers.mjs';
import { writeJSON } from '../pipeline/lib.mjs';

describe('F-08: fresh checkout', () => {
  test('1_group runs in a folder with no data/ and no out/', () => {
    const dir = mkWork('brh-fresh-'); put(dir, 'broome_master.csv', 'id,title,what,who,address,phone,hours,website,email\nP-1,Acme,x,,,,,https://acme.invalid,\n');
    assert.ok(!exists(dir, 'data'));
    const r = run('1_group.mjs', ['broome_master.csv'], dir); assert.equal(r.status, 0, r.stderr); assert.ok(exists(dir, 'data/orgs.json'));
  });
  test('9_ledger writes to --out inside a folder that does not exist yet', () => {
    const dir = mkWork('brh-fresh-'); put(dir, 'ledger.csv', 'county,id,state,basis,listings,evidence\nBroome,S0001,STILL OPEN,,,\n');
    put(dir, 'out/ledger_updates.csv', 'county,situation_id,situation,state,listing_id,listing,quote,source_url,verified_on\n');
    const r = run('9_ledger.mjs', ['ledger.csv', '--out', 'reviews/new/ledger_new.csv'], dir); assert.equal(r.status, 0, r.stderr); assert.ok(exists(dir, 'reviews/new/ledger_new.csv'));
  });
  test('writeJSON creates the folder, leaves no temp file, and never half-writes over an old file', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'brh-wj-')), f = path.join(d, 'a/b/x.json');
    writeJSON(f, { n: 1 }); assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), { n: 1 }); assert.deepEqual(fs.readdirSync(path.dirname(f)), ['x.json']);
    const circular = {}; circular.me = circular;
    assert.throws(() => writeJSON(f, circular)); assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')), { n: 1 });
  });
});
