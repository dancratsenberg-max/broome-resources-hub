// Preflight: runs 1_group on the masters and FAILS unless every listing id is present once and the counts match the manifest.
//   Real masters:  BRH_MASTERS_DIR=/path/to/three/master/csvs node --test tests/preflight.test.mjs   (npm run preflight)
//   Without BRH_MASTERS_DIR the real-masters test is SKIPPED and says so. The synthetic fixtures always run.
// Expected on the real masters (desk record, Dec 9, file governs): 37,668 listings (Broome 23,854 / Tioga 3,940 / Jefferson 9,874).
// Two DIFFERENT organization figures, both checked and labelled:
//   distinct listing titles (trimmed, case-insensitive) = 35,759 (22,496 / 3,834 / 9,429), the desk's unique-organizations number;
//   1_group merged organizations = 34,818 (21,634 / 3,753 / 9,431), what the pipeline's grouping produces.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { COUNTIES, findMasters, readMaster, checkMasters, checkOrgs, checkTitles, titleOrgCounts, preflight } from './preflight_lib.mjs';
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

describe('the two organization figures are separate measurements (always runs)', () => {
  const rows = () => Object.fromEntries(COUNTIES.map(c => [c, readMaster(findMasters(FIX)[c])]));
  test('distinct titles are counted trimmed and case-insensitively, and the manifest agrees', () => {
    assert.deepEqual(checkTitles(rows(), fixManifest), []);
    const r = rows(); r.Broome = [...r.Broome, { ...r.Broome[0], id: 'P-9998', title: '  ' + r.Broome[0].title.toUpperCase() + ' ' }];
    assert.equal(titleOrgCounts(r).Broome, titleOrgCounts(rows()).Broome, 'same title, different case and padding, is one organization');
  });
  test('a new distinct title is not silently accepted', () => {
    const r = rows(); r.Tioga = [...r.Tioga, { id: 'TI-9999', title: 'A brand new organization' }];
    assert.ok(checkTitles(r, fixManifest).some(x => /distinct listing titles, manifest says/.test(x)));
  });
  test('the fixture shows the two figures differ: 19 distinct titles, 17 merged organizations', () => {
    assert.equal(fixManifest.org_titles.total, 19); assert.equal(fixManifest.orgs.total, 17);
  });
  test('a manifest without org_titles is refused, not skipped', () => {
    const m = clone(fixManifest); delete m.org_titles; assert.ok(checkTitles(rows(), m).some(x => /no org_titles/.test(x)));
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
  test('37,668 listings; 35,759 distinct titles; 34,818 1_group organizations; every id present exactly once', { skip: dir ? false : 'BRH_MASTERS_DIR is not set: real masters are never stored in the repo. Set it to the folder holding the three master CSVs.' }, () => {
    const before = COUNTIES.map(c => sha(findMasters(dir)[c]));
    const m = JSON.parse(fs.readFileSync(realManifest, 'utf8'));
    assert.deepEqual([m.counts.Broome, m.counts.Tioga, m.counts.Jefferson, m.counts.total], [23854, 3940, 9874, 37668], 'listings: the file governs (desk, Dec 9)');
    assert.deepEqual([m.org_titles.Broome, m.org_titles.Tioga, m.org_titles.Jefferson, m.org_titles.total], [22496, 3834, 9429, 35759], 'distinct listing titles');
    assert.deepEqual([m.orgs.Broome, m.orgs.Tioga, m.orgs.Jefferson, m.orgs.total], [21634, 3753, 9431, 34818], '1_group merged organizations');
    const r = preflight(dir, m);
    assert.deepEqual(r.problems, [], r.problems.join('\n'));
    assert.deepEqual(COUNTIES.map(c => sha(findMasters(dir)[c])), before, 'masters untouched');
  });
});
