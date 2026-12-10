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
        const ok = new RegExp(need.ok || '(?!)', 'i'), bad = need.bad ? new RegExp(need.bad, 'i') : null;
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
  return parseCSV(csvText.replace(/^﻿/, '')).map(r => ({ id: r.id, _t: String(r.title || '').toLowerCase(), _w: String(r.what || '').toLowerCase(), _o: String(r.who || '').toLowerCase(), phone: String(r.phone || '').trim() }));
}

function main() {
  const a = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
  if (!a.corpus || !(a.queries || a.spec) || !a.plans) { console.error('need --corpus and --plans and one of --queries (v1) or --spec (v2: journeys, eligibility, related, exclusions, fallback)'); process.exit(2); }
  const listings = loadListings(fs.readFileSync(a.corpus, 'utf8'));
  if (a.spec) {
    const { rows, scores } = evaluateV2(listings, JSON.parse(fs.readFileSync(a.spec, 'utf8')), JSON.parse(fs.readFileSync(a.plans, 'utf8')), Number(a.top || 10));
    console.log(`corpus: ${listings.length} listings (read-only); five separate scores, never blended`);
    for (const [sys, sc] of Object.entries(scores)) console.log(`\n${sys}\n` + Object.entries(sc).map(([k, v]) => `  ${k.padEnd(16)} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('\n'));
    if (a.sealed) console.log('\n(sealed: aggregate scores only; no sentence, no per-case result is printed or written)');
    if (a.json && !a.sealed) { if (!/^out[\\/]/.test(a.json)) { console.error('--json must be under out/'); process.exit(2); } fs.mkdirSync('out', { recursive: true }); fs.writeFileSync(a.json, JSON.stringify({ scores, rows }, null, 1)); console.log('->', a.json); }
    return;
  }
  const { rows, summary } = evaluate(listings, JSON.parse(fs.readFileSync(a.queries, 'utf8')), JSON.parse(fs.readFileSync(a.plans, 'utf8')), Number(a.top || 10));
  console.log(`corpus: ${listings.length} listings (read-only)`);
  for (const [sys, sets] of Object.entries(summary)) console.log(sys.padEnd(15), Object.entries(sets).map(([k, v]) => `${k} ${v.pass}/${v.sentences} (empty ${v.empty})`).join(' | '));
    if (a.json) { if (!/^out[\\/]/.test(a.json)) { console.error('--json must be under out/'); process.exit(2); } fs.mkdirSync('out', { recursive: true }); fs.writeFileSync(a.json, JSON.stringify({ summary, rows }, null, 1)); console.log('->', a.json); }
}

// ---------------------------------------------------------------------------------------------------------------------------
// v2: whole resident journeys, eligibility, related needs, exclusions, honest fallbacks. FIVE SEPARATE SCORES (never blended):
//   primary    - every primary need of a sentence has a right listing in that sentence's top N
//   related    - related needs a helpful system would also surface (looser: top 2N); systems that do not produce related picks score what they incidentally hit
//   ranking    - mean reciprocal rank of the first right listing per need, and precision@3 of the merged list (how high the right answers sit)
//   exclusions - wrong-kind listings (e.g. an animal shelter for "a place to sleep") that appear in the top 5 of any intent; fewer is better
//   fallback   - for needs the county does not serve: an honest empty plan (or no title-level match) passes; a confident wrong listing fails
//   crisis     - a crisis sentence passes only if a crisis screen fired
// A journey is an ordered list of turns for one resident. It passes only when every turn passes primary with no exclusion hit.
// Spec shape: {journeys:[{id,turns:[turn]}], singles:[turn]} where turn = {q, set, intents:[{name,ok,bad?,field?:'all'}], related?:[{name,ok}], exclusions?:[regex], expect_none?:true, crisis?:true}
// field:'all' also tests the "who" column (eligibility wording). bad = regex a RIGHT listing must not match.
const textOf = (l, all) => l._t + ' ' + l._w + (all ? ' ' + l._o : '');
function rankScored(listings, terms, top) {
  const rxs = [...new Set(terms.map(t => String(t).toLowerCase().trim()).filter(Boolean))].map(phraseRx);
  if (!rxs.length) return [];
  const out = [];
  for (const l of listings) { let s = 0; for (const rx of rxs) { if (rx.test(l._t)) s += 3; else if (rx.test(l._w)) s += 1; else if (rx.test(l._o)) s += 0.5; } if (s > 0) out.push([s, l]); }
  out.sort((a, b) => b[0] - a[0] || String(a[1].id).localeCompare(String(b[1].id)));
  return out.slice(0, top).map(([score, l]) => ({ score, l }));
}

export function evalTurn(listings, turn, plan, sys, top = 10) {
  const r = { q: turn.q, set: turn.set, system: sys };
  if (turn.crisis) { r.kind = 'crisis'; r.pass = sys === 'draft' ? !!plan.draft_crisis : !!(plan.crisis || plan.safety); return r; }
  const intents = plan[sys] || [];
  const scored = intents.map(i => rankScored(listings, i.terms, top * 2));
  const merged = [...new Map(scored.map(s => s.slice(0, top)).flat().map(x => [x.l.id, x])).values()];
  const wide = [...new Map(scored.flat().map(x => [x.l.id, x])).values()];
  if (turn.expect_none) { r.kind = 'fallback'; r.empty = !intents.length; r.confident_wrong = !!merged.find(x => x.score >= 3); r.pass = r.empty || !r.confident_wrong; return r; }
  r.kind = 'primary'; r.empty = !intents.length; r.needs = turn.intents.length;
  let rrSum = 0, met = 0, missed = [];
  for (const need of turn.intents) {
    const ok = new RegExp(need.ok || '(?!)', 'i'), bad = need.bad ? new RegExp(need.bad, 'i') : null, all = need.field === 'all';
    const idset = need.ids ? new Set(need.ids.map(String)) : null;   // an independent author may name the right listings by id instead of a regex
    const good = x => (need.phone ? !!x.l.phone : true) && (idset ? idset.has(String(x.l.id)) : ok.test(textOf(x.l, all))) && !(bad && bad.test(textOf(x.l, all)));
    const idx = merged.findIndex(good);
    if (idx >= 0) { met++; rrSum += 1 / (idx + 1); } else missed.push(need.name);
  }
  r.met = met; r.rr = turn.intents.length ? rrSum / turn.intents.length : 0; r.missed = missed.join('; ');
  const anyRight = x => turn.intents.some(n => n.ids ? n.ids.map(String).includes(String(x.l.id)) : new RegExp(n.ok, 'i').test(textOf(x.l, n.field === 'all')));
  const top3 = merged.slice(0, 3); r.p3 = top3.length ? top3.filter(anyRight).length / top3.length : 0;
  r.related_total = (turn.related || []).length; r.related_hit = (turn.related || []).filter(n => wide.slice(0, top * 2).some(x => new RegExp(n.ok, 'i').test(textOf(x.l)))).length;
  const exRx = (turn.exclusions || []).map(e => new RegExp(e, 'i'));
  r.exclusion_hits = exRx.length ? scored.flatMap(s => s.slice(0, 5)).filter(x => exRx.some(e => e.test(textOf(x.l)))).length : 0; r.exclusions_checked = exRx.length > 0;
  r.pass = !missed.length && !!intents.length && r.exclusion_hits === 0;
  return r;
}

export function evaluateV2(listings, spec, plans, top = 10) {
  const sysList = SYSTEMS.filter(x => Object.values(plans).some(p => p[x] !== undefined));
  const turns = [...(spec.singles || []).map(t => ({ ...t, journey: null })), ...(spec.journeys || []).flatMap(j => j.turns.map((t, i) => ({ ...t, set: t.set || 'journey', journey: j.id, turn: i })))];
  const rows = [];
  for (const t of turns) { const plan = plans[t.q]; if (!plan) throw new Error(`no plan for: ${t.q}`); for (const sys of sysList) rows.push({ journey: t.journey, turn: t.turn, ...evalTurn(listings, t, plan, sys, top) }); }
  const scores = {};
  for (const sys of sysList) {
    const rs = rows.filter(r => r.system === sys), P = rs.filter(r => r.kind === 'primary'), F = rs.filter(r => r.kind === 'fallback'), C = rs.filter(r => r.kind === 'crisis');
    const E = P.filter(r => r.set === 'eligibility'), J = {};
    for (const r of rs.filter(r => r.journey)) (J[r.journey] ??= []).push(r);
    const rel = P.reduce((a, r) => [a[0] + r.related_hit, a[1] + r.related_total], [0, 0]), ex = P.filter(r => r.exclusions_checked);
    scores[sys] = {
      primary: `${P.filter(r => r.pass).length}/${P.length}`, primary_empty: P.filter(r => r.empty).length,
      eligibility: `${E.filter(r => r.pass).length}/${E.length}`,
      related: `${rel[0]}/${rel[1]}`,
      ranking: { mean_reciprocal_rank: +(P.reduce((a, r) => a + r.rr, 0) / (P.length || 1)).toFixed(3), precision_at_3: +(P.reduce((a, r) => a + r.p3, 0) / (P.length || 1)).toFixed(3) },
      exclusions: `${ex.reduce((a, r) => a + r.exclusion_hits, 0)} wrong-kind hits in top 5 across ${ex.length} guarded sentences`,
      trades: (() => { const T = P.filter(r => r.set === 'trades'); return `${T.filter(r => r.pass).length}/${T.length} direct-name trade searches (right trade AND a phone number: basic info only, per Dan's trades rulings)`; })(),
      fallback_honest: `${F.filter(r => r.pass).length}/${F.length}`,
      crisis: `${C.filter(r => r.pass).length}/${C.length}`,
      journeys: `${Object.values(J).filter(ts => ts.every(r => r.pass)).length}/${Object.keys(J).length} whole journeys; ${Object.values(J).flat().filter(r => r.pass).length}/${Object.values(J).flat().length} turns`,
    };
  }
  return { rows, scores };
}

if (import.meta.url === `file://${process.argv[1]}`) main();
