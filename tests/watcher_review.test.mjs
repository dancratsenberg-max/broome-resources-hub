// Watcher findings -> review file. Fixtures only (no network, no D1). Proves: ids never changed, one hold reason only,
// closures go to a person, repeats collapse, unmatched findings are kept apart, quiet when nothing is broken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { toReview, triage } from '../tools/watcher_findings_to_review.mjs';
import { FenceError } from '../pipeline/fence.mjs';

const TOOL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'watcher_findings_to_review.mjs');
const orgs = [
  { org_id: 'ORG-1', name: 'Acme Clinic', county: 'Broome', website: 'https://www.acme.invalid/', social_url: '', listing_ids: ['P-0001', 'P-0002'] },
  { org_id: 'ORG-2', name: 'Pantry', county: 'Tioga', website: '', social_url: 'https://facebook.com/pantry.invalid', listing_ids: ['3-0007'] },
  { org_id: 'ORG-3', name: 'Shared A', county: 'Broome', website: 'https://shared.invalid', listing_ids: ['P-0100'] },
  { org_id: 'ORG-4', name: 'Shared B', county: 'Broome', website: 'http://www.shared.invalid/x', listing_ids: ['P-0101'] },
];
const f = (o) => ({ severity: 'HIGH', kind: 'closure_wording', name: 'x', county: 'Broome', category: 'c', url: 'https://acme.invalid/', detail: '', ...o });

test('a finding fans out to every listing id of the owning org, with the ids unchanged', () => {
  const { review } = toReview([f({})], orgs);
  assert.deepEqual(review.map((r) => r.listing_id).sort(), ['P-0001', 'P-0002']);
  assert.ok(review.every((r) => r.org_id === 'ORG-1' && r.field === 'review_status'));
});
test('closure wording goes to a person and proposes NO hold', () => {
  const [r] = toReview([f({})], orgs).review;
  assert.equal(r.needs_person, 'yes'); assert.equal(r.proposed_hold_reason, ''); assert.equal(r.proposed_action, 'person_review');
});
test('site_down: first failure waits; 2+ runs proposes only "Source not read"', () => {
  assert.equal(triage('site_down', 'HTTP 500 (failing 1 run in a row)').hold, '');
  assert.equal(triage('site_down', 'HTTP 500 (failing 1 run in a row)').action, 'wait_one_more_run');
  const t = triage('site_down', 'timeout (failing 3 runs in a row)');
  assert.equal(t.hold, 'Source not read'); assert.match(t.note, /never "closed"/);
});
test('only one of the four hold reasons can ever be proposed', () => {
  const kinds = ['site_down', 'closure_wording', 'phone_changed', 'moved_domain', 'hours_changed', 'content_changed', 'recovered', 'weird_new_kind'];
  for (const k of kinds) for (const d of ['', '(failing 2 runs in a row)']) assert.ok(['', 'Source not read'].includes(triage(k, d).hold));
});
test('a domain move never proposes a source-link change; it is a person review', () => {
  const [r] = toReview([f({ kind: 'moved_domain', detail: 'now lands on https://new.invalid' })], orgs).review;
  assert.equal(r.needs_person, 'yes'); assert.match(r.note, /protected/);
  assert.ok(!Object.keys(r).some((k) => ['id', 'website', 'source'].includes(k)));
});
test('repeats of the same site+kind collapse to the worst severity (one flag, one place)', () => {
  const { review } = toReview([f({ severity: 'LOW', kind: 'phone_changed' }), f({ severity: 'HIGH', kind: 'phone_changed' }), f({ severity: 'MEDIUM', kind: 'phone_changed' })], orgs);
  assert.equal(review.length, 2); assert.ok(review.every((r) => r.severity === 'HIGH'));
});
test('an org\'s own Facebook page matches (social-only orgs are watched too)', () => {
  const { review } = toReview([f({ url: 'https://www.facebook.com/pantry.invalid/', kind: 'phone_changed' })], orgs);
  assert.deepEqual(review.map((r) => r.listing_id), ['3-0007']);
});
test('two orgs on one site both get the row, marked shared', () => {
  const { review } = toReview([f({ url: 'https://shared.invalid/', kind: 'phone_changed' })], orgs);
  assert.deepEqual(review.map((r) => r.listing_id).sort(), ['P-0100', 'P-0101']); assert.ok(review.every((r) => r.shared_site_orgs === 2));
});
test('a site no org owns lands in unmatched, not in the review rows', () => {
  const { review, unmatched } = toReview([f({ url: 'https://nobody.invalid/' })], orgs);
  assert.equal(review.length, 0); assert.equal(unmatched.length, 1);
});
test('D1-style column names are accepted', () => {
  const { review } = toReview([{ sev: 'high', finding_type: 'phone_changed', site_url: 'https://acme.invalid', org_name: 'Acme', details: 'added 607' }], orgs);
  assert.equal(review.length, 2); assert.equal(review[0].kind, 'phone_changed');
});
test('--min-severity drops lower findings', () => {
  assert.equal(toReview([f({ severity: 'LOW', kind: 'title_changed' })], orgs, { minSeverity: 'MEDIUM' }).review.length, 0);
});
test('a row with no listing id is refused by the fence, never written', () => {
  assert.throws(() => toReview([f({})], [{ org_id: 'O', name: 'n', website: 'https://acme.invalid', listing_ids: [''] }]), FenceError);
});
test('CLI: writes under out/, never overwrites an input, and is quiet when there is nothing', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-')); fs.mkdirSync(path.join(d, 'out'));
  fs.writeFileSync(path.join(d, 'findings.csv'), 'severity,kind,name,county,category,url,detail\nHIGH,phone_changed,Acme,Broome,Health,https://acme.invalid/,added 607-555-0100\nLOW,title_changed,Z,Broome,Health,https://nobody.invalid/,x\n');
  fs.writeFileSync(path.join(d, 'orgs.json'), JSON.stringify(orgs));
  const run = (...args) => spawnSync('node', [TOOL, ...args], { cwd: d, encoding: 'utf8' });
  const r = run('--findings', 'findings.csv', '--orgs', 'orgs.json');
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /2 listing row\(s\) \(2 HIGH\), 1 unmatched/);
  const csv = fs.readFileSync(path.join(d, 'out', 'watcher_review.csv'), 'utf8'); assert.match(csv, /P-0001/); assert.match(csv, /P-0002/);
  assert.ok(fs.existsSync(path.join(d, 'out', 'watcher_review_unmatched.csv')));
  assert.notEqual(run('--findings', 'findings.csv', '--orgs', 'orgs.json', '--out', 'findings.csv').status, 0);       // overwrite an input: refused
  assert.notEqual(run('--findings', 'findings.csv', '--orgs', 'orgs.json', '--out', '../escape.csv').status, 0);      // outside out/: refused
  fs.writeFileSync(path.join(d, 'empty.csv'), 'severity,kind,name,county,category,url,detail\n');
  const q = run('--findings', 'empty.csv', '--orgs', 'orgs.json', '--out', 'out/quiet.csv');
  assert.match(q.stdout, /Nothing written/); assert.equal(fs.existsSync(path.join(d, 'out', 'quiet.csv')), false);
  assert.equal(JSON.stringify(JSON.parse(fs.readFileSync(path.join(d, 'orgs.json'), 'utf8'))), JSON.stringify(orgs));  // orgs.json untouched
});
