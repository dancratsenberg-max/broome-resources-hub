#!/usr/bin/env node
// The CI job, as a plain script so it runs the same on a laptop and in GitHub Actions. Node built-ins only.
// Fails (exit 1) when: any test fails; the security scanner finds anything; the test count is below the accepted floor in ci/min_tests.json.
// Reports pass, todo and skipped SEPARATELY (todo is never counted as a pass). Usage: node ci/run.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

export function parseSummary(tap) {
  const g = k => { const m = tap.match(new RegExp('^# ' + k + ' (\\d+)', 'm')); return m ? +m[1] : null; };
  return { tests: g('tests'), pass: g('pass'), fail: g('fail'), skipped: g('skipped'), todo: g('todo') };
}
export function judge(sum, scanCode, floor) {
  const problems = [];
  if (sum.tests === null || sum.fail === null) problems.push('could not read the test summary');
  if (sum.fail > 0) problems.push(`${sum.fail} test(s) failed`);
  if (scanCode !== 0) problems.push('security scanner reported findings (or could not run)');
  if (sum.tests !== null && sum.tests < floor) problems.push(`test count ${sum.tests} is below the accepted floor ${floor}`);
  return problems;
}
function main() {
  const floor = JSON.parse(fs.readFileSync(new URL('./min_tests.json', import.meta.url))).min_tests;
  const t = spawnSync('node', ['--test'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/ci_tap.txt', t.stdout || '');
  const sum = parseSummary(t.stdout || '');
  const s = spawnSync('node', ['security/scan.mjs'], { encoding: 'utf8' });
  console.log(s.stdout.trim().split('\n').slice(-6).join('\n'));
  console.log(`tests ${sum.tests}: pass ${sum.pass}, fail ${sum.fail}, skipped ${sum.skipped}, todo ${sum.todo} (todo and skipped are NOT passes); floor ${floor}`);
  const problems = judge(sum, s.status, floor);
  if (problems.length) { console.log('CI FAILED:\n - ' + problems.join('\n - ')); process.exit(1); }
  console.log('CI passed');
}
if (import.meta.url === `file://${process.argv[1]}`) main();
