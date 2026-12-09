import test from 'node:test'; import assert from 'node:assert/strict';
import { REGISTRY, compare } from '../tools/tools_registry.mjs';
test('registry has 42 tools, numbered 1..42, 11 Broome-only', () => {
  assert.equal(REGISTRY.length, 42);
  assert.deepEqual(REGISTRY.map(r => r.no), Array.from({length: 42}, (_, i) => i + 1));
  assert.equal(REGISTRY.filter(r => r.counties === 'broome').length, 11);
});
test('compare matches by page path, then by name', () => {
  const tj = { groups: [{ name: 'g', tools: [{ n: 'Weather', u: '/local-weather.html' }, { n: 'Translator', u: 'x/other.html' }] }] };
  const rows = compare(REGISTRY, tj);
  assert.equal(rows.find(r => r.name === 'Weather').matched_by, 'page');
  assert.equal(rows.find(r => r.name === 'Translator').matched_by, 'name');
  assert.equal(rows.find(r => r.name === 'Bus Planner').in_drawer, false);
});
