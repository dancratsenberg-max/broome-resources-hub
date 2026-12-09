#!/usr/bin/env node
// Otis's integration plan: for the PRs classed "Ready for integration", compute the ordered merge list INCLUDING the stacked bases they depend on,
// and name every prerequisite that is NOT ready (those must be merged or consciously deferred first; a stacked PR cannot skip its base).
// Read-only: prints a plan; merges nothing. Usage: node tools/integration_plan.mjs [--class "Ready for integration"] [--json]
import fs from 'node:fs';
export function plan(stack, classes, want = 'Ready for integration') {
  const byHead = new Map(stack.map(p => [p.head, p])); const byN = new Map(stack.map(p => [p.n, p]));
  const need = new Set();
  const add = p => { while (p && !need.has(p.n)) { need.add(p.n); p = byHead.get(p.base); } };
  for (const p of stack) if (classes[String(p.n)] === want) add(p);
  const order = stack.map(p => p.n).filter(n => need.has(n));
  const rows = order.map(n => ({ n, class: classes[String(n)] || 'unclassified', ready: classes[String(n)] === want, base: byN.get(n).base, title: byN.get(n).title }));
  return { order: rows, prerequisitesNotReady: rows.filter(r => !r.ready) };
}
function main() {
  const argv = process.argv.slice(2); const want = argv.includes('--class') ? argv[argv.indexOf('--class') + 1] : 'Ready for integration';
  const stack = JSON.parse(fs.readFileSync(new URL('../docs/pr_stack.json', import.meta.url))), classes = JSON.parse(fs.readFileSync(new URL('../docs/pr_classes.json', import.meta.url)));
  const r = plan(stack, classes, want);
  if (argv.includes('--json')) return console.log(JSON.stringify(r, null, 1));
  console.log(`Merge order (${r.order.length} PRs: ${r.order.filter(x => x.ready).length} "${want}" + ${r.prerequisitesNotReady.length} prerequisite(s) of another class):`);
  for (const x of r.order) console.log(`  #${x.n}\t${x.ready ? 'ready ' : 'PREREQ'}\t(base ${x.base.replace('claude/', '')})\t${x.title.slice(0, 70)}`);
  if (r.prerequisitesNotReady.length) console.log('\nPrerequisites that are not "ready": ' + r.prerequisitesNotReady.map(x => `#${x.n} (${x.class})`).join(', ') + '\nA stacked PR cannot skip its base: merge these in their turn or defer the PRs above them.');
}
if (import.meta.url === `file://${process.argv[1]}`) main();
