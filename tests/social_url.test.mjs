// F-01 / R-1: an org whose only page is its own Facebook/Instagram is needs_person, never no_site.
// Only the no-network path of 2_fetch is exercised (no website => no request is made). Synthetic data, .invalid hosts.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, get, getJSON, run, org } from './helpers.mjs';

describe('2_fetch: social-only orgs are needs_person, never no_site', () => {
  const fetchOne = o => {
    const dir = mkWork('brh-social-'); put(dir, 'data/orgs.json', [o]);
    const r = run('2_fetch.mjs', [], dir); assert.equal(r.status, 0, r.stderr);
    return getJSON(dir, `data/pages/${o.org_id}.json`);
  };
  test('website blank + social_url set -> needs_person, page recorded', () => {
    const p = fetchOne({ ...org('S1'), website: '', social_url: 'https://www.facebook.com/sunrise' });
    assert.equal(p.status, 'needs_person'); assert.equal(p.social_url, 'https://www.facebook.com/sunrise');
  });
  test('website blank + no social_url -> still no_site', () => assert.equal(fetchOne({ ...org('S2'), website: '' }).status, 'no_site'));
  test('an org carrying both reads the own website, not the social page (no_site is never produced)', () => {
    const p = fetchOne({ ...org('S3'), website: 'http://127.0.0.1:1/', social_url: 'https://www.facebook.com/x' });
    assert.notEqual(p.status, 'no_site'); assert.notEqual(p.status, 'needs_person');
  });
});
