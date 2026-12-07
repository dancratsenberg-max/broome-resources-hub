// Step 2: read each org's own site.  v2.2: parallel, queue-driven, situation-aware, quick re-checks.
// Usage: node 2_fetch.mjs [--queue out/queue.json] [--only-file ids.txt] [--county Broome] [--tier 1]
//        [--workers 6] [--limit 200] [--max-pages 12] [--only org_id] [--skip-graded graded.txt]
//        [--refresh] [--stale-days 90] [--render] [--skip-unfinished] [--site-search]
//
// What changed from v2.1 (one line each):
//  --workers N      reads N different sites at once (default 6). One request at a time PER SITE, 1s apart, so no site is hammered.
//  --queue F        reads only the orgs in the queue built by 8_queue.mjs, most situations first, and uses each org's
//                   situation words to pick which pages to open.
//  --only-file F    reads only the org_ids listed in F (one per line, or a CSV with an org_id column).
//  --skip-graded F  skips org_ids / listing ids already graded (R3: checking lives at the intake edge; finished work is not re-gated).
//  --site-search    if a page set misses the org's situation words and the site runs WordPress, tries the site's own search (?s=word).
//  Facebook/Instagram as the only website -> status needs_person (the org's own page DOES count as its source; a robot just
//                   can't read it). Never "no_site".
//  Re-checks send If-None-Match / If-Modified-Since. A 304 keeps the saved pages and marks the org re-checked in one request.
//
// Every org is written to data/pages/<org_id>.json THE MOMENT it finishes (atomic write) and logged to data/fetch_done.jsonl.
// Kill it any time; running it again skips finished orgs and continues.
// Statuses:  ok | no_site | needs_person | blocked_by_robots | dead_site | needs_render | unfinished: <why>
//   "unfinished" means "we don't know" — NEVER "no services". It maps to the hold reason "Source not read".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseRobots, robotsAllows } from './robots.mjs';
import { readJSON, stripHtml, arg, pool, isSocialUrl, readIdList, normText, hostClass } from './lib.mjs';

const run = promisify(execFile);
const UA = 'BroomeResourcesHub coverage-check v2.2.5p (+https://broome.resourcehubs.org)';   // R-4
const has = f => process.argv.includes('--' + f);
const county = arg('county', null), tier = arg('tier', null), only = arg('only', null);
const limit = +arg('limit', Infinity), maxPages = +arg('max-pages', 12), staleDays = +arg('stale-days', 0);
const minChars = +arg('min-chars', 500), workers = +arg('workers', 6), queueFile = arg('queue', null), onlyFile = arg('only-file', null), gradedFile = arg('skip-graded', null);
const FINAL = new Set(['ok', 'no_site', 'needs_person', 'blocked_by_robots', 'dead_site', 'needs_render']);
const delay = ms => new Promise(r => setTimeout(r, ms));
const BASE_HINTS = ['service', 'program', 'get-help', 'gethelp', 'help', 'care', 'health', 'support', 'what-we-do', 'whatwedo', 'immigra', 'lgbt', 'queer', 'trans',
  'housing', 'food', 'legal', 'counsel', 'youth', 'training', 'workforce', 'about', 'resources', 'community', 'clinic', 'treatment', 'assistance', 'eligib',
  'hours', 'contact', 'location', 'pantry', 'meal', 'shelter', 'senior', 'veteran', 'family', 'apply'];
const TARGETED = ['/services', '/programs', '/get-help', '/what-we-do', '/our-services', '/our-programs', '/about', '/contact', '/hours'];
const SKIP = /\.(jpe?g|png|gif|svg|webp|zip|docx?|xlsx?|mp4|mp3)(\?|$)|^(mailto|tel|javascript):/i;
const normUrl = u => { try { const x = new URL(u); x.hash = ''; return x.href.replace(/\/$/, ''); } catch { return u; } };
const sameHost = (a, b) => { try { return new URL(a).hostname.replace(/^www\./, '') === new URL(b).hostname.replace(/^www\./, ''); } catch { return false; } };
function atomicWrite(file, obj) { const t = file + '.tmp'; fs.writeFileSync(t, JSON.stringify(obj, null, 2)); fs.renameSync(t, file); }

// ---- politeness: one request at a time per host, 1s apart, across all workers
const hostNext = new Map();
// pace by the site's base domain, so health.broome.ny.gov and broome.ny.gov share one turn (Scott, Dec 6)
const baseDomain = host => { const p = host.replace(/^www\./, '').split('.');
  const two = p.slice(-2).join('.'); return /^(ny\.us|co\.uk|com\.au|ny\.gov|state\.ny\.us)$/.test(two) || (p.length > 2 && /^(co|com|org|gov|state)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2) ? p.slice(-3).join('.') : two; };
async function politeTurn(url) {
  let h; try { h = baseDomain(new URL(url).hostname); } catch { return; }
  for (;;) {
    const t = hostNext.get(h) || 0, now = Date.now();
    if (now >= t) { hostNext.set(h, now + (hostDelay.get(h) || 1000)); return; }
    await delay(t - now);
  }
}

async function get(url, { binary = false, tries = 2, cond = null } = {}) {
  let last = { ok: false, reason: 'unknown' };
  for (let a = 1; a <= tries; a++) {
    await politeTurn(url);
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000);
    try {
      const headers = { 'User-Agent': UA, Accept: binary ? '*/*' : 'text/html,*/*' };
      if (cond?.etag) headers['If-None-Match'] = cond.etag;
      if (cond?.lastModified) headers['If-Modified-Since'] = cond.lastModified;
      const res = await fetch(url, { headers, signal: ac.signal, redirect: 'follow' });
      if (res.redirected) { try { hostNext.set(baseDomain(new URL(res.url).hostname), Date.now() + 1000); } catch {} } // count the landing site's turn too
      if (res.status === 304) return { ok: true, notModified: true, url };
      if (res.status >= 500 || res.status === 429) last = { ok: false, reason: 'http ' + res.status, transient: true };
      else if (!res.ok) return { ok: false, reason: 'http ' + res.status, status: res.status, url: res.url };
      else if (binary) return { ok: true, url: res.url, buf: Buffer.from(await res.arrayBuffer()) };
      else {
        const type = res.headers.get('content-type') || '';
        if (!/html|text|xml/i.test(type)) return { ok: false, reason: 'not-html', url: res.url };
        return { ok: true, status: res.status, url: res.url, html: await res.text(), etag: res.headers.get('etag'), lastModified: res.headers.get('last-modified') };
      }
    } catch (e) {
      const code = e.cause?.code || '';
      if (code === 'ENOTFOUND') return { ok: false, reason: 'dns_not_found', dead: true };
      last = { ok: false, reason: e.name === 'AbortError' ? 'timeout' : (code || e.message), transient: true };
    } finally { clearTimeout(t); }
    if (a < tries) await delay(3000 * a);
  }
  return last;
}
// F-11: robots.txt is read BEFORE any page of a site, once per origin, and its rules are applied to every URL we request there:
// path-level Allow/Disallow (longest match wins), the group naming us or "*", and Crawl-delay (capped: a site that asks for more than MAX_DELAY seconds is left alone).
const MAX_DELAY = 10, robotsCache = new Map(), hostDelay = new Map();
function robotsFor(origin) {
  if (!robotsCache.has(origin)) robotsCache.set(origin, (async () => {
    const r = await get(origin + '/robots.txt', { tries: 1 });
    const parsed = r.ok && r.html ? parseRobots(r.html) : { rules: [], delay: null };
    if (parsed.delay) hostDelay.set(baseDomain(new URL(origin).hostname), Math.max(1000, parsed.delay * 1000));
    return parsed;
  })());
  return robotsCache.get(origin);
}
const pathOf = u => { const x = new URL(u); return x.pathname + x.search; };
async function mayFetch(u) { try { const o = new URL(u).origin; return robotsAllows(await robotsFor(o), pathOf(u)); } catch { return true; } }
// hints = base hints + this org's situation words (from the queue). Situation words weigh double.
const scorer = extra => s => { s = s.toLowerCase(); return BASE_HINTS.reduce((n, h) => n + (s.includes(h) ? 1 : 0), 0) + extra.reduce((n, h) => n + (s.includes(h) ? 2 : 0), 0); };
function linksOf(html, base, scoreOf) {
  const pages = new Map(), pdfs = new Map();
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(m[1], base); } catch { continue; }
    if (SKIP.test(m[1]) || !/^https?:/.test(u.protocol)) continue;
    const hay = u.pathname + ' ' + stripHtml(m[2]);
    if (/\.pdf(\?|$)/i.test(u.pathname)) { if (sameHost(u.href, base)) pdfs.set(normUrl(u.href), scoreOf(hay) + 1); continue; }
    if (!sameHost(u.href, base)) continue;
    const s = scoreOf(hay); if (s > 0) pages.set(normUrl(u.href), Math.max(s, pages.get(normUrl(u.href)) || 0));
  }
  return { pages, pdfs };
}
async function sitemapUrls(origin, scoreOf) {
  const out = []; const todo = [origin + '/sitemap.xml', origin + '/sitemap_index.xml', origin + '/wp-sitemap.xml']; let n = 0;
  while (todo.length && n++ < 4) {
    const u0 = todo.shift(); if (!(await mayFetch(u0))) continue;
    const r = await get(u0, { tries: 1 }); if (!r.ok || !r.html) continue;
    for (const m of r.html.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
      const u = m[1]; if (/\.xml(\.gz)?$/i.test(u)) todo.push(u); else out.push(u);
    }
  }
  return [...new Set(out)].filter(u => sameHost(u, origin) && !SKIP.test(u) && !/\.pdf/i.test(u))
    .map(u => [normUrl(u), scoreOf(new URL(u).pathname)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
async function pdfText(url) {
  const r = await get(url, { binary: true, tries: 1 });
  if (!r.ok || !r.buf || r.buf.length > 8e6) return { text: '', why: r.ok ? 'too_large' : r.reason };
  const tmp = path.join(os.tmpdir(), 'cov-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.pdf'); fs.writeFileSync(tmp, r.buf);
  try { const { stdout } = await run('pdftotext', ['-layout', tmp, '-'], { maxBuffer: 20e6 }); return { text: stdout.trim() }; }
  catch (e) { return { text: '', why: e.code === 'ENOENT' ? 'pdftotext_not_installed' : 'pdf_parse_failed' }; }
  finally { fs.rmSync(tmp, { force: true }); }
}
async function renderHtml(url) { // optional: needs `npm i playwright && npx playwright install chromium`
  try {
    const { chromium } = await import('playwright');
    const b = await chromium.launch(); const p = await b.newPage({ userAgent: UA });
    await p.goto(url, { waitUntil: 'networkidle', timeout: 30000 }); const h = await p.content(); await b.close(); return h;
  } catch { return null; }
}

async function crawl(o, terms, prev) {
  const rec = { org_id: o.org_id, website: o.website, fetched_at: new Date().toISOString(), status: '', pages: [], unread_pdfs: [], notes: [] };
  if (!o.website && o.social_url) { rec.status = 'needs_person'; rec.notes.push('social_page_only: the org\'s own Facebook/Instagram counts as its source; a person reads it'); rec.social_url = o.social_url; return rec; }
  if (!o.website) { rec.status = 'no_site'; return rec; }
  // desk ruling Dec 7 (Q-10): CONTROL decides, not the host.
  const hc = hostClass(o.website);
  if (hc === 'directory') {   // a directory entry the org did not publish: phone-fallback tier only, never an own source
    if (o.social_url) { rec.status = 'needs_person'; rec.notes.push('directory_only_site; the org\'s own social page is read by a person'); rec.social_url = o.social_url; return rec; }
    rec.status = 'no_site'; rec.notes.push('directory_only: phone-fallback tier. It can corroborate a published phone; it never verifies a listing'); return rec; }
  if (hc === 'other_generic') { rec.status = 'needs_person'; rec.notes.push('generic_host: a person decides whether this page is the org\'s own'); return rec; }
  if (isSocialUrl(o.website)) { rec.status = 'needs_person'; rec.notes.push('social_page_only: the org\'s own Facebook/Instagram counts as its source; a person reads it'); return rec; }
  // F-11: robots.txt first, before ANY page of the site (the homepage included)
  let origin0; try { origin0 = new URL(o.website).origin; } catch { rec.status = 'unfinished: bad_url'; return rec; }
  const rb0 = await robotsFor(origin0);
  if (rb0.delay > MAX_DELAY) { rec.status = 'blocked_by_robots'; rec.notes.push(`crawl_delay_too_long: robots.txt asks for ${rb0.delay}s between requests`); return rec; }
  if (!robotsAllows(rb0, pathOf(o.website))) { rec.status = 'blocked_by_robots'; return rec; }
  // quick re-check: one conditional request on the homepage
  if (prev && prev.status === 'ok' && (prev.etag || prev.last_modified)) {
    const r = await get(o.website, { tries: 1, cond: { etag: prev.etag, lastModified: prev.last_modified } });
    if (r.ok && r.notModified) return { ...prev, fetched_at: rec.fetched_at, notes: [...(prev.notes || []).filter(n => n !== 'not_modified'), 'not_modified'] };
  }
  const home = await get(o.website);
  if (!home.ok) { rec.status = home.dead ? 'dead_site' : 'unfinished: ' + (home.reason || 'unknown'); return rec; }
  rec.etag = home.etag || null; rec.last_modified = home.lastModified || null;
  const origin = new URL(home.url).origin;
  if (origin !== origin0 && !(await mayFetch(home.url))) { rec.status = 'blocked_by_robots'; return rec; }   // the homepage redirected to another site: its robots.txt applies
  const scoreOf = scorer(terms); let skipped = 0;
  rec.pages.push({ url: home.url, status: home.status, text: stripHtml(home.html) });
  const seen = new Set([normUrl(home.url)]); const pdfs = new Map();
  const first = linksOf(home.html, home.url, scoreOf); first.pdfs.forEach((v, k) => pdfs.set(k, v));
  const order = [...first.pages.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const sm = await sitemapUrls(origin, scoreOf); if (sm.length) rec.notes.push('sitemap:' + sm.length);
  const targeted = TARGETED.map(p => normUrl(origin + p));
  // situation-word pages from the sitemap go first, then the homepage's best links, then the usual targets
  for (const u of [...sm.slice(0, 4), ...order, ...sm.slice(4, 10), ...targeted]) {
    if (rec.pages.length >= maxPages) break;
    if (seen.has(u)) continue; seen.add(u);
    if (!(await mayFetch(u))) { skipped++; continue; }
    const p = await get(u, { tries: 1 });
    if (p.ok && p.html) {
      rec.pages.push({ url: p.url, status: p.status, text: stripHtml(p.html) });
      linksOf(p.html, p.url, scoreOf).pdfs.forEach((v, k) => pdfs.set(k, Math.max(v, pdfs.get(k) || 0)));
    }
  }
  // site's own search, only when asked, only for WordPress, only for situation words the pages don't already mention
  if (has('site-search') && terms.length && /wp-content|wp-json/i.test(home.html)) {
    const all = normText(rec.pages.map(p => p.text).join(' '));
    for (const t of terms.filter(t => !all.includes(t)).slice(0, 3)) {
      if (!(await mayFetch(origin + '/?s=' + encodeURIComponent(t)))) { skipped++; continue; }
      const p = await get(origin + '/?s=' + encodeURIComponent(t), { tries: 1 });
      if (p.ok && p.html) {
        const hits = [...linksOf(p.html, p.url, scorer([t])).pages.keys()].filter(u => !seen.has(u) && !/[?&]s=/.test(u)).slice(0, 2);
        for (const u of hits) { seen.add(u); const q = await get(u, { tries: 1 }); if (q.ok && q.html) rec.pages.push({ url: q.url, status: q.status, text: stripHtml(q.html), via: 'site_search:' + t }); }
      }
    }
  }
  for (const [u] of [...pdfs.entries()].sort((a, b) => b[1] - a[1]).filter(([u]) => true).slice(0, 3)) {
    if (!(await mayFetch(u))) { skipped++; continue; }
    const t = await pdfText(u);
    if (t.text.length > 100) rec.pages.push({ url: u, status: 200, text: t.text, kind: 'pdf' }); else rec.unread_pdfs.push({ url: u, why: t.why || 'no_text' });
  }
  if (hc === 'org_generic') {   // an org-controlled page on a generic host counts only when identifiably the org's (its name, or a phone from the record, is on the page)
    const all = normText(rec.pages.map(p => p.text).join(' ')), digitsAll = all.replace(/\D/g, '');
    const named = [o.name, ...(o.listing_names || [])].filter(Boolean).some(n => all.includes(normText(n)));
    const phoned = (o.phones || []).some(ph => String(ph).replace(/\D/g, '').length >= 10 && digitsAll.includes(String(ph).replace(/\D/g, '').slice(-10)));
    if (!named && !phoned) { rec.status = 'needs_person'; rec.notes.push('generic_host_not_identified: the page shows neither the org\'s name nor a phone from its record'); return rec; }
    rec.notes.push('generic_host_identified');
  }
  if (skipped) rec.notes.push('robots_skipped:' + skipped);
  const chars = rec.pages.reduce((n, p) => n + p.text.length, 0);
  if (chars < minChars) {
    const h = has('render') ? await renderHtml(home.url) : null;
    if (h && stripHtml(h).length >= minChars) { rec.pages[0].text = stripHtml(h); rec.notes.push('rendered'); rec.status = 'ok'; }
    else rec.status = 'needs_render';
  } else rec.status = 'ok';
  if (terms.length) {
    const all = normText(rec.pages.map(p => p.text).join(' '));
    rec.terms_found = terms.filter(t => all.includes(t)); rec.terms_missing = terms.filter(t => !all.includes(t));
  }
  return rec;
}

// ---- scope
fs.mkdirSync('data/pages', { recursive: true });
let orgs = readJSON('data/orgs.json');
const queue = queueFile ? readJSON(queueFile) : null;            // { org_id: { situations:[...], terms:[...] } }
if (queue) { const rank = new Map(Object.keys(queue).map((k, i) => [k, i])); orgs = orgs.filter(o => rank.has(o.org_id)).sort((a, b) => rank.get(a.org_id) - rank.get(b.org_id)); }
if (onlyFile) { const ids = readIdList(onlyFile); orgs = orgs.filter(o => ids.has(o.org_id)); }
if (county) orgs = orgs.filter(o => o.county.toLowerCase() === String(county).toLowerCase());
if (tier) orgs = orgs.filter(o => String(o.tier || 3) === String(tier));
if (only) orgs = orgs.filter(o => o.org_id === only);
let graded = 0;
if (gradedFile) {
  const gradedIds = readIdList(gradedFile);
  const before = orgs.length;
  orgs = orgs.filter(o => {
    const listingIds = (o.listing_ids || []).map(String).filter(id => id.trim());
    const allListingsGraded = listingIds.length > 0 && listingIds.every(id => gradedIds.has(id));
    return !gradedIds.has(o.org_id) && !allListingsGraded;
  });
  graded = before - orgs.length;
}
if (!queue) orgs.sort((a, b) => (a.tier || 3) - (b.tier || 3));
const prevOf = o => { const f = `data/pages/${o.org_id}.json`; return fs.existsSync(f) ? readJSON(f) : null; };
const todo = orgs.filter(o => {
  const r = prevOf(o); if (has('refresh') || !r) return true;
  if (!FINAL.has(r.status)) return !has('skip-unfinished');
  return staleDays > 0 && (Date.now() - Date.parse(r.fetched_at)) / 864e5 > staleDays;
});
const pending = todo.slice(0, limit);
console.log(`${orgs.length} orgs in scope${graded ? ` (${graded} skipped as already graded)` : ''}, ${orgs.length - todo.length} already finished, ${todo.length} to do, fetching ${pending.length} now with ${workers} workers`);

// orgs sharing one homepage are fetched once (first one fetches, the rest copy)
const inflight = new Map(); let i = 0; const t0 = Date.now();
const tally = { statuses: {}, unread_pdfs: {} };   // F-16: the run summary counts what could not be read, so a missing system binary is never silent
await pool(pending, workers, async o => {
  const key = o.website ? normUrl(o.website) : null;
  const terms = queue?.[o.org_id]?.terms || [];
  let rec;
  if (key && inflight.has(key)) { const r = await inflight.get(key); rec = { ...r, org_id: o.org_id, notes: [...(r.notes || []), 'shared_fetch'] }; }
  else { const p = crawl(o, terms, has('refresh') ? null : prevOf(o)); if (key) inflight.set(key, p); rec = await p; if (key && String(rec.status).startsWith('unfinished')) inflight.delete(key); }
  { const st = String(rec.status).startsWith('unfinished') ? 'unfinished' : rec.status; tally.statuses[st] = (tally.statuses[st] || 0) + 1; for (const p of rec.unread_pdfs || []) tally.unread_pdfs[p.why] = (tally.unread_pdfs[p.why] || 0) + 1; }
  atomicWrite(`data/pages/${o.org_id}.json`, rec);                                   // checkpoint 1: the result itself
  fs.appendFileSync('data/fetch_done.jsonl', JSON.stringify({ org_id: o.org_id, status: rec.status, pages: rec.pages.length, at: rec.fetched_at }) + '\n'); // checkpoint 2
  console.log(`[${++i}/${pending.length}] ${String(rec.status).padEnd(26)} ${String(rec.pages.length).padStart(2)} pages${rec.unread_pdfs?.length ? ' (' + rec.unread_pdfs.length + ' PDFs unread)' : ''}${rec.terms_missing?.length ? ' missing: ' + rec.terms_missing.join(',') : ''}  ${o.name}`);
});
console.log(`done in ${Math.round((Date.now() - t0) / 1000)}s`);
console.log('Summary: ' + (Object.entries(tally.statuses).map(([k, v]) => `${k} ${v}`).join(' · ') || 'nothing fetched'));
if (Object.keys(tally.unread_pdfs).length) console.log('PDFs not read: ' + Object.entries(tally.unread_pdfs).map(([k, v]) => `${k} ${v}`).join(' · '));
if (tally.unread_pdfs.pdftotext_not_installed) console.warn(`WARNING (F-16): ${tally.unread_pdfs.pdftotext_not_installed} PDF(s) were NOT read because pdftotext is not installed on this machine. "unfinished" means we don't know, not "no services".`);
fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/fetch_summary.json', JSON.stringify({ statuses: tally.statuses, unread_pdfs: tally.unread_pdfs, seconds: Math.round((Date.now() - t0) / 1000) }, null, 2));
