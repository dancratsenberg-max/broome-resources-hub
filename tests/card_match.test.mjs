import test from 'node:test'; import assert from 'node:assert/strict';
import { jacc, doorMatch, toolMatch } from '../tools/card_match.mjs';
test('jaccard ignores filler words', () => { assert.equal(jacc('I want to start a group', 'I need to start a group'), 1); assert.ok(jacc('plumber', 'grief group') === 0); });
test('door matching: exact, partial, none', () => {
  const names = ['Food Assistance', 'Parks & Outdoor Places'];
  assert.equal(doorMatch('Food Assistance', names).how, 'exact');
  assert.equal(doorMatch('Parks', names).how, 'partial');
  assert.equal(doorMatch('Park', names).how, 'none');            // under 5 letters never counts as partial
  assert.equal(doorMatch('Charities', names).how, 'none');
});
test('tool matching', () => { assert.equal(toolMatch('Weather', ['Weather', 'Translator']).how, 'found'); assert.equal(toolMatch('Share to Group', ['Weather']).how, 'none'); });
