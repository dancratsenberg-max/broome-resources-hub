// Desk ruling Dec 7 (Q-10): CONTROL decides, not the host.
//  - an org-controlled page on a generic host (linktr.ee, sites.google.com, its Facebook) is its own source when identifiably the org's;
//  - a directory entry the org did not publish (yellowpages, Yelp, BBB, chamber) is phone-fallback only: it never verifies a listing.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, getJSON, run, org } from './helpers.mjs';
import { hostClass } from '../pipeline/lib.mjs';

describe('hostClass', () => {
  const cases = { 'https://www.facebook.com/x': 'social', 'https://m.facebook.com/x': 'social', 'https://instagram.com/x': 'social',
    'https://www.yellowpages.com/acme': 'directory', 'https://www.yelp.com/biz/a': 'directory', 'https://www.bbb.org/x': 'directory', 'https://www.chamberofcommerce.com/x': 'directory',
    'https://linktr.ee/acme': 'org_generic', 'https://sites.google.com/view/acme': 'org_generic', 'https://acme.wixsite.com/home': 'org_generic',
    'https://bit.ly/abc': 'other_generic', 'https://www.google.com/maps/x': 'other_generic', 'https://acme.invalid/': 'own', '': '' };
  for (const [u, c] of Object.entries(cases)) test(`${u || '(blank)'} -> ${c || '(none)'}`, () => assert.equal(hostClass(u), c));
});

describe('2_fetch: no request is made for a directory or an unknown generic host', () => {
  const fetchOne = o => { const dir = mkWork('brh-class-'); put(dir, 'data/orgs.json', [o]); const r = run('2_fetch.mjs', [], dir); assert.equal(r.status, 0, r.stderr); return getJSON(dir, `data/pages/${o.org_id}.json`); };
  test('a yellowpages entry is no_site (phone-fallback only), never read as the org\'s source', () => {
    const p = fetchOne({ ...org('C1'), website: 'https://www.yellowpages.com/acme' });
    assert.equal(p.status, 'no_site'); assert.deepEqual(p.pages, []); assert.match(p.notes.join(' '), /directory_only/);
  });
  test('a directory entry plus the org\'s own social page goes to a person', () => assert.equal(fetchOne({ ...org('C2'), website: 'https://www.yelp.com/biz/a', social_url: 'https://www.facebook.com/a' }).status, 'needs_person'));
  test('an unknown generic host (bit.ly) goes to a person, not a robot', () => assert.equal(fetchOne({ ...org('C3'), website: 'https://bit.ly/abc' }).status, 'needs_person'));
  test('a Facebook page still goes to a person', () => assert.equal(fetchOne({ ...org('C4'), website: 'https://www.facebook.com/a' }).status, 'needs_person'));
});

describe('1_group keeps the website as the master wrote it for generic hosts', () => {
  test('yellowpages and linktr.ee websites are copied, not blanked, and the org count does not change', () => {
    const dir = mkWork('brh-class-'); put(dir, 'data/.keep', '');
    put(dir, 'broome_master.csv', 'id,title,what,who,address,phone,hours,website,email\nP-1,A Pantry,x,,,,,https://www.yellowpages.com/a,\nP-2,B Pantry,x,,,,,https://linktr.ee/b,\nP-3,C Garage,x,,,,,https://c.invalid,\n');
    assert.equal(run('1_group.mjs', ['broome_master.csv'], dir).status, 0);
    const o = getJSON(dir, 'data/orgs.json'); assert.equal(o.length, 3);
    assert.deepEqual(o.map(x => x.website).sort(), ['https://c.invalid', 'https://linktr.ee/b', 'https://www.yellowpages.com/a']);
  });
});
