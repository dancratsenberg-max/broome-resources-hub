import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { diff, parseCSV, normTier } from '../tools/crisis_grade_diff.mjs';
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
