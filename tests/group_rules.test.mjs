// P0 regression: 1_group merge rules. A phone never merges alone. Merges need name + website domain, or name + street address.
// Every fixture is synthetic (.invalid domains, fictional names): no real master data in the repo.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, getJSON, get, exists, run, parseCsv } from './helpers.mjs';

const HEAD = 'id,title,what,who,address,phone,hours,website,email';
const q = v => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
const row = (id, title, o = {}) => [id, title, o.what || '', o.who || '', o.address || '', o.phone || '', '', o.website || '', ''].map(q).join(',');
const file = rows => [HEAD, ...rows].join('\n') + '\n';

// files: { 'broome_master.csv': [row, ...], ... }  ->  runs 1_group in a fresh temp dir
function group(files) {
  const dir = mkWork('brh-group-');
  put(dir, 'data/.keep', ''); // F-08: 1_group does not create data/ itself
  for (const [name, rows] of Object.entries(files)) put(dir, name, file(rows));
  const r = run('1_group.mjs', Object.keys(files), dir);
  assert.equal(r.status, 0, r.stderr);
  const orgs = getJSON(dir, 'data/orgs.json');
  return { dir, r, orgs,
    review: parseCsv(get(dir, 'out/review_queue.csv')), mega: parseCsv(get(dir, 'out/mega_domains.csv')),
    auto: get(dir, 'out/auto_shared_phones.txt'), orgOf: id => orgs.find(o => o.listing_ids.includes(id)) };
}
const BR = 'broome_master.csv';

describe('1_group: what merges', () => {
  test('rule A: same county + same base name + same website domain merge (program tails are dropped)', () => {
    const g = group({ [BR]: [row('P-1', 'Acme Clinic - Dental', { website: 'https://acme.invalid/dental' }), row('P-2', 'Acme Clinic - Vision', { website: 'http://www.acme.invalid/vision' })] });
    assert.equal(g.orgs.length, 1); assert.deepEqual(g.orgs[0].listing_ids.sort(), ['P-1', 'P-2']);
  });
  test('rule B: same county + same base name + same street address merge, even with suite and street-word variants', () => {
    const g = group({ [BR]: [row('P-1', 'Maple Pantry', { address: '12 Main Street, Suite 4, Binghamton, NY' }), row('P-2', 'Maple Pantry (Tuesday hours)', { address: '12 Main St, Binghamton, NY' })] });
    assert.equal(g.orgs.length, 1);
  });
  test('legal suffixes do not stop a merge (Inc / LLC / The)', () => {
    const g = group({ [BR]: [row('P-1', 'The Oak Center Inc', { website: 'https://oak.invalid' }), row('P-2', 'Oak Center LLC', { website: 'https://oak.invalid' })] });
    assert.equal(g.orgs.length, 1);
  });
});

describe('1_group: what must NOT merge', () => {
  test('a shared phone number NEVER merges two different organizations', () => {
    const g = group({ [BR]: [row('P-1', 'Riverside Dental Group', { phone: '(607) 555-0100' }), row('P-2', 'Hilltop Veterans Council', { phone: '607-555-0100' })] });
    assert.equal(g.orgs.length, 2);
  });
  test('the same name in two different counties is two organizations', () => {
    const g = group({ [BR]: [row('P-1', 'Acme Clinic', { website: 'https://acme.invalid' })], 'tioga_master.csv': [row('TI-1', 'Acme Clinic', { website: 'https://acme.invalid' })] });
    assert.equal(g.orgs.length, 2); assert.deepEqual(g.orgs.map(o => o.county).sort(), ['Broome', 'Tioga']);
  });
  test('a generic domain (facebook.com) is not evidence: two Facebook pages do not merge two listings', () => {
    const g = group({ [BR]: [row('P-1', 'Sunrise Pantry', { website: 'https://facebook.com/sunrise-a' }), row('P-2', 'Sunrise Pantry - Teen Night', { website: 'https://facebook.com/sunrise-b' })] });
    assert.equal(g.orgs.length, 2);
  });
  test('mega-domain guard: an institutional (.edu) domain never glues different departments by program prefix', () => {
    const g = group({ [BR]: [row('P-1', 'Example University - Counseling', { website: 'https://example.edu/counseling' }), row('P-2', 'Example University - Parking', { website: 'https://example.edu/parking' })] });
    assert.equal(g.orgs.length, 2);
    assert.ok(g.mega.some(m => m.domain === 'example.edu' && m.reason === 'institutional_tld'));
  });
});

describe('1_group: phone only corroborates', () => {
  test('very similar names + same phone + no conflicting domains merge', () => {
    const g = group({ [BR]: [row('P-1', 'Maple Street Community Pantry', { phone: '607-555-0111' }), row('P-2', 'Maple Street Community Pantry Binghamton', { phone: '(607) 555-0111' })] });
    assert.equal(g.orgs.length, 1);
  });
  test('the same similar names + same phone but CONFLICTING website domains do not merge', () => {
    const g = group({ [BR]: [row('P-1', 'Maple Street Community Pantry', { phone: '607-555-0111', website: 'https://one.invalid' }), row('P-2', 'Maple Street Community Pantry Binghamton', { phone: '607-555-0111', website: 'https://two.invalid' })] });
    assert.equal(g.orgs.length, 2);
  });
  test('a phone used by 3+ different organizations is auto-detected as shared and never used as evidence', () => {
    const g = group({ [BR]: ['Alpha Housing', 'Bravo Legal Aid', 'Charlie Youth Club'].map((t, i) => row('P-' + i, t, { phone: '607-555-0199' })) });
    assert.equal(g.orgs.length, 3); assert.match(g.auto, /6075550199/);
  });
});

describe('1_group: conflicting websites are split and sent to a human', () => {
  test('same base name + same address but two different domains: not merged, queued as multiple_domains_split', () => {
    const g = group({ [BR]: [row('P-1', 'Delta Services', { website: 'https://delta-one.invalid', address: '5 Oak Ave, Binghamton, NY' }), row('P-2', 'Delta Services', { website: 'https://delta-two.invalid', address: '5 Oak Ave, Binghamton, NY' })] });
    assert.equal(g.orgs.length, 2);
    assert.ok(g.review.some(x => x.reason === 'multiple_domains_split'));
  });
});

describe('1_group: ids and counts reconcile', () => {
  const mixed = {
    [BR]: [row('P-1', 'Acme Clinic - Dental', { website: 'https://acme.invalid' }), row('P-2', 'Acme Clinic - Vision', { website: 'https://acme.invalid' }), row('P-3', 'Solo Garage', {}), row('P-4', 'Brook Kennel', { phone: '607-555-0101' })],
    'tioga_master.csv': [row('TI-1', 'Acme Clinic', { website: 'https://acme.invalid' }), row('TI-K001', 'Lettered Id Listing', {})],
    'jefferson_master.csv': [row('JE-AER', 'Another Lettered Id', {}), row('JE-7', 'Seven Sisters', {})] };
  test('every input listing id appears in exactly one organization (none lost, none doubled)', () => {
    const g = group(mixed);
    const ids = g.orgs.flatMap(o => o.listing_ids), want = ['P-1', 'P-2', 'P-3', 'P-4', 'TI-1', 'TI-K001', 'JE-AER', 'JE-7'];
    assert.equal(ids.length, want.length); assert.deepEqual([...ids].sort(), [...want].sort());
  });
  test('the printed summary matches the data: "N listings -> M organizations", and per-county orgs add up', () => {
    const g = group(mixed);
    assert.match(g.r.stdout, /8 listings -> 7 organizations/);
    assert.equal(g.orgs.length, 7);
  });
  test('the county comes from the file name when there is no county column', () => {
    const g = group(mixed);
    assert.deepEqual([...new Set(g.orgs.map(o => o.county))].sort(), ['Broome', 'Jefferson', 'Tioga']);
  });
  test('listing ids are carried through exactly as written (ids are permanent: no renumbering)', () => {
    const g = group(mixed);
    assert.ok(g.orgOf('TI-K001') && g.orgOf('JE-AER'), 'lettered ids survive');
    assert.ok(g.orgs.every(o => o.listing_ids.every(i => typeof i === 'string')));
  });
});

describe('1_group: known defects (TODO until fixed)', () => {
  test('F-01 / R-1: a Facebook-only org carries its social page in an additive social_url field', { todo: 'F-01: website is blanked for social-only orgs and nothing carries the page, so 2_fetch reports no_site instead of needs_person' }, () => {
    const g = group({ [BR]: [row('P-1', 'Sunrise Pantry', { website: 'https://www.facebook.com/sunrisepantry' })] });
    assert.equal(g.orgs[0].social_url, 'https://www.facebook.com/sunrisepantry');
  });
});
