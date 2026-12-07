// F-20: the tier review sample is spread over the whole list and reproducible, not just the first rows of the file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkWork, put, get, run, parseCsv } from './helpers.mjs';

const orgs = n => Array.from({ length: n }, (_, i) => ({ org_id: `org-${String(i).padStart(4, '0')}`, name: `Plain Company ${i}`, county: 'Broome', website: '', listing_names: [`Plain Company ${i}`], listing_ids: [`P-${i}`], what: ['widgets'], categories: [] }));
const sample = () => { const d = mkWork('brh-tier-'); put(d, 'data/orgs.json', orgs(300)); const r = run('1b_tier.mjs', [], d); assert.equal(r.status, 0, r.stderr); return parseCsv(get(d, 'out/tier_sample.csv')).map(x => x.name); };

test('F-20: 40 sampled from 300 same-length ids is not just the first 40 rows', () => {
  const s = sample(); assert.equal(s.length, 40);
  const firstRows = new Set(orgs(40).map(o => o.name)); assert.ok(s.filter(n => firstRows.has(n)).length < 20, 'sample is dominated by the first rows of the file');
  const idx = s.map(n => +n.split(' ').pop()); assert.ok(Math.max(...idx) > 150, 'sample never reaches the second half of the list');
});
test('F-20: the sample is reproducible', () => assert.deepEqual(sample(), sample()));
