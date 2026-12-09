// Tree integrity checks for a REAL site build. READ-ONLY. Built-ins only.
// These catch what string markers cannot: a page whose script 404s, JSON that does not parse, a service worker whose cache name
// was not bumped, a tree past the Cloudflare Pages file cap. Each check returns { id, label, status: PASS|FAIL|WARN, note, items }.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { walk } from './feature_check_lib.mjs';

export const PAGES_FILE_CAP = 20000;
export const PAGES_FILE_BYTES = 25 * 1024 * 1024;
const MAX_LISTED = 12;
const res = (id, label, status, note, items = []) => ({ id, label, status, note, items: items.slice(0, MAX_LISTED), itemCount: items.length });

const refs = (html) => {
  const out = [];
  const rx = /<(script|link|img|a|source|iframe)\b[^>]*?\b(src|href)\s*=\s*("([^"]*)"|'([^']*)')/gi;
  let m;
  while ((m = rx.exec(html))) {
    const tag = m[1].toLowerCase(), attr = m[2].toLowerCase(), val = (m[4] ?? m[5] ?? '').trim();
    const whole = m[0];
    out.push({ tag, attr, val, stylesheet: tag === 'link' && /rel\s*=\s*["']?stylesheet/i.test(whole) });
  }
  return out;
};

const resolveRef = (files, fromFile, val) => {
  if (!val || val.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(val) || val.startsWith('//')) return { skip: true };
  const clean = val.split('#')[0].split('?')[0];
  if (!clean) return { skip: true };
  if (clean.startsWith('/api/')) return { skip: true, api: true };
  let target = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), clean));
  const cands = [target];
  if (target === '' || target.endsWith('/')) cands.push(target + 'index.html');
  else cands.push(target + '/index.html', target + '.html');
  return { ok: cands.some((c) => files.has(c)), target };
};

export function checkTree(dir, { liveDir = null } = {}) {
  const list = [...walk(dir)];
  const files = new Set(list);
  // With --live the tree is judged as it will be served: build files overlaid on the live tree.
  const served = new Set(list);
  if (liveDir) for (const f of walk(liveDir)) served.add(f);
  const results = [];

  // 1. size caps
  const big = list.filter((f) => fs.statSync(path.join(dir, f)).size > PAGES_FILE_BYTES);
  results.push(res('file_caps', `Pages caps (<= ${PAGES_FILE_CAP} files, each <= 25 MiB)`, list.length > PAGES_FILE_CAP || big.length ? 'FAIL' : 'PASS',
    `${list.length} files${big.length ? `; ${big.length} over 25 MiB` : ''}`, big));

  // 2. JSON parses
  const badJson = [];
  for (const f of list.filter((x) => x.endsWith('.json'))) {
    try { JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { badJson.push(`${f}: ${e.message.slice(0, 60)}`); }
  }
  results.push(res('json_parse', 'Every .json file parses', badJson.length ? 'FAIL' : 'PASS', `${list.filter((x) => x.endsWith('.json')).length} json files`, badJson));

  // 3. JS syntax (compile only, never run)
  const badJs = [];
  for (const f of list.filter((x) => x.endsWith('.js'))) {
    try { new vm.Script(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }); } catch (e) { badJs.push(`${f}: ${String(e.message).slice(0, 60)}`); }
  }
  results.push(res('js_syntax', 'Every .js file compiles', badJs.length ? 'FAIL' : 'PASS', `${list.filter((x) => x.endsWith('.js')).length} js files`, badJs));

  // 4. references from HTML
  const brokenCritical = [], brokenOther = [];
  let checked = 0;
  for (const f of list.filter((x) => /\.html?$/.test(x))) {
    for (const r of refs(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      const v = resolveRef(served, f, r.val);
      if (v.skip) continue;
      checked++;
      if (v.ok) continue;
      const msg = `${f} -> ${r.val}`;
      if (r.tag === 'script' || r.stylesheet) brokenCritical.push(msg); else brokenOther.push(msg);
    }
  }
  // An overlay build ships no root scripts (mylist-store.js, urgent66.js ...): they come from the live tree. Without --live that cannot be judged.
  const critStatus = !brokenCritical.length ? 'PASS' : liveDir ? 'FAIL' : 'WARN';
  results.push(res('refs_critical', 'Every script and stylesheet a page loads exists', critStatus,
    `${checked} internal references checked${critStatus === 'WARN' ? '; unresolved ones may come from the live tree, judged only with --live' : ''}`, brokenCritical));
  results.push(res('refs_links', 'Links and images resolve inside the tree', brokenOther.length ? 'WARN' : 'PASS', brokenOther.length ? `${brokenOther.length} do not resolve (may be served by the live tree overlay)` : 'all resolve', brokenOther));

  // 5. routes file
  if (files.has('_routes.json')) {
    let ok = false;
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, '_routes.json'), 'utf8')); ok = Array.isArray(j.include) && Array.isArray(j.exclude ?? []); } catch { /* fails below */ }
    results.push(res('routes', '_routes.json has include/exclude arrays', ok ? 'PASS' : 'FAIL', ok ? '' : 'missing include array or does not parse'));
  }

  // 6. service worker cache name bumped when the tree differs from live
  if (files.has('sw.js')) {
    const cacheOf = (p) => { const m = fs.readFileSync(p, 'utf8').match(/(?:CACHE(?:_NAME)?|cacheName)\s*=\s*['"`]([^'"`]+)['"`]/); return m ? m[1] : null; };
    const mine = cacheOf(path.join(dir, 'sw.js'));
    if (!liveDir) results.push(res('sw_cache', 'Service worker cache name', mine ? 'WARN' : 'WARN', mine ? `cache "${mine}"; bump check NOT run (no --live)` : 'no cache name found; bump check NOT run'));
    else if (!fs.existsSync(path.join(liveDir, 'sw.js'))) results.push(res('sw_cache', 'Service worker cache name', 'WARN', 'live tree has no sw.js; nothing to compare'));
    else {
      const live = cacheOf(path.join(liveDir, 'sw.js'));
      const liveFiles = new Set([...walk(liveDir)]);
      const differs = list.some((f) => f !== 'sw.js' && (!liveFiles.has(f) || !fs.readFileSync(path.join(dir, f)).equals(fs.readFileSync(path.join(liveDir, f)))));
      const bumped = mine && live && mine !== live;
      results.push(res('sw_cache', 'Service worker cache name bumped when files changed', differs && !bumped ? 'FAIL' : 'PASS', `build "${mine}" vs live "${live}"; ${differs ? 'files differ' : 'no file differs'}`));
    }
  }
  return results;
}
