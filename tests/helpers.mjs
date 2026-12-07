// Test helpers. node:test and built-ins only (Dan's fence: zero new dependencies).
// Every test runs a pipeline script as a child process inside its OWN temp directory,
// so the repo, the masters and the real data/ and out/ folders are never touched.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// BRH_PIPELINE_DIR lets a mutation check point the suite at a deliberately broken copy of the scripts (never the real ones).
export const PIPELINE = process.env.BRH_PIPELINE_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pipeline');
const BANNED_ARGS = new Set(['api', '--render']); // fences: no paid API, no browser rendering

export function mkWork(prefix = 'brh-test-') { return fs.mkdtempSync(path.join(os.tmpdir(), prefix)); }
export function put(dir, rel, content) {
  const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof content === 'string' ? content : JSON.stringify(content, null, 2)); return f;
}
export const get = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
export const getJSON = (dir, rel) => JSON.parse(get(dir, rel));
export const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));

export function run(script, args, cwd) {
  if (args.some(a => BANNED_ARGS.has(a))) throw new Error('fence: tests may never run --mode api or --render');
  const env = { ...process.env }; delete env.ANTHROPIC_API_KEY; // belt and braces: no key in any child
  const r = spawnSync(process.execPath, [path.join(PIPELINE, script), ...args], { cwd, env, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

// Minimal CSV reader for asserting on the scripts' CSV outputs.
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); cell = ''; rows.push(row); row = []; } else if (c !== '\r') cell += c; }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() || []; return rows.filter(r => r.length > 1 || r[0]).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

export const TAXONOMY = { tags: { food_pantry: 'Food pantry', legal_aid: 'Free legal help' } };
export const org = (id, over = {}) => ({ org_id: id, name: 'Org ' + id, county: 'Broome', listing_ids: ['P-' + id.replace(/\D/g, '').padStart(4, '0')], ...over });
export const okPage = (url, text) => ({ status: 'ok', pages: [{ url, text }] });

// Build a work dir for 4_verify and run it. `orgs` is [{org, page, reply, queue}] (reply may be an object or a raw string).
export function runVerify(cases, { queue } = {}) {
  const dir = mkWork('brh-verify-');
  put(dir, 'taxonomy.json', TAXONOMY);
  put(dir, 'data/orgs.json', cases.map(c => c.org));
  for (const c of cases) {
    if (c.page) put(dir, `data/pages/${c.org.org_id}.json`, c.page);
    if (c.reply !== undefined) put(dir, `data/responses/${c.org.org_id}.json`, typeof c.reply === 'string' ? c.reply : c.reply);
  }
  if (queue) put(dir, 'out/queue.json', queue);
  const res = run('4_verify.mjs', [], dir);
  const out = n => (exists(dir, n) ? get(dir, n) : null);
  return { dir, res,
    rejected: exists(dir, 'out/rejected.json') ? getJSON(dir, 'out/rejected.json') : null,
    services: exists(dir, 'out/verified_services.json') ? getJSON(dir, 'out/verified_services.json') : null,
    details: exists(dir, 'out/verified_details.json') ? getJSON(dir, 'out/verified_details.json') : null,
    holds: out('out/holds.csv') ? parseCsv(out('out/holds.csv')) : null,
    flags: out('out/flags.csv') ? parseCsv(out('out/flags.csv')) : null,
    sits: out('out/situation_matches.csv') ? parseCsv(out('out/situation_matches.csv')) : null };
}
