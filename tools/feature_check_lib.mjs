// Feature check for a site build tree (desk job, Dec 7). READ-ONLY: nothing here writes to the tree it inspects.
// A tree missing a live-expected feature fails BY NAME. The PASS/FAIL gate is the desk's own regression-manifest signatures
// (Q-21 answered Dec 7): string and file markers, not browser behavior. Stricter structural checks of mine (one-spot crisis strip,
// tool links resolving, load wiring) are WARNINGS only: they never fail a tree. Open assumptions: docs/QUESTIONS.md Q-22.
// Every detector is a plain entry in FEATURES below. Node built-ins only.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const SKIP = new Set(['node_modules', '.git', '.wrangler']);
const TEXT = /\.(html?|js|mjs|css|json|md|txt|webmanifest|svg|xml|ics)$/i;

export function* walk(dir, base = dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p, base); else yield path.relative(base, p).split(path.sep).join('/');
  }
}

export const COUNTIES = ['broome', 'tioga', 'jefferson'];
// Scope. 'all' = every county tree. 'broome' = Broome-build features (reported NOT_APPLICABLE for other counties).
// 'new-build' = required on Broome and on any tree checked with --new-build (alerts sign-up).
export const SCOPE = { county_today: 'broome', my_town: 'broome', spanish_page: 'broome', ev_charging: 'broome', anxiety_comfort_tags: 'broome', suggested_sites: 'broome', invite_only_alerts: 'new-build' };
export const BROOME_SCOPE = new Set(Object.keys(SCOPE));
export const DEFAULT_MIN_MY_TOWN = 18; // the desk's count for a complete Broome tree

export function loadTree(dir) {
  const files = [...walk(dir)];
  const text = new Map();
  for (const rel of files) if (TEXT.test(rel)) text.set(rel, fs.readFileSync(path.join(dir, rel), 'utf8'));
  return { dir, files, fileSet: new Set(files), text, read: rel => text.get(rel) ?? '' };
}

// Smallest HTML helper: the element (outer HTML) opening at index i, by same-tag depth counting. No dependencies.
function elementAt(html, i) {
  const m = /^<([a-z][a-z0-9-]*)\b/i.exec(html.slice(i, i + 40));
  if (!m) return '';
  const tag = m[1].toLowerCase(), re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = i; let depth = 0, x;
  while ((x = re.exec(html))) {
    if (!x[1]) depth++; else if (--depth === 0) return html.slice(i, x.index + x[0].length);
  }
  return html.slice(i);
}
// Every element whose opening tag matches `attrRx` (tested against the tag text).
export function elementsWhere(html, attrRx) {
  const out = []; const re = /<[a-z][a-z0-9-]*\b[^>]*>/gi; let m;
  while ((m = re.exec(html))) if (attrRx.test(m[0])) out.push(elementAt(html, m.index));
  return out;
}
const stripTags = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const NUM = { n988: /(?<![\d.])988(?!\d)/, n911: /(?<![\d.])911(?!\d)/, n741741: /741741/ };
const hasAllCrisis = s => NUM.n988.test(s) && NUM.n911.test(s) && NUM.n741741.test(s);
const INDEX = 'index.html';
const refsScript = (t, name) => new RegExp(`<script\\b[^>]*src=["'][^"']*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\?[^"']*)?["']`, 'i').test(t.read(INDEX));
const ok = (evidence, warn = []) => ({ ok: true, evidence, warn });
const bad = reason => ({ ok: false, reason });
// First text file (optionally limited by `only`) that contains any of the exact strings. Strings are case-sensitive, as in the desk's signatures.
const findText = (t, strs, only = () => true) => { for (const [r, s] of t.text) if (only(r) && strs.some(x => s.includes(x))) return { file: r, str: strs.find(x => s.includes(x)) }; return null; };
const hasFile = (t, ...names) => t.files.find(r => names.some(n => r === n || r.endsWith('/' + n)));
const inIndex = (t, strs) => strs.find(x => t.read(INDEX).includes(x));
const dataLayer = r => /\.(json|js)$/i.test(r);

// ---- Detectors: the PASS/FAIL gate is the desk's marker; `warn` carries my stricter structural observations. ---------------------
export const FEATURES = {
  crisis_strip: { label: 'Crisis strip (741741 on the homepage)', check(t) {
    if (!t.read(INDEX)) return bad('index.html missing');
    if (!t.read(INDEX).includes('741741')) return bad('"741741" not found on index.html');
    const warn = [], h = t.read(INDEX);
    const strips = elementsWhere(h, /\b(id|class)=["'][^"']*crisis[^"']*["']/i).filter(e => hasAllCrisis(stripTags(e)));
    const outer = strips.filter(a => !strips.some(b => b !== a && b.includes(a)));
    if (outer.length !== 1) warn.push(`one-spot check: ${outer.length} crisis-strip element(s) holding 988+911+741741 on index.html (expected exactly 1)`);
    else if (['n988', 'n911', 'n741741'].some(k => (stripTags(h).match(new RegExp(NUM[k].source, 'g')) || []).length > (stripTags(outer[0]).match(new RegExp(NUM[k].source, 'g')) || []).length)) warn.push('one-spot check: a crisis number also appears on index.html outside the strip');
    return ok('"741741" on index.html', warn);
  } },
  quick_exit: { label: 'Quick Exit', check(t) {
    const m = inIndex(t, ['quick-exit', 'Quick Exit']); return m ? ok(`"${m}" on index.html`) : bad('neither "quick-exit" nor "Quick Exit" on index.html');
  } },
  help_right_now: { label: 'Help Right Now tile', check(t) {
    const m = inIndex(t, ['help-right-now', 'Help Right Now']); return m ? ok(`"${m}" on index.html`) : bad('neither "help-right-now" nor "Help Right Now" on index.html');
  } },
  crisis_interception: { label: 'Crisis interception on search (urgent66.js)', check(t) {
    if (!hasFile(t, 'urgent66.js')) return bad('urgent66.js missing');
    const m = findText(t, ['crisis-help', 'want to die', "don't want to be alive"]);
    if (!m) return bad('urgent66.js present, but none of "crisis-help" / "want to die" / "don\'t want to be alive" found in the tree');
    return ok(`urgent66.js present; "${m.str}" in ${m.file}`, refsScript(t, 'urgent66.js') ? [] : ['index.html has no <script src> for urgent66.js']);
  } },
  translate_hook: { label: 'Translate hook (page-translate)', check(t) {
    const m = findText(t, ['page-translate']); return m ? ok(`"page-translate" in ${m.file}`) : bad('"page-translate" not found anywhere in the tree');
  } },
  footer_contact: { label: 'Footer contact route (mailto:)', check(t) {
    return t.read(INDEX).includes('mailto:') ? ok('"mailto:" on index.html') : bad('"mailto:" not found on index.html');
  } },
  events_feed: { label: 'Events feed', check(t) {
    const f = hasFile(t, 'events-calendar.html'); if (f) return ok(f);
    const m = findText(t, ['events.json', 'Live Events']); return m ? ok(`"${m.str}" in ${m.file}`) : bad('no events-calendar.html, and no "events.json" or "Live Events" anywhere in the tree');
  } },
  tools_section: { label: 'Working tools section', check(t) {
    const f = hasFile(t, 'community-tools.html', 'group-tools.html', 'tools/index.html'), m = f ? null : findText(t, ['mini-apps-index', 'All tools']);
    if (!f && !m) return bad('none of community-tools.html / group-tools.html / tools/index.html, and no "mini-apps-index" or "All tools" in the tree');
    const warn = [], sec = elementsWhere(t.read(INDEX), /\b(id|class)=["'][^"']*\btools?\b[^"']*["']/i)[0];
    if (sec) {
      const hrefs = [...sec.matchAll(/href=["']([^"'#?]+)/gi)].map(x => x[1]).filter(h => !/^([a-z]+:|\/\/)/i.test(h));
      const missing = hrefs.filter(h => { const r = h.replace(/^\//, ''); return !(t.fileSet.has(r) || t.fileSet.has(r.replace(/\/?$/, '/index.html')) || t.fileSet.has(r + '.html')); });
      if (missing.length) warn.push(`tools section on index.html links to missing local target(s): ${[...new Set(missing)].join(', ')}`);
    }
    return ok(f || `"${m.str}" in ${m.file}`, warn);
  } },
  voice_search: { label: 'Voice search', check(t) {
    const m = findText(t, ['SpeechRecognition']); return m ? ok(`"SpeechRecognition" in ${m.file}`) : bad('"SpeechRecognition" not found anywhere in the tree');
  } },
  mylist_store: { label: 'My List store interface (BRHMyList; store law)', check(t, ctx) {
    const m = findText(t, ['BRHMyList']); if (!m) return bad('"BRHMyList" not found anywhere in the tree');
    // Store law is not a desk string marker; it is the protected set (R-5 / Q-2): the brh_mylist writer set must not grow past the baseline.
    const WRITE = /(setItem|removeItem)\(\s*['"]brh_mylist['"]|localStorage\s*\[\s*['"]brh_mylist['"]\s*\]\s*=/;
    const writers = [...t.text].filter(([r, s]) => /\.(js|html?)$/.test(r) && WRITE.test(s)).map(([r]) => r).sort();
    const rogue = writers.filter(w => !ctx.mylistWriters.includes(w));
    return rogue.length ? bad(`store law: direct brh_mylist writer(s) outside the known set: ${rogue.join(', ')}`) : ok(`"BRHMyList" in ${m.file}; ${writers.length} direct writer(s), all in the known set`);
  } },
  // ---- Broome scope ----
  county_today: { label: 'County Today', check(t) {
    const f = hasFile(t, 'today.html'); if (f) return ok(f);
    const m = findText(t, ['county-today', 'County Today', 'Community & Live Events', 'Community &amp; Live Events']);
    return m ? ok(`"${m.str}" in ${m.file}`) : bad('no today.html, and no "county-today" / "County Today" / "Community & Live Events" in the tree');
  } },
  my_town: { label: 'My Town one-pagers', check(t, ctx) {
    const hub = hasFile(t, 'my-town.html'); if (!hub) return bad('my-town.html missing');
    if (!t.read(hub).includes('My Town')) return bad(`${hub} present but "My Town" not found in it`);
    const pages = t.files.filter(r => r !== hub && !/(^|\/)index\.html?$/i.test(r) && /(^|\/)my[-_]?town([-_][^/]+\.html?|\/[^/]+\.html?)$/i.test(r));
    return pages.length >= ctx.minMyTown ? ok(`${hub} + ${pages.length} one-pager(s) (minimum ${ctx.minMyTown})`) : bad(`${pages.length} My Town one-pager(s) found, a complete Broome tree carries ${ctx.minMyTown}`);
  } },
  spanish_page: { label: 'Dedicated Spanish page (Ayuda)', check(t) {
    if (!t.fileSet.has('ayuda.html')) return bad('ayuda.html missing');
    return t.read('ayuda.html').includes('Llame al 211') ? ok('ayuda.html carries "Llame al 211"') : bad('ayuda.html present but "Llame al 211" not found in it');
  } },
  ev_charging: { label: 'EV charging page', check(t) {
    const f = hasFile(t, 'ev-charging.html', 'ev-map.html'); if (!f) return bad('neither ev-charging.html nor ev-map.html present');
    return /EV charging|Electric Vehicle/i.test(t.read(f)) ? ok(f) : bad(`${f} present but neither "EV charging" nor "Electric Vehicle" found in it`);
  } },
  anxiety_comfort_tags: { label: 'Anxiety tag in the data layer', check(t, ctx) {
    const m = findText(t, ['anxiety'], r => dataLayer(r) && (!ctx.tagsFile || r === ctx.tagsFile));
    if (!m) return bad('"anxiety" not found in any .json/.js data-layer file (html pages do not count)');
    return ok(`"anxiety" in ${m.file}`, findText(t, ['comfort'], dataLayer) ? [] : ['no "comfort" tag in the data layer (the desk marker asks for "anxiety" only)']);
  } },
  suggested_sites: { label: 'Suggested-sites sections', check(t) {
    const m = findText(t, ['Suggested']); return m ? ok(`"Suggested" in ${m.file}`) : bad('"Suggested" not found anywhere in the tree');
  } },
  invite_only_alerts: { label: 'Alerts sign-up (Hub Alerts)', check(t) {
    if (!t.fileSet.has('alerts/index.html')) return bad('alerts/index.html missing');
    return t.read('alerts/index.html').includes('Hub Alerts') ? ok('alerts/index.html carries "Hub Alerts"') : bad('alerts/index.html present but "Hub Alerts" not found in it');
  } },
};

// ---- Overlay rules (docs/MERGE_RUNBOOK.md): checked only when a LIVE tree is given. ------------------------------------------
export const BYTE_IDENTICAL = ['mylist-store.js', 'urgent66.js', 'page-translate.js']; // plus everything under vendor/tesseract/
const sha = b => createHash('sha256').update(b).digest('hex');

// Approved homepage redesign (Dan, Dec 9): the page may be replaced, but the protected block must survive intact.
const exitHref = h => { const m = /<a\b[^>]*quick-exit[^>]*>/i.exec(h); const a = m && /href="([^"]*)"/i.exec(m[0]); return a ? a[1] : null; };
const telSet = h => ['911', '988'].filter(n => h.includes(`tel:${n}`));
export function redesignCheck(liveHtml, buildHtml) {
  const name = 'index.html: approved redesign keeps the protected homepage block'; const miss = [];
  if (!hasAllCrisis(stripTags(buildHtml))) miss.push('988 / 911 / 741741 not all on the page');
  for (const n of telSet(liveHtml)) if (!buildHtml.includes(`tel:${n}`)) miss.push(`tel:${n} link dropped`);
  if (liveHtml.includes('741741') && !buildHtml.includes('741741')) miss.push('741741 dropped');
  // Quick Exit may be a button (id="brh-quick-exit", data-quick-exit) or a link; every hook the live page has must survive.
  for (const hook of ['id="brh-quick-exit"', 'data-quick-exit']) if (liveHtml.includes(hook) && !buildHtml.includes(hook)) miss.push(`Quick Exit hook ${hook} dropped`);
  const le = exitHref(liveHtml), be = exitHref(buildHtml);
  if (!/quick[ -]exit/i.test(stripTags(buildHtml)) && !/quick-exit/i.test(buildHtml)) miss.push('Quick Exit missing');
  if (le && le !== be) miss.push(`Quick Exit link destination changed (${le} -> ${be})`);
  return miss.length ? { name, ok: false, reason: miss.join('; ') } : { name, ok: true, evidence: 'crisis numbers, tel links and Quick Exit destination all kept (redesign accepted; the root-script byte-identity rules still apply)' };
}
export function overlayChecks(buildDir, liveDir, { approvedRedesign = false } = {}) {
  const out = []; const live = loadTree(liveDir), build = loadTree(buildDir);
  const must = [...BYTE_IDENTICAL, ...live.files.filter(r => r.startsWith('vendor/tesseract/'))];
  for (const rel of must) {
    if (!live.fileSet.has(rel)) continue; // the live tree does not have it, nothing to hold identical
    const name = `byte-identical: /${rel}`;
    if (!build.fileSet.has(rel)) { out.push({ name, ok: false, reason: 'missing from the build tree' }); continue; }
    out.push(sha(fs.readFileSync(path.join(buildDir, rel))) === sha(fs.readFileSync(path.join(liveDir, rel))) ? { name, ok: true, evidence: 'same sha256 as live' } : { name, ok: false, reason: 'bytes differ from the live tree' });
  }
  const lh = live.read(INDEX), bh = build.read(INDEX), k = lh.toLowerCase().lastIndexOf('</body>');
  const name = 'index.html: insertions only before the LAST </body>';
  if (k < 0) out.push({ name, ok: false, reason: 'live index.html has no </body> to anchor on' });
  else {
    const head = lh.slice(0, k), tail = lh.slice(k);
    const strict = bh.startsWith(head) && bh.endsWith(tail) && bh.length >= lh.length;
    if (strict) out.push({ name, ok: true, evidence: `${bh.length - lh.length} byte(s) inserted, everything before them and after them identical to live` });
    else if (approvedRedesign) out.push(redesignCheck(lh, bh));
    else out.push({ name, ok: false, reason: 'the build index.html is not "live head + insertion + live tail from the last </body>"; something else changed (if the homepage redesign is desk-approved, pass --approved-redesign)' });
  }
  return out;
}

export function loadMylistWriters(baselineFile) {
  if (!baselineFile) return [];
  const b = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  return Object.keys(b.files).filter(f => b.files[f].counts.brh_mylist);
}

export function runFeatureCheck(dir, { county = 'broome', mylistWriters = [], minMyTown = DEFAULT_MIN_MY_TOWN, tagsFile = null, liveDir = null, newBuild = false, approvedRedesign = false } = {}) {
  if (!COUNTIES.includes(county)) throw new Error(`unknown county "${county}" (expected ${COUNTIES.join(', ')})`);
  const tree = loadTree(dir), ctx = { mylistWriters, minMyTown, tagsFile }, results = [];
  for (const [key, f] of Object.entries(FEATURES)) {
    const scope = SCOPE[key] || 'all';
    const applies = scope === 'all' || (scope === 'broome' && county === 'broome') || (scope === 'new-build' && (county === 'broome' || newBuild));
    if (!applies) { results.push({ key, label: f.label, status: 'NOT_APPLICABLE', note: scope === 'new-build' ? 'new-build trees only (pass --new-build to require it)' : 'Broome-build scope', warnings: [] }); continue; }
    let r; try { r = f.check(tree, ctx); } catch (e) { r = bad(`detector crashed: ${e.message}`); }
    results.push({ key, label: f.label, status: !r.ok ? 'FAIL' : r.warn.length ? 'WARN' : 'PASS', note: r.ok ? r.evidence : r.reason, warnings: r.ok ? r.warn : [] });
  }
  const overlay = liveDir ? overlayChecks(dir, liveDir, { approvedRedesign }).map(r => ({ key: r.name, label: r.name, status: r.ok ? 'PASS' : 'FAIL', note: r.ok ? r.evidence : r.reason, warnings: [] })) : [];
  const all = [...results, ...overlay];
  return { county, tree: dir, passed: all.every(r => r.status !== 'FAIL'), failed: all.filter(r => r.status === 'FAIL').map(r => r.label), warnings: all.flatMap(r => r.warnings.map(w => `${r.label}: ${w}`)), results, overlay, overlayRun: !!liveDir };
}
