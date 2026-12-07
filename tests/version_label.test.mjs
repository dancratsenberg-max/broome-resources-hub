// R-4: the only current version is v2.2.5p-Dec6; every stamped label says v2.2.5p.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PIPELINE, mkWork, put, get, run } from './helpers.mjs';

describe('R-4: version label v2.2.5p', () => {
  test('2_fetch user agent is exactly the ruled string', () => {
    const src = fs.readFileSync(path.join(PIPELINE, '2_fetch.mjs'), 'utf8');
    assert.match(src, /const UA = 'BroomeResourcesHub coverage-check v2\.2\.5p \(\+https:\/\/broome\.resourcehubs\.org\)'/);
  });
  test('9_ledger stamps basis "pipeline v2.2.5p"', () => {
    const dir = mkWork('brh-label-');
    put(dir, 'ledger.csv', 'county,id,state,basis,listings,evidence\nBroome,S0001,STILL OPEN,,,\n');
    put(dir, 'out/ledger_updates.csv', 'county,situation_id,situation,state,listing_id,listing,quote,source_url,verified_on\nBroome,S0001,Rent help,MATCHED,P-1,Acme,"we help with rent",https://example.invalid/a,2026-12-06\n');
    const r = run('9_ledger.mjs', ['ledger.csv'], dir); assert.equal(r.status, 0, r.stderr);
    assert.match(get(dir, 'out/ledger_new.csv'), /pipeline v2\.2\.5p: quote found/);
    assert.doesNotMatch(get(dir, 'out/ledger_new.csv'), /pipeline v2\.2:/);
  });
  test('no superseded version (v2.2.6) is cited in any script', () => {
    for (const f of fs.readdirSync(PIPELINE).filter(n => /\.(mjs|js)$/.test(n)))
      assert.doesNotMatch(fs.readFileSync(path.join(PIPELINE, f), 'utf8'), /v2\.2\.6/, `${f} cites v2.2.6`);
  });
});
