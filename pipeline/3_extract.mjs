// Step 3: turn each org's page text into a prompt, and (optionally) call the API.
// v2.2: situation-aware. With --queue, each prompt also lists the OPEN situations this org might answer and asks,
// for each one, YES with an exact quote, or no_evidence. It also pulls the listing details the org publishes
// (hours, phone, address, email, who it serves, how to get it), each with its exact quote. Unpublished = left out, never "unknown".
//
// Usage: node 3_extract.mjs [--queue out/queue.json] [--topic "lgbtq"] [--mode prompts|api|batch] [--workers 4] [--taxonomy taxonomy.json]
//   prompts (default): writes data/prompts/<org_id>.txt to paste into ANY AI; save the reply as data/responses/<org_id>.json
//   api:   ANTHROPIC_API_KEY=... node 3_extract.mjs --mode api --workers 4      (several orgs at once; skips orgs already answered)
//   batch: writes out/batch_requests.jsonl, one request per org, for a bulk/batch submission instead of one call at a time
import fs from 'node:fs';
import { readJSON, arg, pool, usableReply } from './lib.mjs';
// F-04: an org counts as answered only if its saved reply parses to a usable object; an invalid or cut-off reply is queued again
const answered = o => { const f = `data/responses/${o.org_id}.json`; return fs.existsSync(f) && usableReply(fs.readFileSync(f, 'utf8')); };

const mode = arg('mode', 'prompts'), topic = arg('topic', null), queueFile = arg('queue', null), workers = +arg('workers', 4);
const tax = readJSON(arg('taxonomy', 'taxonomy.json')).tags;
const queue = queueFile ? readJSON(queueFile) : null;
const MAXCHARS = 40000;
const taxLines = Object.entries(tax).map(([k, v]) => `- ${k}: ${v}`).join('\n');

function buildPrompt(org, rec) {
  const q = queue?.[org.org_id];
  let budget = MAXCHARS;
  // pages that contain this org's situation words go first, so they survive the length budget
  const terms = q?.terms || [];
  const pagesSorted = [...rec.pages].sort((a, b) => terms.filter(t => b.text.toLowerCase().includes(t)).length - terms.filter(t => a.text.toLowerCase().includes(t)).length);
  const pages = pagesSorted.map(p => { const t = p.text.slice(0, Math.max(0, Math.min(7000, budget))); budget -= t.length; return t ? `=== PAGE: ${p.url} ===\n${t}` : ''; }).filter(Boolean).join('\n\n');
  const sitBlock = q?.situations?.length ? `
SITUATIONS TO CHECK (residents' own words). For EACH one, answer "yes" ONLY if the page text shows this organization helps with it,
with an exact quote; otherwise "no_evidence". "no_evidence" is a normal, honest answer and does NOT mean they don't offer it.
${q.situations.map(s => `- ${s.id}: ${s.title}`).join('\n')}
` : '';
  return `You are extracting what an organization CURRENTLY offers, using ONLY the page text below. These are the organization's own pages.

ORGANIZATION: ${org.name} (${org.county} County)
${topic ? `FOCUS: pay special attention to services related to "${topic}", but report any tag that applies.\n` : ''}
ALLOWED SERVICE TAGS (use only these exact tags):
${taxLines}
${sitBlock}
RULES:
1. Report something only if the page text clearly says the organization offers it. No guessing, no inference from the org's name or type.
2. Every item needs a "quote": an EXACT, word-for-word excerpt copied from the page text, 8 to 300 characters. Do not paraphrase or fix typos.
3. Every item needs the "url" of the page the quote came from (copy it from the === PAGE === line).
4. "Friendly" or "welcoming" is NOT a service. Mentioning a topic is not offering it. A list of OTHER agencies' services is not this org's service.
5. DETAILS: fill a detail only if the page publishes it. If it is not published, leave it out entirely — never write "unknown", "N/A", "call for hours".
   If two of the org's own pages give DIFFERENT values for the same detail, include both under "conflicts".
6. Output ONLY JSON, no commentary, in this shape:
{"org_id":"${org.org_id}",
 "services":[{"tag":"<allowed tag>","name":"<short service name>","quote":"<exact excerpt>","url":"<page url>"}],
 "situations":[{"id":"<situation id>","answer":"yes|no_evidence","quote":"<exact excerpt, only when yes>","url":"<page url, only when yes>"}],
 "details":{"hours":{"value":"...","quote":"...","url":"..."},"phone":{...},"address":{...},"email":{...},"who":{...},"how_to_get":{...}},
 "conflicts":[{"field":"hours","values":["...","..."],"urls":["...","..."]}]}

${pages}
`;
}

async function callAPI(prompt) {
  for (let a = 1; a <= 3; a++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.MODEL || 'claude-sonnet-5-5', max_tokens: 3000, messages: [{ role: 'user', content: prompt }] })
    });
    if (res.ok) return (await res.json()).content.filter(c => c.type === 'text').map(c => c.text).join('');
    if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 5000 * a)); continue; }
    throw new Error(res.status + ' ' + await res.text());
  }
  throw new Error('api retries exhausted');
}

let orgs = readJSON('data/orgs.json');
if (queue) orgs = orgs.filter(o => queue[o.org_id]);
const ready = orgs.filter(o => { const f = `data/pages/${o.org_id}.json`; return fs.existsSync(f) && readJSON(f).status === 'ok'; });
fs.mkdirSync('data/prompts', { recursive: true }); fs.mkdirSync('data/responses', { recursive: true }); fs.mkdirSync('out', { recursive: true });
let n = 0, failed = 0;
if (mode === 'api') {
  const todo = ready.filter(o => !answered(o));
  console.log(`${ready.length} orgs read OK, ${ready.length - todo.length} already answered, extracting ${todo.length} with ${workers} workers`);
  await pool(todo, workers, async o => {
    try { const out = await callAPI(buildPrompt(o, readJSON(`data/pages/${o.org_id}.json`))); fs.writeFileSync(`data/responses/${o.org_id}.json`, out); n++; console.log('extracted', o.name); }
    catch (e) { failed++; console.log('FAILED (will retry next run)', o.name, String(e.message).slice(0, 120)); }
  });
  console.log(`${n} orgs extracted via API${failed ? `, ${failed} failed and will be retried on the next run` : ''}.`);
} else if (mode === 'batch') {
  const todo = ready.filter(o => !answered(o));
  const index = {}; // short request id -> org_id (org ids can be long)
  const lines = todo.map((o, k) => { const id = 'req' + String(k).padStart(6, '0'); index[id] = o.org_id;
    return JSON.stringify({ custom_id: id, params: { model: process.env.MODEL || 'claude-sonnet-5-5', max_tokens: 3000, messages: [{ role: 'user', content: buildPrompt(o, readJSON(`data/pages/${o.org_id}.json`)) }] } }); });
  fs.writeFileSync('out/batch_requests.jsonl', lines.join('\n') + '\n'); fs.writeFileSync('out/batch_index.json', JSON.stringify(index, null, 1));
  console.log(`${lines.length} requests written to out/batch_requests.jsonl; out/batch_index.json maps each request id to its org_id. Save each result's text to data/responses/<org_id>.json.`);
} else {
  for (const o of ready) { fs.writeFileSync(`data/prompts/${o.org_id}.txt`, buildPrompt(o, readJSON(`data/pages/${o.org_id}.json`))); n++; }
  console.log(`${n} prompts written to data/prompts/. Paste each into an AI and save its reply to data/responses/<org_id>.json`);
}
