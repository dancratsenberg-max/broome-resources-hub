// Read-only: make mechanical misspelling variants of seed search phrases and test whether the LIVE matcher still recovers them.
// The matcher is lifted verbatim from the live phase20-search.js (norm / stop / aliases / tokens / distanceOne); nothing is rewritten.
// Usage: node tools/misspell_pass.mjs --search <phase20-search.js> --seeds <plain_probes.json> [--vocab-dir <site>/data/categories] [--slang slang.json] [--out out/misspell_review.csv]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';

export function loadLiveMatcher(src) {
  const a = src.indexOf('const norm='), b = src.indexOf('function searchDisplayTitle');
  if (a < 0 || b < 0 || b < a) throw new Error('could not find the live matcher block (norm ... distanceOne) in the search file');
  const code = src.slice(a, b) + ';({norm,stop,aliases,tokens,distanceOne})';
  return vm.runInNewContext(code, {});
}

// Keyboard neighbours (qwerty) for plausible slips.
const NEAR = { q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'ryg', y: 'tuh', u: 'yij', i: 'uok', o: 'ipl', p: 'ol', a: 'qsz', s: 'awdx', d: 'sefc', f: 'drgv', g: 'fthb', h: 'gyjn', j: 'hukm', k: 'jil', l: 'kop', z: 'asx', x: 'zsc', c: 'xdv', v: 'cfb', b: 'vgn', n: 'bhm', m: 'nj' };
export function variantsOfWord(w) {
  const out = new Set(); if (!/^[a-z]+$/.test(w) || w.length < 4) return [];
  for (let i = 0; i < w.length; i++) out.add(w.slice(0, i) + w.slice(i + 1));                         // dropped letter
  for (let i = 0; i < w.length - 1; i++) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));   // swapped neighbours
  for (let i = 0; i < w.length; i++) out.add(w.slice(0, i + 1) + w[i] + w.slice(i + 1));              // doubled letter
  for (let i = 0; i < w.length; i++) for (const c of (NEAR[w[i]] || '')) out.add(w.slice(0, i) + c + w.slice(i + 1)); // neighbour key
  out.delete(w); return [...out].filter(v => v.length >= 3);
}
// Deterministic pick so reruns give the same file.
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
export function phraseVariants(phrase, perWord = 3) {
  const words = phrase.toLowerCase().split(/\s+/).filter(Boolean), out = [];
  words.forEach((w, i) => {
    const vs = variantsOfWord(w.replace(/[^a-z]/g, '')).sort((x, y) => hash(w + x) - hash(w + y)).slice(0, perWord);
    for (const v of vs) out.push({ word: w, variant: v, text: words.map((x, j) => (j === i ? v : x)).join(' ') });
  });
  return out;
}

// Models the live rank(): a query word passes if it is an exact word of the listing, or (fuzzy pass) it is 5+ letters long and one edit from a listing word of 4+ letters.
// The "listing" here is the clean phrase's own content words plus their alias alternates, so the question is: would the typo'd search find what the clean search finds?
export function listingWords(m, original) {
  const set = new Set(m.tokens(original)); const phrase = ' ' + m.tokens(original).join(' ') + ' ';
  for (const g of m.aliases) for (const term of g) if (phrase.includes(' ' + term + ' ')) for (const alt of g) for (const w of m.norm(alt).split(' ')) set.add(w);
  return set;
}
const stopTypo = (m, t) => [...m.stop].some(sw => sw.length >= 3 && (t === sw || m.distanceOne(t, sw) || m.distanceOne(sw, t)));
export function recovered(m, original, variantText, mode = 'live', vocab = null) {
  const set = listingWords(m, original); let q = m.tokens(variantText);
  if (!q.length) return { ok: false, why: 'no usable tokens', cause: 'empty' };
  const bad = []; // tokens that fail
  for (const w of q) {
    if (set.has(w)) continue;
    let fuzzy = w.length >= 5 && [...set].some(x => x.length >= 4 && m.distanceOne(w, x));
    // proposed: a 4-letter word may fuzzy-match only when exactly ONE word in all the listings is one edit away (so food never drifts to good or wood)
    if (!fuzzy && mode === 'proposed' && w.length === 4 && vocab) { const near = [...vocab].filter(x => x !== w && m.distanceOne(w, x)); fuzzy = near.length === 1 && set.has(near[0]); }
    if (fuzzy) continue;
    if (mode === 'proposed' && stopTypo(m, w)) continue; // proposed: a slip on a filler word is dropped, not required
    bad.push(w);
  }
  if (!bad.length) return { ok: true, why: '', cause: '' };
  const cause = bad.some(w => stopTypo(m, w)) ? 'typo in a filler word (becomes a required word)' : bad.some(w => w.length < 5) ? 'typo in a word under 5 letters (no fuzzy match)' : 'other';
  return { ok: false, why: 'unmatched: ' + bad.join(' '), cause };
}

// Words that must never be "fixed" by guesswork here. Crisis routing belongs to urgent66.js; variants of these are listed separately for the desk to test.
export const CRISIS = /\b(suicid|kill myself|hurt(ing)? myself|hits me|abus|overdos|988|911|741741|rape|assault|danger)/i;

export function run({ searchSrc, seeds, slang = {}, vocab = null }) {
  const m = loadLiveMatcher(searchSrc); const rows = [], crisis = [];
  for (const q of seeds) {
    if (CRISIS.test(q)) { for (const v of phraseVariants(q, 2)) crisis.push({ phrase: q, variant: v.text }); continue; }
    for (const v of phraseVariants(q)) { const r = recovered(m, q, v.text); const p = recovered(m, q, v.text, 'proposed', vocab); rows.push({ phrase: q, kind: 'typo', variant: v.text, recovered: r.ok, cause: r.cause, would_recover_if_patched: p.ok, why: r.why }); }
    for (const [from, to] of Object.entries(slang)) if (q.toLowerCase().includes(to)) { const t = q.toLowerCase().replace(to, from); rows.push({ phrase: q, kind: 'slang', variant: t, recovered: m.aliases.some(g => g.includes(from) && g.includes(to)), cause: 'slang', would_recover_if_patched: false, why: 'needs an alias group' }); }
  }
  return { rows, crisis, matcher: m };
}

export function buildVocab(dir) {
  const vocab = new Set(); const nrm = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.json') || f.includes('config')) continue; const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const sh of j.shelves || []) for (const it of sh.items || []) for (const w of nrm((it.n || '') + ' ' + (it.d || '')).split(' ')) if (w.length >= 4) vocab.add(w); }
  return vocab;
}
const csv = a => a.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',');
function main() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, arr) => (x.startsWith('--') ? acc.concat([[x.slice(2), arr[i + 1]]]) : acc), []));
  if (!a.search || !a.seeds) { console.error('need --search and --seeds'); process.exit(2); }
  const out = a.out || 'out/misspell_review.csv'; if (!/^out[\\/]/.test(out)) { console.error('output must be under out/'); process.exit(2); }
  const j = JSON.parse(fs.readFileSync(a.seeds, 'utf8')); const seeds = (j.probes || j).map(p => (typeof p === 'string' ? p : p.q));
  const slang = a.slang ? JSON.parse(fs.readFileSync(a.slang, 'utf8')) : {};
  const vocab = a['vocab-dir'] ? buildVocab(a['vocab-dir']) : null;
  const { rows, crisis } = run({ searchSrc: fs.readFileSync(a.search, 'utf8'), seeds, slang, vocab });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, ['phrase,kind,variant,recovered,cause,would_recover_if_patched,why', ...rows.map(r => csv([r.phrase, r.kind, r.variant, r.recovered, r.cause, r.would_recover_if_patched, r.why]))].join('\n') + '\n');
  const cOut = out.replace(/\.csv$/, '_crisis_for_desk.csv');
  fs.writeFileSync(cOut, ['phrase,variant', ...crisis.map(r => csv([r.phrase, r.variant]))].join('\n') + '\n');
  const ok = rows.filter(r => r.recovered).length;
  const pr = rows.filter(r => r.recovered || r.would_recover_if_patched).length; const causes = {}; rows.filter(r => !r.recovered).forEach(r => { causes[r.cause] = (causes[r.cause] || 0) + 1; });
  console.log(`seeds ${seeds.length} | variants ${rows.length} | recovered by the live matcher ${ok} (${(100 * ok / rows.length).toFixed(1)}%) | not recovered ${rows.length - ok} | would recover with the proposed rule ${pr} (${(100 * pr / rows.length).toFixed(1)}%) | crisis-phrase variants held for the desk ${crisis.length}`);
  console.log('not recovered, by cause:', JSON.stringify(causes));
  console.log(`-> ${out} , ${cOut}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
