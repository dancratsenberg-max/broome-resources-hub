import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plan } from '../tools/integration_plan.mjs';
test('closure keeps stacked bases, in stack order, and names non-ready prerequisites', () => {
  const stack = [{ n: 1, head: 'a', base: 'main', title: '' }, { n: 2, head: 'b', base: 'a', title: '' }, { n: 3, head: 'c', base: 'b', title: '' }, { n: 4, head: 'd', base: 'main', title: '' }];
  const r = plan(stack, { 1: 'Ready for integration', 2: 'Requires independent testing', 3: 'Ready for integration', 4: 'Ready for integration' });
  assert.deepEqual(r.order.map(x => x.n), [1, 2, 3, 4]); assert.deepEqual(r.prerequisitesNotReady.map(x => x.n), [2]);
});
test('a ready PR on main needs no prerequisites', () => {
  const r = plan([{ n: 9, head: 'z', base: 'main', title: '' }], { 9: 'Ready for integration' }); assert.equal(r.prerequisitesNotReady.length, 0);
});
test('real stack: every PR is classified and every ready PR is in the plan', () => {
  const stack = JSON.parse(fs.readFileSync(new URL('../docs/pr_stack.json', import.meta.url))), cl = JSON.parse(fs.readFileSync(new URL('../docs/pr_classes.json', import.meta.url)));
  for (const p of stack) assert.ok(cl[String(p.n)], 'unclassified #' + p.n);
  const r = plan(stack, cl); const inPlan = new Set(r.order.map(x => x.n));
  for (const p of stack) if (cl[String(p.n)] === 'Ready for integration') assert.ok(inPlan.has(p.n));
});
