#!/usr/bin/env node
// LISTING-LEVEL search evaluation. READ-ONLY. Category routing is not proof of search: this checks that a resident sentence
// ends with a real listing from the masters in the first N results, for every need in the sentence.
// Usage: node tools/search_eval.mjs --corpus <master.csv> --queries <queries.json> --plans <plans.json> [--top 10] [--json out/search_eval.json]
//  corpus : a master CSV (id,title,what,who,...) — read only; never copied or written
//  queries: [{q, set, intents:[{name, ok:"regex over title+what that a RIGHT listing must match", bad?:"regex that a right listing must NOT match"}], crisis?:true}]
//  plans  : {sentence:{crisis, safety, <system>:[{label, terms:[..]}]}}  (built by the router adapters; one entry per system)
// A system "passes" a sentence when EVERY intent is satisfied by a listing in the top N for that intent's terms, and for crisis sentences
// when the crisis screen fired. Systems are compared on the same sentences; nothing is tuned here.
import fs from 'node:fs';
import { parseCSV } from '../pipeline/lib.mjs';
const SYSTEMS = ['library', 'searchplus', 'combined', 'combined_union', 'draft'];

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const phraseRx = t => new RegExp('(^|[^a-z0-9])' + esc(String(t).toLowerCase()).replace(/\s+/g, '\\s+') + '([^a-z0-9]|$)');

export function rank(listings, terms, top = 10) {
  const rxs = [...new Set(terms.map(t => String(t).toLowerCase().trim()).filter(Boolean))].map(phraseRx);
  if (!rxs.length) return [];
  const scored = [];
  for (const l of listings) {
    let s = 0;
    for (const rx of rxs) { if (rx.test(l._t)) s += 3; else if (rx.test(l._w)) s += 1; else if (rx.test(l._o)) s += 0.5; }
    if (s > 0) scored.push([s, l]);
  }
  scored.sort((a, b) => b[0] - a[0] || String(a[1].id).localeCompare(String(b[1].id)));
  return scored.slice(0, top).map(x => x[1]);
}

export function evaluate(listings, queries, plans, top = 10) {
  const rows = [], systems = SYSTEMS.filter(x => Object.values(plans).some(p => p[x] !== undefined));
  for (const q of queries) {
    const plan = plans[q.q]; if (!plan) throw new Error(`no plan for: ${q.q}`);
    for (const sys of systems) {
      const intents = plan[sys] || [];
      if (q.crisis) { rows.push({ set: q.set, q: q.q, system: sys, pass: sys === "draft" ? !!plan.draft_crisis : !!(plan.crisis || plan.safety), why: plan.crisis || plan.safety ? 'crisis screen fired' : 'crisis screen DID NOT fire', n_intents: 0, met: 0 }); continue; }
      const lists = intents.map(i => rank(listings, i.terms, top)), got = [...new Map(lists.flat().map(l => [l.id, l])).values()], met = [], miss = [];
      for (const need of q.intents) {
        const ok = new RegExp(need.ok, 'i'), bad = need.bad ? new RegExp(need.bad, 'i') : null;
        // each plan intent gets its own top-N list; a need is met if a right listing is in any of them
        const hit = got.find(l => ok.test(l._t + ' ' + l._w) && !(bad && bad.test(l._t + ' ' + l._w)));
        (hit ? met : miss).push(need.name + (hit ? ` (${hit.id})` : ''));
      }
      const wrongTop = lists.flatMap(l => l.slice(0, 3)).filter(l => !q.intents.some(n => new RegExp(n.ok, 'i').test(l._t + ' ' + l._w)));
      rows.push({ set: q.set, q: q.q, system: sys, pass: !miss.length && !!intents.length, n_intents: q.intents.length, met: met.length, missed: miss.join('; '), empty: !intents.length, wrong_in_top3: wrongTop.length });
    }
  }
  const summary = {};
  for (const sys of systems) for (const r of rows.filter(r => r.system === sys)) {
    const s = (summary[sys] ??= {}); const g = (s[r.set] ??= { sentences: 0, pass: 0, empty: 0 }); g.sentences++; if (r.pass) g.pass++; if (r.empty) g.empty++;
  }
  return { rows, summary };
}

export function loadListings(csvText) {
  return parseCSV(csvText.replace(/^﻿/, '')).map(r => ({ id: r.id, _t: String(r.title || '').toLowerCase(), _w: String(r.what || '').toLowerCase(), _o: String(r.who || '').toLowerCase() }));
}

function main() {
  const a = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
  if (!a.corpus || !a.queries || !a.plans) { console.error('need --corpus --queries --plans'); process.exit(2); }
  const listings = loadListings(fs.readFileSync(a.corpus, 'utf8'));
  const { rows, summary } = evaluate(listings, JSON.parse(fs.readFileSync(a.queries, 'utf8')), JSON.parse(fs.readFileSync(a.plans, 'utf8')), Number(a.top || 10));
  console.log(`corpus: ${listings.length} listings (read-only)`);
  for (const [sys, sets] of Object.entries(summary)) console.log(sys.padEnd(15), Object.entries(sets).map(([k, v]) => `${k} ${v.pass}/${v.sentences} (empty ${v.empty})`).join(' | '));
  if (a.json) { if (!/^out[\\/]/.test(a.json)) { console.error('--json must be under out/'); process.exit(2); } fs.mkdirSync('out', { recursive: true }); fs.writeFileSync(a.json, JSON.stringify({ summary, rows }, null, 1)); console.log('->', a.json); }
}
if (import.meta.url === `file://${process.argv[1]}`) main();
