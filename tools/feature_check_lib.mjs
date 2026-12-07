// Feature check for a site build tree (desk job, Dec 7). READ-ONLY: nothing here writes to the tree it inspects.
// A tree missing a live-expected feature fails BY NAME. Detectors are PATTERN checks written without the real build in hand
// (it lives on the desk's machine), so every detector is a plain entry in FEATURES below: the desk edits a pattern, not the logic.
// Assumptions are logged in docs/QUESTIONS.md (Q-21). Node built-ins only.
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
// Features that exist only in the Broome build (the last five in the desk's list). Other counties report NOT_APPLICABLE.
export const BROOME_ONLY = new Set(['my_town', 'spanish_page', 'ev_charging', 'anxiety_comfort_tags', 'suggested_sites', 'invite_only_alerts']);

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
const ok = evidence => ({ ok: true, evidence });
const bad = reason => ({ ok: false, reason });

// ---- Detectors. Each returns { ok, evidence } or { ok:false, reason }. -------------------------------------------------------
export const FEATURES = {
  crisis_strip: { label: 'Crisis strip (988 / 741741 / 911, homepage, one spot only)', check(t) {
    const h = t.read(INDEX); if (!h) return bad('index.html missing');
    const strips = elementsWhere(h, /\b(id|class)=["'][^"']*crisis[^"']*["']/i).filter(e => hasAllCrisis(stripTags(e)));
    // Nested matches (an element and its own child carrying the same words) count as one spot: keep only outermost.
    const outer = strips.filter(a => !strips.some(b => b !== a && b.includes(a)));
    if (outer.length === 0) return bad('no element with "crisis" in its id/class holds all of 988, 911 and 741741 on index.html');
    if (outer.length > 1) return bad(`crisis strip appears in ${outer.length} places on index.html; it must be one spot only`);
    const bare = ['n988', 'n911', 'n741741'].filter(k => (stripTags(h).match(new RegExp(NUM[k].source, 'g')) || []).length > (stripTags(outer[0]).match(new RegExp(NUM[k].source, 'g')) || []).length);
    return bare.length ? bad(`crisis number(s) ${bare.map(k => k.slice(1)).join(', ')} also appear in index.html text outside the strip (one spot only)`) : ok('one strip on index.html');
  } },
  quick_exit: { label: 'Quick Exit', check(t) {
    const h = t.read(INDEX);
    const els = elementsWhere(h, /^<(a|button)\b/i).filter(e => /quick[\s_-]?exit/i.test(stripTags(e)) || /quick[\s_-]?exit/i.test(e.slice(0, e.indexOf('>') + 1)));
    return els.length ? ok(`${els.length} Quick Exit control(s) on index.html`) : bad('no <a>/<button> labelled Quick Exit on index.html');
  } },
  help_right_now: { label: 'Help Right Now tile', check(t) {
    return /help\s+right\s+now/i.test(stripTags(t.read(INDEX))) ? ok('text present on index.html') : bad('"Help Right Now" not found on index.html');
  } },
  crisis_interception: { label: 'Crisis interception on search (urgent66.js)', check(t) {
    if (!t.fileSet.has('urgent66.js')) return bad('/urgent66.js missing');
    if (!refsScript(t, 'urgent66.js')) return bad('index.html does not load /urgent66.js');
    return /741741|988|suicid/i.test(t.read('urgent66.js')) ? ok('urgent66.js present and loaded') : bad('urgent66.js carries no crisis terms or numbers');
  } },
  translate_hook: { label: 'Translate hook (page-translate)', check(t) {
    if (!t.fileSet.has('page-translate.js')) return bad('/page-translate.js missing');
    return refsScript(t, 'page-translate.js') ? ok('page-translate.js present and loaded') : bad('index.html does not load /page-translate.js');
  } },
  footer_contact: { label: 'Footer contact route', check(t) {
    const f = elementsWhere(t.read(INDEX), /^<footer\b/i)[0]; if (!f) return bad('no <footer> on index.html');
    return /href=["'](mailto:|[^"']*contact)/i.test(f) ? ok('footer links to a contact route') : bad('footer has no mailto: or contact link');
  } },
  events_feed: { label: 'Events feed', check(t) {
    const f = t.files.filter(r => /(^|\/)events?[^/]*\.(js|json|ics)$/i.test(r));
    const linked = /events/i.test(stripTags(t.read(INDEX))) || /href=["'][^"']*events/i.test(t.read(INDEX));
    if (!f.length) return bad('no events feed file (events*.js / .json / .ics) in the tree');
    return linked ? ok(`feed file(s): ${f.slice(0, 3).join(', ')}`) : bad('events feed file exists but index.html never mentions or links Events');
  } },
  tools_section: { label: 'Working tools section', check(t) {
    const secs = elementsWhere(t.read(INDEX), /\b(id|class)=["'][^"']*\btools?\b[^"']*["']/i);
    if (!secs.length) return bad('no tools section (id/class containing "tools") on index.html');
    const hrefs = [...secs[0].matchAll(/href=["']([^"'#?]+)/gi)].map(m => m[1]).filter(h => !/^([a-z]+:|\/\/)/i.test(h));
    if (!hrefs.length) return bad('tools section has no local links');
    const missing = hrefs.filter(h => { const r = h.replace(/^\//, ''); return !(t.fileSet.has(r) || t.fileSet.has(r.replace(/\/?$/, '/index.html')) || t.fileSet.has(r + '.html')); });
    return missing.length ? bad(`tools section links do not resolve: ${[...new Set(missing)].join(', ')}`) : ok(`${hrefs.length} tool link(s) all resolve`);
  } },
  voice_search: { label: 'Voice search', check(t) {
    const hit = [...t.text].filter(([r, s]) => /\.(js|html?)$/.test(r) && /(webkit)?SpeechRecognition/.test(s)).map(([r]) => r);
    return hit.length ? ok(`SpeechRecognition in ${hit.slice(0, 3).join(', ')}`) : bad('no SpeechRecognition use anywhere in the tree');
  } },
  mylist_store: { label: 'My List store interface (window.BRHMyList; store law)', check(t, ctx) {
    if (!t.fileSet.has('mylist-store.js')) return bad('/mylist-store.js missing');
    if (!/window\.BRHMyList\s*=|BRHMyList\s*=\s*/.test(t.read('mylist-store.js')) && ![...t.text].some(([r, s]) => /window\.BRHMyList\s*=/.test(s))) return bad('nothing in the tree defines window.BRHMyList');
    const WRITE = /(setItem|removeItem)\(\s*['"]brh_mylist['"]|localStorage\s*\[\s*['"]brh_mylist['"]\s*\]\s*=/;
    const writers = [...t.text].filter(([r, s]) => /\.(js|html?)$/.test(r) && WRITE.test(s)).map(([r]) => r).sort();
    const allowed = new Set(ctx.mylistWriters);
    const rogue = writers.filter(w => !allowed.has(w));
    return rogue.length ? bad(`direct brh_mylist writer(s) outside the known set: ${rogue.join(', ')}`) : ok(`BRHMyList defined; ${writers.length} writer(s), all in the known set`);
  } },
  county_today: { label: 'County Today', check(t) {
    const f = t.files.filter(r => /county[-_ ]?today/i.test(r));
    return f.length || /county\s+today/i.test(stripTags(t.read(INDEX))) ? ok(f[0] || 'County Today on index.html') : bad('no County Today page or section');
  } },
  // ---- Broome-build scope ----
  my_town: { label: 'My Town one-pagers', check(t, ctx) {
    const f = t.files.filter(r => /(^|\/)my[-_]?town\/.+\.html?$/i.test(r) && !/(^|\/)index\.html$/i.test(r));
    return f.length >= ctx.minMyTown ? ok(`${f.length} one-pager(s)`) : bad(`${f.length} My Town one-pager(s) found, expected at least ${ctx.minMyTown}`);
  } },
  spanish_page: { label: 'Dedicated Spanish page (Ayuda)', check(t) {
    const f = t.files.find(r => /^(ayuda\.html?|ayuda\/index\.html?)$/i.test(r)); if (!f) return bad('no /ayuda page');
    if (!/<html\b[^>]*\blang=["']es/i.test(t.read(f))) return bad(`${f} exists but is not lang="es"`);
    return /href=["']\/?ayuda/i.test(t.read(INDEX)) ? ok(`${f}, linked from index.html`) : bad(`${f} exists but index.html does not link to it`);
  } },
  ev_charging: { label: 'EV charging page', check(t) {
    const f = t.files.find(r => /ev[-_]?charging[^/]*\.html?$|ev[-_]?charging\/index\.html?$/i.test(r));
    return f ? ok(f) : bad('no EV charging page');
  } },
  anxiety_comfort_tags: { label: 'Anxiety / comfort tags in the data layer', check(t, ctx) {
    const pool = [...t.text].filter(([r]) => /\.(json|js)$/i.test(r) && (!ctx.tagsFile || r === ctx.tagsFile));
    const a = pool.filter(([, s]) => /["']anxiety["']/i.test(s)).map(([r]) => r), c = pool.filter(([, s]) => /["']comfort["']/i.test(s)).map(([r]) => r);
    if (!a.length) return bad('no data-layer file carries the "anxiety" tag');
    if (!c.length) return bad('no data-layer file carries the "comfort" tag');
    return ok(`anxiety in ${a[0]}, comfort in ${c[0]}`);
  } },
  suggested_sites: { label: 'Suggested-sites sections', check(t) {
    const f = [...t.text].filter(([r, s]) => /\.html?$/.test(r) && /suggested\s+sites/i.test(stripTags(s))).map(([r]) => r);
    return f.length ? ok(`${f.length} page(s) carry a Suggested sites section`) : bad('no page carries a "Suggested sites" section');
  } },
  invite_only_alerts: { label: 'Invite-only alerts sign-up', check(t) {
    const f = [...t.text].filter(([r, s]) => /\.html?$/.test(r) && /alerts?/i.test(stripTags(s)) && /invite[\s-]?only|by invitation/i.test(stripTags(s)) && /<form\b|<input\b[^>]*type=["']email/i.test(s)).map(([r]) => r);
    return f.length ? ok(f[0]) : bad('no page with an alerts sign-up form marked invite-only');
  } },
};

// ---- Overlay rules (docs/MERGE_RUNBOOK.md): checked only when a LIVE tree is given. ------------------------------------------
export const BYTE_IDENTICAL = ['mylist-store.js', 'urgent66.js', 'page-translate.js']; // plus everything under vendor/tesseract/
const sha = b => createHash('sha256').update(b).digest('hex');
export function overlayChecks(buildDir, liveDir) {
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
    out.push(bh.startsWith(head) && bh.endsWith(tail) && bh.length >= lh.length ? { name, ok: true, evidence: `${bh.length - lh.length} byte(s) inserted, everything before them and after them identical to live` }
      : { name, ok: false, reason: 'the build index.html is not "live head + insertion + live tail from the last </body>"; something else changed' });
  }
  return out;
}

export function loadMylistWriters(baselineFile) {
  if (!baselineFile) return [];
  const b = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  return Object.keys(b.files).filter(f => b.files[f].counts.brh_mylist);
}

export function runFeatureCheck(dir, { county = 'broome', mylistWriters = [], minMyTown = 1, tagsFile = null, liveDir = null } = {}) {
  if (!COUNTIES.includes(county)) throw new Error(`unknown county "${county}" (expected ${COUNTIES.join(', ')})`);
  const tree = loadTree(dir), ctx = { mylistWriters, minMyTown, tagsFile }, results = [];
  for (const [key, f] of Object.entries(FEATURES)) {
    if (BROOME_ONLY.has(key) && county !== 'broome') { results.push({ key, label: f.label, status: 'NOT_APPLICABLE', note: 'Broome-build scope' }); continue; }
    let r; try { r = f.check(tree, ctx); } catch (e) { r = bad(`detector crashed: ${e.message}`); }
    results.push({ key, label: f.label, status: r.ok ? 'PASS' : 'FAIL', note: r.ok ? r.evidence : r.reason });
  }
  const overlay = liveDir ? overlayChecks(dir, liveDir).map(r => ({ key: r.name, label: r.name, status: r.ok ? 'PASS' : 'FAIL', note: r.ok ? r.evidence : r.reason })) : [];
  const all = [...results, ...overlay];
  return { county, tree: dir, passed: all.every(r => r.status !== 'FAIL'), failed: all.filter(r => r.status === 'FAIL').map(r => r.label), results, overlay, overlayRun: !!liveDir };
}
