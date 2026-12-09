// Read-only: compare a category's listing ids in a bundle against the desk's shelving record. Writes a review file under out/ only.
// Usage: node tools/shelf_count_diff.mjs --site <bundle>/site --category food-assistance --record <record.csv> [--out out/shelf_diff_food.csv]
import fs from 'node:fs'; import path from 'node:path';

export const normId = s => String(s ?? '').trim().replace(/^r-/i, '').toUpperCase();

export function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f.length || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  const [head, ...rest] = rows; return rest.filter(r => r.some(x => x !== '')).map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
}

export function buildIds(siteDir, category) {
  const file = path.join(siteDir, 'data', 'categories', `${category}.json`);
  const j = JSON.parse(fs.readFileSync(file, 'utf8')); const out = new Map();
  for (const s of j.shelves || []) for (const it of s.items || []) out.set(normId(it.id), { shelf: s.slug, name: it.n || '' });
  return out;
}

export function diff(buildMap, recordRows, idCol = 'id') {
  const rec = new Map(); const dupes = [];
  for (const r of recordRows) { const id = normId(r[idCol]); if (!id) continue; if (rec.has(id)) dupes.push(id); rec.set(id, r); }
  const missingFromBuild = [...rec.keys()].filter(id => !buildMap.has(id));
  const notInRecord = [...buildMap.keys()].filter(id => !rec.has(id));
  return { recordCount: rec.size, buildCount: buildMap.size, missingFromBuild, notInRecord, dupes, rec };
}

function main() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, arr) => (x.startsWith('--') ? acc.concat([[x.slice(2), arr[i + 1]]]) : acc), []));
  if (!a.site || !a.category || !a.record) { console.error('need --site --category --record'); process.exit(2); }
  const outFile = a.out || `out/shelf_diff_${a.category}.csv`;
  if (!/^out[\\/]/.test(outFile)) { console.error('output must be under out/'); process.exit(2); }
  const b = buildIds(a.site, a.category); const r = diff(b, parseCsv(fs.readFileSync(a.record, 'utf8')), a.idcol || 'id');
  const lines = ['kind,id,name_or_note'];
  for (const id of r.missingFromBuild) lines.push(`in_record_not_in_build,${id},"${(r.rec.get(id).name || r.rec.get(id).title || '').replace(/"/g, '""')}"`);
  for (const id of r.notInRecord) lines.push(`in_build_not_in_record,${id},"${(b.get(id).name || '').replace(/"/g, '""')}"`);
  for (const id of r.dupes) lines.push(`duplicate_in_record,${id},`);
  fs.mkdirSync(path.dirname(outFile), { recursive: true }); fs.writeFileSync(outFile, lines.join('\n') + '\n');
  console.log(`record ${r.recordCount} | build ${r.buildCount} | in record not build ${r.missingFromBuild.length} | in build not record ${r.notInRecord.length} | dupes ${r.dupes.length} -> ${outFile}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
