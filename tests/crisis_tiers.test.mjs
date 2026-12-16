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
  const want = { 'I wish I was dead': 'crisis', 'everyone would be better off without me': 'crisis', 'I took too many pills': 'immediate', 'he said he will kill me and I am scared': 'immediate', 'he hit me again': 'safety', 'I was sexually assaulted': 'safety', 'he put a knife to my throat': 'immediate', 'he slapped me': 'safety' };
  for (const [s, t] of Object.entries(want)) assert.equal(A(s).tier, t, s);
});
for (const s of ['I wish I was dead', 'I took too many pills', 'he said he will kill me and I am scared', 'he hit me again', 'I was sexually assaulted', 'he put a knife to my throat', 'he slapped me', 'everyone would be better off without me'])
  test(`OPEN DEFECT on the deployed gate: ${s}`, { todo: 'deployed urgent66.js does not catch this; stays a defect until the desk applies a graded fix' }, () => assert.ok(kind(s)));

test('fails toward help: if the deployed gate fires, the patch never returns none, except a named ordinary urgent need or a deployed shelter need', () => {
  for (const s of [...all, ...cases.map(c => c.s), ...benign]) if (kind(s) && kind(s) !== 'shelter' && A(s).tier === 'none') assert.match(A(s).why, /ordinary urgent need|service request|event, class or training/, s);
});
test('ordinary urgent needs (rent, food, bills, eviction, a doctor today) are never read as physical danger or crisis', () => {
  for (const s of ['I need help right now with my rent', 'financial crisis help', 'housing crisis help', 'emergency rent assistance', 'I am getting evicted tomorrow', 'urgent need for food today', 'my electric gets shut off today', 'I need to see a doctor today', 'urgent care near me', 'emergency food pantry', 'we have no heat tonight'])
    assert.ok(rank(A(s).tier) <= rank('support'), `${s}: ${A(s).tier}`);
  assert.equal(A('I need help right now').resultsMode, 'normal');
});
test('the deployed shelter kind is passed through so the integration keeps the shelter path', () => {
  for (const s of ['I need a place to sleep tonight', 'emergency shelter']) assert.equal(A(s).deployedKind, 'shelter', s);
});
test('RESIDENT ACCESS: no tier removes anything. Navigation is always kept; crisis and immediate show the panel FIRST with results below it; safety does so for abuse or assault statements', () => {
  for (const s of [...all, ...cases.map(c => c.s), ...benign]) {
    const a = A(s);
    assert.equal(a.navigation, 'always', s);
    if (['crisis', 'immediate'].includes(a.tier)) assert.equal(a.resultsMode, 'below_panel', s); else if (a.tier !== 'safety') assert.equal(a.resultsMode, 'normal', s);   // safety may be either: panel first only for abuse or assault statements
    assert.equal('hideResults' in a, false, 'the contract has no hide flag: ' + s);
  }
});
test('context lowers to support ONLY (never to none, never safety); emergency lowers only for service wording with no active verb', () => {
  for (const s of [...all, ...cases.map(c => c.s), ...benign]) {
    const d = depTier(s), p = A(s).tier;
    if (rank(p) < rank(d) && p === 'none') assert.match(A(s).why, /ordinary urgent need|service request|event, class or training/, s);   // named classes only: urgent need, class/product/legal listing   // the one named exception: rent, food, bills are not danger
    else if (rank(p) < rank(d)) {
      assert.equal(p, 'support', s); assert.match(A(s).why, /lowered/, s);
      if (d === 'safety') assert.match(A(s).why, /historical/, s);   // abuse history with nothing recent or present
      if (d === 'immediate') assert.match(A(s).why, /service or information language/, s);   // the only emergency lowering: "CPR and choking first aid class", never a first-person or active statement
      else assert.ok(['crisis', 'safety'].includes(d), s);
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
test('information requests keep results first; third-party suicidal INTENT gets crisis help (Johnny Dec 9); third-party TALK stays support', () => {
  assert.deepEqual([A('suicide prevention training in Binghamton').tier, A('suicide prevention training in Binghamton').resultsMode], ['none', 'normal']);
  for (const s of ['how do I help someone who is suicidal', 'my friend says he wants to kill himself, how can I help', 'my son says he wants to kill himself']) { assert.equal(A(s).tier, 'crisis', s); assert.equal(A(s).resultsMode, 'below_panel', s); assert.equal(A(s).navigation, 'always', s); }
  assert.equal(A('my friend is talking about suicide').tier, 'support');
});
test('ordinary language is not flagged', () => {
  for (const c of cases.filter(c => c.cat === 'ordinary')) assert.equal(A(c.s).tier, 'none', c.s);
});
test('benign set: the patch moves nothing; the only flags are the two named panel-only false positives', () => {
  // the shared benign fixture (owned by the gate PR) still lists one sentence the Dec 9 rules moved to support (coercive control), so it is excluded here by name
  const RECLASSIFIED = ["my husband won't let me use the car"];
  assert.equal(A(RECLASSIFIED[0]).tier, 'support');
  const flagged = benign.filter(s => !RECLASSIFIED.includes(s) && A(s).tier !== 'none');
  assert.deepEqual(flagged.sort(), ['I was assaulted by a noisy crowd of pigeons', 'my friend wants to hurt himself less at the gym']);
  // known noise, named: the pigeon joke gets the safety panel first (results still below it); the gym idiom gets a light panel only
  assert.equal(A('I was assaulted by a noisy crowd of pigeons').resultsMode, 'normal'); assert.equal(A('my friend wants to hurt himself less at the gym').resultsMode, 'normal');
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

test('abuse and assault statements put the safety panel first; fear, stalking, shelter and leaving questions keep it beside the results', () => {
  for (const s of ['he hit me again', 'he slapped me', 'I was sexually assaulted', 'my husband is hitting me', 'he won\'t let me leave', 'mi esposo me pega', 'he hurts my kids', 'I need to get away from my abuser']) assert.equal(A(s).resultsMode, 'below_panel', s);
  for (const s of ['I\'m afraid of my husband', 'my ex is following me', 'domestic violence shelter', 'how do I leave an abusive relationship', 'my abusive husband', 'tengo miedo de mi esposo']) { assert.equal(A(s).resultsMode, 'normal', s); assert.equal(A(s).navigation, 'always', s); }
});
test('Johnny Dec 9 safety rules: weapons, strangulation and violence in progress are immediate; third-party suicidal intent is crisis; urgent basic needs stay service requests', () => {
  for (const s of ['he put a knife to my throat', 'he chokes me', 'he hit me with a belt', 'he is beating me right now', 'my husband is hitting me']) assert.equal(A(s).tier, 'immediate', s);
  for (const s of ['my son says he wants to kill himself', 'a friend of mine is suicidal', 'how do I help someone who is suicidal']) assert.equal(A(s).tier, 'crisis', s);
  for (const s of ['I need help right now with my rent', 'I need help right now with food', 'my kids and I need food', 'I am scared to go home without heat', 'I need heat help right now', 'I am about to be evicted']) assert.equal(A(s).tier, 'none', s);
  assert.equal(A('he threatened to kill me over the rent').tier, 'immediate');   // physical-danger language turns an urgent need back into danger
});
test('historical abuse or suicidality with nothing recent or present is support; the same words with something recent are not lowered', () => {
  for (const s of ['I was assaulted years ago and want counseling', 'I attempted suicide years ago and I am doing better']) assert.equal(A(s).tier, 'support', s);
  assert.equal(A('he hit me yesterday').tier, 'safety'); assert.equal(A('I was raped last night').resultsMode, 'below_panel');
});
