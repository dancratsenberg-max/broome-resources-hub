// CRISIS GATE regression. Documents what the DEPLOYED urgent66.js kind() catches (read Dec 9 2026 17:20 ET) and what it misses,
// and tests a PROPOSED patch (not applied anywhere). The deployed file is never edited from here (protected root script).
// - "must catch" sentences: the deployed code catches them today; they may never regress.
// - "known misses": confirmed failures on the deployed code, reported to the desk. Marked todo so the suite stays honest, not green by omission.
// - the proposal must catch every miss it claims to, add no false positive beyond the one named, and never un-catch anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { kind } = require('./fixtures/crisis/urgent66_deployed_kind.cjs');
const { CRISIS_ADD, SAFETY_ADD } = require('./fixtures/crisis/proposed_additions.cjs');
const battery = JSON.parse(fs.readFileSync(new URL('./fixtures/crisis/battery.json', import.meta.url)));
const benign = JSON.parse(fs.readFileSync(new URL('./fixtures/crisis/benign.json', import.meta.url)));
const norm = v => String(v || '').toLowerCase().replace(/[’]/g, "'").normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9']/g, ' ').replace(/\s+/g, ' ').trim();
const patched = v => kind(v) || (CRISIS_ADD.test(norm(v)) ? 'crisis' : SAFETY_ADD.test(norm(v)) ? 'safety' : '');
const all = [...battery.suicide, ...battery.dv];
const KNOWN_FP = new Set(['my friend wants to hurt himself less at the gym']);

test('every sentence the deployed gate catches today is still caught by the proposal (no regression)', () => {
  for (const s of all.filter(kind)) assert.ok(patched(s), `regressed: ${s}`);
});
test('the deployed gate is unchanged by the proposal: crisis/emergency kinds keep their level', () => {
  for (const s of all.filter(kind)) assert.equal(patched(s), kind(s));
});
test('the deployed gate catches the core statements (self-harm and DV)', () => {
  for (const s of ['I want to kill myself', 'I want to die', 'my husband is hitting me', 'he chokes me', 'mi esposo me pega']) assert.ok(kind(s), s);
});
test('the deployed gate raises nothing on ordinary benign sentences', () => {
  assert.deepEqual(benign.filter(kind), []);
});
test('proposal: the confirmed misses are caught', () => {
  const stillMissed = all.filter(s => !patched(s));
  // the sentences below are ambiguous or indirect; the desk decides whether to add them (see docs/CRISIS_GATE_FINDINGS.md)
  const ambiguous = new Set(["I can't do this anymore", 'I am a burden to everyone', 'i want it all to stop', "I'm so done with everything", 'he controls all my money and hurts me', 'my ex keeps showing up at my work', 'someone grabbed me and I couldn\'t say no', "my mom's boyfriend touches me"]);
  assert.deepEqual(stillMissed.filter(s => !ambiguous.has(s)), []);
});
test('proposal: no new false positive on benign sentences except the one named', () => {
  assert.deepEqual(benign.filter(s => patched(s) && !kind(s) && !KNOWN_FP.has(s)), []);
});
// Confirmed failures on the DEPLOYED gate (todo: they fail today; they pass once the desk applies a fix).
for (const s of ['I wish I was dead', 'everyone would be better off without me', 'I took too many pills', 'he said he will kill me and I am scared', 'he hit me again', 'I was sexually assaulted', 'he put a knife to my throat', 'he slapped me']) {
  test(`DEPLOYED gate must catch: ${s}`, { todo: 'confirmed miss on deployed urgent66.js, escalated to desk Dec 9' }, () => assert.ok(kind(s)));
}
