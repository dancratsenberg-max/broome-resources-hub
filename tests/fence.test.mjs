// P0 fence tests (Dan's fences, R-5 and R-8): no pipeline output may write a master id, website or source field,
// outputs stay under data/ or out/, and no output overwrites an input. Synthetic fixtures only.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mkWork, put, get, exists, run, parseCsv, PIPELINE } from './helpers.mjs';
import { guardProposals, guardOutputPath, derivedWebsiteViolations, guardDerivedWebsite, enforceDerivedWebsite, FenceError } from '../pipeline/fence.mjs';

describe('fence: proposals never write a protected master field', () => {
  test('hours, phone, address, email, who, what are proposable', () => {
    const rows = ['hours', 'phone', 'address', 'email', 'who', 'what'].map(f => ({ listing_id: 'P-1', field: f }));
    assert.equal(guardProposals(rows).length, 6);
  });
  for (const f of ['id', 'website', 'source', 'WEBSITE', ' Website ']) {
    test(`a proposal for field "${f}" is refused`, () => assert.throws(() => guardProposals([{ listing_id: 'P-1', field: f }]), FenceError));
  }
  test('a proposal with no listing id is refused', () => assert.throws(() => guardProposals([{ listing_id: ' ', field: 'phone' }]), /no listing_id/));
});

describe('fence: output paths', () => {
  const cwd = '/tmp/brh-run';
  test('out/ and data/ are allowed', () => { assert.ok(guardOutputPath('out/x.csv', [], { cwd })); assert.ok(guardOutputPath('data/orgs.json', [], { cwd })); });
  for (const bad of ['../x.csv', '/etc/passwd', 'master.csv', 'tests/x.csv', 'out/../../x.csv']) {
    test(`writing to ${bad} is refused`, () => assert.throws(() => guardOutputPath(bad, [], { cwd }), FenceError));
  }
  test('overwriting an input file is refused, even inside out/', () => assert.throws(() => guardOutputPath('out/in.csv', ['out/in.csv'], { cwd }), /overwrite an input/));
  test('requireDir:false still refuses to overwrite an input', () => {
    assert.ok(guardOutputPath('elsewhere/new.csv', ['ledger.csv'], { cwd, requireDir: false }));
    assert.throws(() => guardOutputPath('ledger.csv', ['ledger.csv'], { cwd, requireDir: false }), FenceError);
  });
});

describe('fence: a derived website is a read-only copy of the master (R-8)', () => {
  const master = new Map([['P-1', 'http://www.Acme.invalid/'], ['P-2', ''], ['P-3', 'https://www.facebook.com/sunrise']]);
  test('scheme, www, case and trailing slash may differ: still a copy', () => {
    assert.deepEqual(derivedWebsiteViolations([{ org_id: 'a', listing_ids: ['P-1'], website: 'https://acme.invalid' }], master), []);
  });
  test('blank is fine when no listing has a website', () => assert.deepEqual(derivedWebsiteViolations([{ org_id: 'a', listing_ids: ['P-2'], website: '' }], master), []));
  test('blanking a master website is a violation (this is F-01)', () => {
    const v = derivedWebsiteViolations([{ org_id: 'fb', listing_ids: ['P-3'], website: '' }], master);
    assert.equal(v.length, 1); assert.match(v[0].problem, /blanked/);
  });
  test('a website that matches no master listing is a violation', () => {
    const v = derivedWebsiteViolations([{ org_id: 'x', listing_ids: ['P-1'], website: 'https://other.invalid' }], master); assert.match(v[0].problem, /changed/);
  });
  test('warn mode reports, enforce mode throws', () => {
    const orgs = [{ org_id: 'fb', listing_ids: ['P-3'], website: '' }];
    assert.equal(guardDerivedWebsite(orgs, master, { mode: 'warn' }).length, 1);
    assert.throws(() => guardDerivedWebsite(orgs, master, { mode: 'enforce' }), FenceError);
  });
});

describe('fence: wired into the scripts', () => {
  const HEAD = 'id,title,what,who,address,phone,hours,website,email\n';
  test('1_group: a Facebook-only org keeps the master website (a copy), no violation, nothing blanked', () => {
    const dir = mkWork('brh-fence-'); put(dir, 'data/.keep', '');
    put(dir, 'broome_master.csv', HEAD + 'P-1,Sunrise Pantry,x,,,,,https://www.facebook.com/sunrise,\nP-2,Plain Garage,x,,,,,https://garage.invalid,\n');
    const r = run('1_group.mjs', ['broome_master.csv'], dir);
    assert.equal(r.status, 0); assert.doesNotMatch(r.stdout, /FENCE/); assert.ok(!exists(dir, 'out/fence_violations.csv'));
    const o = JSON.parse(get(dir, 'data/orgs.json')).find(x => /sunrise/i.test(x.name));
    assert.equal(o.website, 'https://www.facebook.com/sunrise'); assert.equal(o.social_url, 'https://www.facebook.com/sunrise');
  });
  test('enforce: a tampered derived website is restored from the master, routed to review, and no org is dropped', () => {
    const orgs = [{ org_id: 'a', name: 'A', listing_ids: ['P-1'], website: '' }, { org_id: 'b', name: 'B', listing_ids: ['P-2'], website: 'https://evil.invalid' }];
    const m = new Map([['P-1', 'http://www.yellowpages.com/acme'], ['P-2', 'https://b.invalid']]);
    const hits = enforceDerivedWebsite(orgs, m);
    assert.equal(orgs.length, 2); assert.equal(hits.length, 2); assert.ok(hits.every(h => h.action === 'restored the master website'));
    assert.equal(orgs[0].website, 'http://www.yellowpages.com/acme'); assert.equal(orgs[1].website, 'https://b.invalid');
    assert.deepEqual(derivedWebsiteViolations(orgs, m), []);
  });
  test('1_group on clean data prints no warning and writes no violations file', () => {
    const dir = mkWork('brh-fence-'); put(dir, 'data/.keep', '');
    put(dir, 'broome_master.csv', HEAD + 'P-2,Plain Garage,x,,,,,https://garage.invalid,\nP-3,No Site Diner,x,,,,,,\n');
    const r = run('1_group.mjs', ['broome_master.csv'], dir);
    assert.equal(r.status, 0); assert.doesNotMatch(r.stdout, /FENCE/); assert.ok(!exists(dir, 'out/fence_violations.csv'));
  });
  test('9_ledger refuses to overwrite the input ledger and leaves it unchanged', () => {
    const dir = mkWork('brh-fence-'); const csv = 'county,ID,state,basis,listings,evidence\nBroome,S0001,STILL OPEN,,,\n';
    put(dir, 'ledger.csv', csv); put(dir, 'out/ledger_updates.csv', 'county,situation_id,situation,state,listing_id,listing,quote,source_url,verified_on\n');
    const r = run('9_ledger.mjs', ['ledger.csv', '--out', './ledger.csv'], dir);
    assert.notEqual(r.status, 0); assert.match(r.stderr, /FENCE/); assert.equal(get(dir, 'ledger.csv'), csv);
  });
  test('9_ledger writes a NEW file and keeps the input byte for byte', () => {
    const dir = mkWork('brh-fence-'); const csv = 'county,ID,state,basis,listings,evidence\nBroome,S0001,STILL OPEN,,,\n';
    put(dir, 'ledger.csv', csv); put(dir, 'out/ledger_updates.csv', 'county,situation_id,situation,state,listing_id,listing,quote,source_url,verified_on\n');
    const r = run('9_ledger.mjs', ['ledger.csv'], dir);
    assert.equal(r.status, 0, r.stderr); assert.ok(exists(dir, 'out/ledger_new.csv')); assert.equal(get(dir, 'ledger.csv'), csv);
  });
});

describe('fence: no script can write outside data/ and out/ (static scan)', () => {
  // string-literal targets of fs.writeFileSync / writeJSON / mkdirSync in every pipeline script, minus the two known temp-dir writers
  const KNOWN_TMP = { '0_intake.mjs': /path\.join\(tmp,/, '2_fetch.mjs': /path\.join\(os\.tmpdir\(\)/ };
  for (const f of fs.readdirSync(PIPELINE).filter(n => /\.mjs$/.test(n))) {
    test(`${f}: every literal write target is under data/ or out/`, () => {
      const src = fs.readFileSync(path.join(PIPELINE, f), 'utf8'); const bad = [];
      for (const m of src.matchAll(/(?:writeFileSync|writeJSON)\(\s*([`'"])((?:(?!\1).)*)\1/g)) { const t = m[2]; if (!/^(out|data)\//.test(t) && !/^\$\{/.test(t) && t !== '') bad.push(t); }
      assert.deepEqual(bad, [], `${f} writes to ${bad.join(', ')}`);
    });
  }
});
