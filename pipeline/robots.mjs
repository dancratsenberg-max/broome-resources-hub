// robots.txt rules for 2_fetch (F-11). Pure functions, no network: parse, match, crawl-delay.
// Group choice: a group naming our product token wins; otherwise the "*" group. Within a group the LONGEST matching pattern wins, Allow wins a tie.
// Patterns support "*" and a trailing "$". An empty Disallow allows everything.
export const TOKEN = 'broomeresourceshub';
export function parseRobots(text, token = TOKEN) {
  const groups = []; let cur = null, lastWasUA = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
    if (key === 'user-agent') { if (!lastWasUA || !cur) { cur = { agents: [], rules: [], delay: null }; groups.push(cur); } cur.agents.push(val.toLowerCase()); lastWasUA = true; continue; }
    lastWasUA = false; if (!cur) continue;
    if (key === 'allow' || key === 'disallow') { if (val !== '') cur.rules.push({ allow: key === 'allow', pattern: val }); }
    else if (key === 'crawl-delay') { const n = Number(val); if (Number.isFinite(n) && n >= 0) cur.delay = n; }
  }
  const named = groups.filter(g => g.agents.some(a => a !== '*' && token.includes(a) || a !== '*' && a.includes(token)));
  const pick = named.length ? named : groups.filter(g => g.agents.includes('*'));
  return { rules: pick.flatMap(g => g.rules), delay: pick.map(g => g.delay).find(d => d !== null) ?? null };
}
const rx = p => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
export function robotsAllows(parsed, pathAndQuery) {
  let best = null;
  for (const r of parsed.rules) { if (!rx(r.pattern).test(pathAndQuery)) continue; const len = r.pattern.length; if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow }; }
  return best ? best.allow : true;
}
