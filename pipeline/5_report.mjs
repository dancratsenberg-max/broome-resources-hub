// Step 5: coverage report. The standing metric is "% of orgs read in the last N days", by county and tier.
// Usage: node 5_report.mjs [--days 90]
import fs from 'node:fs';
import { readJSON, toCSV, arg } from './lib.mjs';

const DAYS = +arg('days', 90);
const orgs = readJSON('data/orgs.json');
const verified = fs.existsSync('out/verified_services.json') ? readJSON('out/verified_services.json') : [];
const fresh = t => (Date.now() - Date.parse(t)) / 864e5 <= DAYS;
const rows = orgs.map(o => {
  const pf = `data/pages/${o.org_id}.json`, rf = `data/responses/${o.org_id}.json`;
  const rec = fs.existsSync(pf) ? readJSON(pf) : null;
  const svc = verified.filter(v => v.org_id === o.org_id);
  let state, read = false;
  if (!o.website) state = 'NO_SITE - verify by phone/211';
  else if (!rec) state = 'NOT_ATTEMPTED_YET';
  else if (rec.status.startsWith('unfinished')) state = 'UNFINISHED (retry) - ' + rec.status;
  else if (rec.status === 'dead_site') state = 'DEAD_SITE - domain does not resolve; find current web presence';
  else if (rec.status === 'needs_render') state = 'NEEDS_RENDER - JavaScript site; use --render or check by hand';
  else if (rec.status === 'blocked_by_robots') state = 'BLOCKED_BY_ROBOTS - check by hand';
  else if (!fs.existsSync(rf)) state = 'FETCHED_NOT_EXTRACTED';
  else { read = fresh(rec.fetched_at); state = !read ? 'STALE_READ (older than ' + DAYS + 'd)' : svc.length ? 'READ_SERVICES_CONFIRMED' : 'READ_NOTHING_CONFIRMED (not the same as "has none")'; }
  return { org_id: o.org_id, name: o.name, county: o.county, tier: o.tier || 3, website: o.website, pages_read: rec?.pages?.length || 0, unread_pdfs: rec?.unread_pdfs?.length || 0, confirmed_services: svc.length, tags: [...new Set(svc.map(s => s.tag))].join('; '), read_fresh: read ? 'yes' : 'no', state };
});
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/coverage.csv', toCSV(rows, Object.keys(rows[0] || { org_id: 1 })));
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
let md = `# Coverage report (read = fetched + extracted + verified within ${DAYS} days)\n\n| county | tier | orgs | read | % read | with confirmed services |\n|---|---|---|---|---|---|\n`;
for (const c of [...new Set(orgs.map(o => o.county))]) for (const t of [1, 2, 3]) {
  const r = rows.filter(x => x.county === c && x.tier === t); if (!r.length) continue;
  const rd = r.filter(x => x.read_fresh === 'yes').length;
  md += `| ${c} | ${t} | ${r.length} | ${rd} | ${pct(rd, r.length)} | ${r.filter(x => x.confirmed_services).length} |\n`;
}
const all = rows.filter(x => x.read_fresh === 'yes').length;
md += `\n**Overall: ${all} of ${rows.length} orgs read (${pct(all, rows.length)}).**\n\n## Needs a human or a retry\n`;
rows.filter(x => x.read_fresh !== 'yes' && !x.state.startsWith('FETCHED_NOT') && !x.state.startsWith('NOT_ATT')).forEach(x => md += `- [T${x.tier}] ${x.name} (${x.county}): ${x.state}\n`);
md += `\n_Not yet attempted: ${rows.filter(x => x.state.startsWith('NOT_ATT')).length}. Fetched but not yet extracted: ${rows.filter(x => x.state.startsWith('FETCHED_NOT')).length}._\n`;
fs.writeFileSync('out/coverage.md', md);
console.log(md);
