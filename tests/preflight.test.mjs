// Preflight: runs 1_group on the masters and FAILS unless every listing id is present once and the counts match the manifest.
//   Real masters:  BRH_MASTERS_DIR=/path/to/three/master/csvs node --test tests/preflight.test.mjs   (npm run preflight)
//   Without BRH_MASTERS_DIR the real-masters test is SKIPPED and says so. The synthetic fixtures always run.
// Expected on the real masters (crew rulebook, Dec 6): 36,316 listings -> 33,838 organizations.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { COUNTIES, findMasters, readMaster, checkMasters, checkOrgs, preflight } from './preflight_lib.mjs';
import { mkWork } from './helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(here, 'fixtures', 'masters');
const fixManifest = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'masters_manifest.sample.json'), 'utf8'));
const realManifest = path.join(here, '..', 'manifest', 'masters_manifest.json');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const clone = o => JSON.parse(JSON.stringify(o));
const ids = () => Object.fromEntries(COUNTIES.map(c => [c, readMaster(findMasters(FIX)[c]).map(r => r.id)]));

describe('preflight on the synthetic fixtures (always runs)', () => {
  test('19 listings -> 17 organizations, hand-derived, and the manifest agrees', () => {
    assert.equal(fixManifest.counts.total, 19); assert.equal(fixManifest.orgs.total, 17);
    assert.deepEqual([fixManifest.orgs.Broome, fixManifest.orgs.Tioga, fixManifest.orgs.Jefferson], [10, 3, 4]);
  });
  test('passes: every id once, counts match, odd ids (TI-K001, TI-DSS, JE-AER, JE-FRC, JE-1000x) included', () => {
    const r = preflight(FIX, fixManifest); assert.deepEqual(r.problems, []); assert.match(r.summary, /^19 listings -> 17 organizations/);
  });
  test('the masters are never modified by a preflight run', () => {
    const before = COUNTIES.map(c => sha(findMasters(FIX)[c])); preflight(FIX, fixManifest);
    assert.deepEqual(COUNTIES.map(c => sha(findMasters(FIX)[c])), before);
  });
});

describe('preflight catches the failures it exists to catch', () => {
  test('a manifest id missing from the master (dropped or renumbered)', () => {
    const m = clone(fixManifest), i = ids(); i.Broome = i.Broome.filter(x => x !== 'P-0003');
    const p = checkMasters(i, m); assert.ok(p.some(x => /missing from the master/.test(x)), p.join(' | '));
  });
  test('a renumbered id shows up as one missing plus one extra', () => {
    const i = ids(); i.Broome = i.Broome.map(x => (x === 'P-0004' ? 'P-0400' : x));
    const p = checkMasters(i, fixManifest); assert.ok(p.some(x => /missing from the master/.test(x)) && p.some(x => /not in the manifest/.test(x)));
  });
  test('a new listing is not silently accepted: the manifest must be updated on purpose', () => {
    const i = ids(); i.Tioga = [...i.Tioga, 'TI-9999'];
    const p = checkMasters(i, fixManifest); assert.ok(p.some(x => /not in the manifest/.test(x)) && p.some(x => /manifest says 3/.test(x)));
  });
  test('duplicate id, blank id, and an id reused across counties', () => {
    const i = ids(); i.Broome = [...i.Broome, 'P-0001', ' ']; i.Tioga = [...i.Tioga, 'P-0002'];
    const p = checkMasters(i, fixManifest).join(' | ');
    assert.match(p, /duplicate id/); assert.match(p, /blank id/); assert.match(p, /more than one county/);
  });
  test('wrong organization counts, a lost listing id, and an id in two orgs', () => {
    const orgs = [{ county: 'Broome', listing_ids: ['P-0001'] }, { county: 'Broome', listing_ids: ['P-0001', 'P-0002'] }];
    const p = checkOrgs(orgs, ids(), fixManifest).join(' | ');
    assert.match(p, /manifest says 17/); assert.match(p, /missing from orgs\.json/); assert.match(p, /more than one org/);
  });
});

describe('preflight on the REAL masters (needs BRH_MASTERS_DIR)', () => {
  const dir = process.env.BRH_MASTERS_DIR;
  test('36,316 listings give 33,838 organizations with every id present exactly once', { skip: dir ? false : 'BRH_MASTERS_DIR is not set: real masters are never stored in the repo. Set it to the folder holding the three master CSVs.' }, () => {
    const before = COUNTIES.map(c => sha(findMasters(dir)[c]));
    const m = JSON.parse(fs.readFileSync(realManifest, 'utf8'));
    assert.equal(m.counts.total, 36316, 'manifest total is the record'); assert.equal(m.orgs.total, 33838);
    const r = preflight(dir, m);
    assert.deepEqual(r.problems, [], r.problems.join('\n'));
    assert.deepEqual(COUNTIES.map(c => sha(findMasters(dir)[c])), before, 'masters untouched');
  });
});
