// Read-only check: is "Patch v1.1" (84-tag vocabulary, 19 shelves, 42 probes) really in the patched library files?
// Usage: node tools/patch_vocab_check.mjs --patch <patch.md> --dir <patched dir> --base <baseline dir> [--out out/patch_vocab_check.json]
// Patched dir holds taxonomy.json, category_terms.json, plain_probes.json; baseline dir holds taxonomy.bak.json etc (or same names).
import fs from 'node:fs'; import path from 'node:path';

export function patchBlocks(md) {
  const blocks = [...md.matchAll(/```json\s*([\s\S]*?)```/g)].map(m => JSON.parse(m[1]));
  if (blocks.length !== 4) throw new Error(`expected 4 json blocks in the patch, found ${blocks.length}`);
  return { newTags: blocks[0].tags, lengthened: blocks[1].tags, shelves: blocks[2], probes: blocks[3].probes };
}

export function check(patch, now, base) {
  const r = []; const ok = (name, pass, detail = '') => r.push({ name, pass: !!pass, detail });
  const T = now.taxonomy.tags, B = base.taxonomy.tags;
  ok('baseline taxonomy has 23 tags', Object.keys(B).length === 23, String(Object.keys(B).length));
  ok('patch adds 61 tags', Object.keys(patch.newTags).length === 61, String(Object.keys(patch.newTags).length));
  ok('patched taxonomy has 84 tags', Object.keys(T).length === 84, String(Object.keys(T).length));
  const missingNew = Object.keys(patch.newTags).filter(k => !(k in T));
  ok('all 61 new tags present', missingNew.length === 0, missingNew.join(','));
  const wrongNew = Object.keys(patch.newTags).filter(k => k in T && T[k] !== patch.newTags[k]);
  ok('all 61 new tag meanings word-for-word', wrongNew.length === 0, wrongNew.join(','));
  const lost = Object.keys(B).filter(k => !(k in T));
  ok('all 23 original names kept', lost.length === 0, lost.join(','));
  const changed = Object.keys(B).filter(k => k in T && T[k] !== B[k]);
  const allowed = new Set(Object.keys(patch.lengthened));
  ok('only the 3 optional meanings changed', changed.every(k => allowed.has(k)) && changed.length === 3, changed.join(','));
  ok('the 3 lengthened meanings match the patch', [...allowed].every(k => T[k] === patch.lengthened[k]));
  const CT = now.category_terms, CB = base.category_terms; const keys = o => Object.keys(o).filter(k => !k.startsWith('_'));
  ok('baseline has 30 shelf keys', keys(CB).length === 30, String(keys(CB).length));
  ok('patched has 49 shelf keys', keys(CT).length === 49, String(keys(CT).length));
  const badShelf = Object.keys(patch.shelves).filter(k => JSON.stringify(CT[k]) !== JSON.stringify(patch.shelves[k]));
  ok('19 new shelves equal the patch', Object.keys(patch.shelves).length === 19 && badShelf.length === 0, badShelf.join(','));
  const badOld = keys(CB).filter(k => JSON.stringify(CT[k]) !== JSON.stringify(CB[k]));
  ok('30 original shelves untouched', badOld.length === 0, badOld.join(','));
  const P = now.plain_probes.probes, PB = base.plain_probes.probes;
  ok('baseline has 24 probes', PB.length === 24, String(PB.length));
  ok('patched has 66 probes', P.length === 66, String(P.length));
  ok('first 24 probes untouched', JSON.stringify(P.slice(0, 24)) === JSON.stringify(PB));
  ok('last 42 probes equal the patch', patch.probes.length === 42 && JSON.stringify(P.slice(24)) === JSON.stringify(patch.probes));
  const qs = P.map(p => p.q); ok('no repeated probe questions', new Set(qs).size === qs.length);
  return r;
}

const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
function main() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, arr) => (x.startsWith('--') ? acc.concat([[x.slice(2), arr[i + 1]]]) : acc), []));
  if (!a.patch || !a.dir || !a.base) { console.error('need --patch --dir --base'); process.exit(2); }
  const pick = (d, n) => { const b = path.join(d, n.replace('.json', '.bak.json')); return fs.existsSync(path.join(d, n)) ? path.join(d, n) : b; };
  const load = (d) => ({ taxonomy: rd(pick(d, 'taxonomy.json')), category_terms: rd(pick(d, 'category_terms.json')), plain_probes: rd(pick(d, 'plain_probes.json')) });
  const base = { taxonomy: rd(path.join(a.base, 'taxonomy.bak.json')), category_terms: rd(path.join(a.base, 'category_terms.bak.json')), plain_probes: rd(path.join(a.base, 'plain_probes.bak.json')) };
  const res = check(patchBlocks(fs.readFileSync(a.patch, 'utf8')), load(a.dir), base);
  for (const x of res) console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${x.name}${x.detail && !x.pass ? '  [' + x.detail + ']' : ''}`);
  const out = a.out || 'out/patch_vocab_check.json'; if (!/^out[\\/]/.test(out)) { console.error('output must be under out/'); process.exit(2); }
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(`${res.filter(x => x.pass).length}/${res.length} pass`); if (res.some(x => !x.pass)) process.exitCode = 1;
}
if (import.meta.url === `file://${process.argv[1]}`) main();
