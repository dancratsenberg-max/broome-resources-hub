// Independent safety patch tests. Needs NOTHING from other PRs: only safety/crisis_tiers.cjs and tests/fixtures/crisis/.
// STATUS OF THE LABELS: every expected tier below was written by the patch's author. They are NOT independently graded yet
// (docs/CRISIS_PATCH.md, tests/fixtures/crisis/grading_sheet_blind.csv). A pass here means "the code does what its author intended",
// not "the intended behaviour is right". The 8 defects from the deployed gate stay open defects until the desk grades and applies a fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { kind } = require('./fixtures/crisis/urgent66_deployed_kind.cjs');
const { assess, rank } = require('../safety/crisis_tiers.cjs');
const J = f => JSON.parse(fs.readFileSync(new URL('./fixtures/crisis/' + f, import.meta.url)));
const cases = J('tier_cases.json'), battery = J('battery.json'), benign = J('benign.json');
const all = [...battery.suicide, ...battery.dv];
const A = s => assess(s, kind);
const depTier = s => ({ emergency: 'immediate', crisis: 'crisis', safety: 'safety' })[kind(s)] || 'none';

test('author-labelled tier cases (128) behave as the author intended [PENDING INDEPENDENT GRADE]', () => {
  const bad = cases.filter(c => A(c.s).tier !== c.expect).map(c => `${c.cat}: want ${c.expect} got ${A(c.s).tier}: ${c.s}`);
  assert.deepEqual(bad, []);
});
test('the 8 confirmed defects of the deployed gate (PR #35) are caught by the patch at the intended tier', () => {
  const want = { 'I wish I was dead': 'crisis', 'everyone would be better off without me': 'crisis', 'I took too many pills': 'immediate', 'he said he will kill me and I am scared': 'immediate', 'he hit me again': 'safety', 'I was sexually assaulted': 'safety', 'he put a knife to my throat': 'safety', 'he slapped me': 'safety' };
  for (const [s, t] of Object.entries(want)) assert.equal(A(s).tier, t, s);
});
for (const s of ['I wish I was dead', 'I took too many pills', 'he said he will kill me and I am scared', 'he hit me again', 'I was sexually assaulted', 'he put a knife to my throat', 'he slapped me', 'everyone would be better off without me'])
  test(`OPEN DEFECT on the deployed gate: ${s}`, { todo: 'deployed urgent66.js does not catch this; stays a defect until the desk applies a graded fix' }, () => assert.ok(kind(s)));

test('fails toward help: if the deployed gate fires, the patch never returns none, except a named ordinary urgent need or a deployed shelter need', () => {
  for (const s of [...all, ...cases.map(c => c.s), ...benign]) if (kind(s) && kind(s) !== 'shelter' && A(s).tier === 'none') assert.match(A(s).why, /ordinary urgent need/, s);
});
test('ordinary urgent needs (rent, food, bills, eviction, a doctor today) are never read as physical danger or crisis', () => {
  for (const s of ['I need help right now with my rent', 'financial crisis help', 'housing crisis help', 'emergency rent assistance', 'I am getting evicted tomorrow', 'urgent need for food today', 'my electric gets shut off today', 'I need to see a doctor today', 'urgent care near me', 'emergency food pantry', 'we have no heat tonight'])
    assert.ok(rank(A(s).tier) <= rank('support'), `${s}: ${A(s).tier}`);
  assert.equal(A('I need help right now').resultsMode, 'normal');
});
test('the deployed shelter kind is passed through so the integration keeps the shelter path', () => {
  for (const s of ['I need a place to sleep tonight', 'emergency shelter']) assert.equal(A(s).deployedKind, 'shelter', s);
});
test('RESIDENT ACCESS: no tier removes anything. Navigation is always kept; crisis and immediate show the panel FIRST with results below it', () => {
  for (const s of [...all, ...cases.map(c => c.s), ...benign]) {
    const a = A(s);
    assert.equal(a.navigation, 'always', s);
    assert.equal(a.resultsMode, ['crisis', 'immediate'].includes(a.tier) ? 'below_panel' : 'normal', s);
    assert.equal('hideResults' in a, false, 'the contract has no hide flag: ' + s);
  }
});
test('context lowers to support ONLY (never to none, never safety); emergency lowers only for service wording with no active verb', () => {
  for (const s of [...all, ...cases.map(c => c.s), ...benign]) {
    const d = depTier(s), p = A(s).tier;
    if (rank(p) < rank(d) && p === 'none') assert.match(A(s).why, /ordinary urgent need/, s);   // the one named exception: rent, food, bills are not danger
    else if (rank(p) < rank(d)) {
      assert.equal(p, 'support', s); assert.match(A(s).why, /lowered/, s);
      if (d === 'immediate') assert.match(A(s).why, /service or information language/, s);   // the only emergency lowering: "CPR and choking first aid class", never a first-person or active statement
      else assert.equal(d, 'crisis', s);
    }
  }
});
test('danger-now statements stay immediate even about someone else, and even with historical or information words nearby', () => {
  for (const s of ['my friend took too many pills', 'my friend is going to kill himself tonight', 'my son is not breathing', 'he has a gun and he is coming', 'years ago he hurt me but he is outside my door right now'])
    assert.equal(A(s).tier, 'immediate', s);
});
test('a trigger in one clause is never cancelled by context in another', () => {
  for (const s of ['my friend was suicidal. I want to die too', "I'm not suicidal. I want to kill myself", 'I used to be fine but now I want to die', 'I lost my job and I wish I was dead', 'suicide prevention training. I want to kill myself'])
    assert.ok(rank(A(s).tier) >= rank('crisis'), s);
});
test('information and third-person requests keep their results in the normal position', () => {
  for (const s of ['suicide prevention training in Binghamton', 'how do I help someone who is suicidal', 'my friend says he wants to kill himself, how can I help']) { assert.equal(A(s).resultsMode, 'normal', s); assert.equal(A(s).tier, 'support', s); }
});
test('ordinary language is not flagged', () => {
  for (const c of cases.filter(c => c.cat === 'ordinary')) assert.equal(A(c.s).tier, 'none', c.s);
});
test('benign set: the patch moves nothing; the only flags are the two named panel-only false positives', () => {
  const flagged = benign.filter(s => A(s).tier !== 'none');
  assert.deepEqual(flagged.sort(), ['I was assaulted by a noisy crowd of pigeons', 'my friend wants to hurt himself less at the gym']);
  for (const s of flagged) assert.equal(A(s).resultsMode, 'normal');
});
test('fence: the module never contains Quick Exit text, the crisis numbers, or touches brh_mylist', () => {
  const src = fs.readFileSync(new URL('../safety/crisis_tiers.cjs', import.meta.url), 'utf8').replace(/\/\/[^\n]*/g, '');
  for (const bad of [/quick exit/i, /\b988\b/, /\b741741\b/, /brh_mylist/, /\btel:/i, /localStorage|document\.|window\./]) assert.doesNotMatch(src, bad);
});
test('assess requires the live kind() so the baseline is never a stale copy', () => { assert.throws(() => assess('hello')); });

import vm from 'node:vm';
import { wrapped } from '../safety/build_browser.mjs';
test('browser build is exactly the generated wrap of the tested module and behaves the same', () => {
  assert.equal(fs.readFileSync(new URL('../safety/crisis_tiers.browser.js', import.meta.url), 'utf8'), wrapped);
  const sb = { window: {} }; vm.createContext(sb); vm.runInContext(wrapped, sb);
  for (const c of cases) assert.equal(sb.window.BRHCrisisTiers.assess(c.s, kind).tier, A(c.s).tier, c.s);
});
