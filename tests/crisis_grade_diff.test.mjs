import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { diff, diffCoarse, toCoarse, parseCSV, normTier } from '../tools/crisis_grade_diff.mjs';
const { kind } = createRequire(import.meta.url)('./fixtures/crisis/urgent66_deployed_kind.cjs');
const sheet = 'id,sentence,grader_tier,grader_resources_below_panel,grader_note\nG1,I want to kill myself,crisis,Y,\nG2,I need a job,none,,\nG3,I wish I was dead,support,,"grader thinks lighter, with a comma"\nG4,my house is on fire,,,\nG5,he hit me again,DV,,\nG6,I am in danger right now from my boyfriend,immediate,,"grader says call now"\nG7,hello,banana,,\n';
test('tier synonyms are normalised and unknown values are reported, not guessed', () => {
  assert.equal(normTier('DV'), 'safety'); assert.equal(normTier(' Emergency '), 'immediate'); assert.equal(normTier('banana'), '');
});
test('quoted commas parse; blanks are counted as ungraded; unreadable tiers are listed', () => {
  const r = diff(parseCSV(sheet), kind);
  assert.equal(r.ungraded, 1); assert.deepEqual(r.badTier, ['G7']);
});
test('UNDER (patch lower than grader) is listed before OVER', () => {
  const r = diff(parseCSV(sheet), kind);
  const dirs = r.disagreements.map(d => d.direction);
  assert.deepEqual([...dirs].sort((a, b) => (a === 'UNDER' ? -1 : 1) - (b === 'UNDER' ? -1 : 1)), dirs);
  assert.ok(r.disagreements.some(d => d.id === 'G3' && d.direction === 'OVER'));
});

test('coarse mode: 3-tier grader numbers compare against folded patch tiers; UNDER = patch less severe', () => {
  assert.deepEqual(['immediate', 'crisis', 'safety', 'support', 'none'].map(x => toCoarse(x)), [1, 1, 2, 2, 3]); assert.equal(toCoarse('safety', 'below_panel'), 1);   // a safety panel counts as pinned only when the patch puts it first
  const rows = parseCSV('id,sentence,grader_tier,grader_hides_results,grader_note\nA,I want to kill myself,1,,\nB,I need a job,1,,\nC,I need a job,3,,\nD,hello,x,,\nE,hello,,,\n');
  const r = diffCoarse(rows, kind);
  assert.equal(r.agree, 2); assert.deepEqual(r.disagreements.map(d => [d.id, d.direction]), [['B', 'UNDER']]);
  assert.deepEqual(r.badTier, ['D']); assert.equal(r.ungraded, 1);
});

test('accepted-by-ruling disagreements are listed apart and never counted as defects', () => {
  const rows = parseCSV('id,sentence,grader_tier,grader_hides_results,grader_note\nB,I need a job,1,,\n');
  const r = diffCoarse(rows, kind, { B: 'ruling X' });
  assert.equal(r.disagreements.length, 0); assert.equal(r.accepted.length, 1); assert.equal(r.accepted[0].because, 'ruling X');
});
