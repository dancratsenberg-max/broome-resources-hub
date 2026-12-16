#!/usr/bin/env node
// Edition check: the 6 / 12 / 5 audit as software instead of a person (Sally's check, Dan's "it has to actually happen").
// READ-ONLY. Fetches only the Pulse Worker's own public /api/pulse for each county. Prints one line per county; exit 1 if any edition is missing.
// Usage: node newsroom/edition_check.mjs --base https://<worker> [--now <ISO>] [--grace <minutes, default 45>]
import { latestDue } from '../specials/community-events/feed-worker/src/news.js';
import { nyParts } from '../specials/community-events/feed-worker/src/parse.js';
export const COUNTIES = ['broome', 'tioga', 'jefferson'];
// Returns { county, state: 'ok' | 'late' | 'missed' | 'no_edition' | 'unreachable', due, have, detail }
export async function checkCounty({ base, county, fetchFn, now, graceMin = 45 }) {
  const { edition, key } = latestDue(now);
  let ed;
  try { const r = await fetchFn(`${base.replace(/\/$/, '')}/api/pulse?county=${county}`); if (!r.ok) return { county, state: 'unreachable', due: key, have: null, detail: 'HTTP ' + r.status }; ed = await r.json(); }
  catch (e) { return { county, state: 'unreachable', due: key, have: null, detail: String(e && e.message || e) }; }
  if (!ed || !ed.edition) return { county, state: 'no_edition', due: key, have: null, detail: 'no edition has ever been made' };
  const have = ed.made_at_local || '';
  if (have >= key) return { county, state: 'ok', due: key, have, detail: edition.name + ' is up' };
  // Behind. "late" while inside the grace window after the due time, "missed" after it.
  const ny = nyParts(now); const nowKey = ny.date + ' ' + ny.time;
  const minutesPast = minutesBetween(key, nowKey);
  return { county, state: minutesPast <= graceMin ? 'late' : 'missed', due: key, have, detail: `${edition.name} was due ${key}; newest is ${have}` };
}
function minutesBetween(a, b) { const t = s => { const [d, hm] = s.split(' '); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return Date.UTC(y, m - 1, dd, h, mi) / 60000; }; return t(b) - t(a); }
export async function checkAll(opts) { const out = []; for (const county of COUNTIES) out.push(await checkCounty({ ...opts, county })); return out; }
if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), get = n => a.includes(n) ? a[a.indexOf(n) + 1] : null;
  const base = get('--base'); if (!base) { console.error('usage: node newsroom/edition_check.mjs --base https://<worker> [--now ISO] [--grace minutes]'); process.exit(2); }
  const now = get('--now') ? Date.parse(get('--now')) : Date.now();
  const rows = await checkAll({ base, fetchFn: fetch, now, graceMin: Number(get('--grace') || 45) });
  for (const r of rows) console.log(`${r.county}\t${r.state}\tdue ${r.due}\thave ${r.have || '-'}\t${r.detail}`);
  process.exit(rows.every(r => r.state === 'ok' || r.state === 'late') ? 0 : 1);
}
