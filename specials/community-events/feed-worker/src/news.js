// The Pulse: Broome Pulse / Tioga Pulse / Jefferson Pulse news channel.
// Lives inside the brh-events Worker (same D1, one cron every 15 minutes).
//
// Dan's rulings, Dec 9 2026:
//   1. No desk check. Headlines from these tied-in feeds go up on their own.
//      (The desk can still hide one item: POST /api/desk/news/:id/hide.)
//   2. County-relevant only. Crime from the real newsrooms is fine. National news
//      only for something huge (BIG_EVENT_WORDS).
//   3. Names: <County> Pulse.
//   4. Sunday spotlight rotates: athlete of the week / event / county news / business.
//
// We show the headline, the newsroom's name and a link to their story. We never copy
// the article. No summaries are written by machine here.
//
// Public:  GET /api/pulse?county=broome|tioga|jefferson
// Desk:    GET /api/desk/news?county=   POST /api/desk/news/:id/hide|show   POST /api/desk/pulse/run {county?, edition?}
import { stripTags, decodeEntities, nyParts, normKey } from './parse.js';
import { COUNTY_TOWNS } from './sources.js';

export const PULSE_NAMES = { broome: 'Broome Pulse', tioga: 'Tioga Pulse', jefferson: 'Jefferson Pulse' };
export const EDITIONS = [ // New York wall-clock hour -> edition
  { id: 'am', hour: 6, name: 'Morning edition' },
  { id: 'noon', hour: 12, name: 'Noon edition' },
  { id: 'pm', hour: 17, name: 'Evening edition' },
];
const NWS_ZONE = { broome: 'NYC007', tioga: 'NYC107', jefferson: 'NYC045' };
const COUNTY_WORDS = {
  broome: ['Broome', 'Southern Tier', 'Triple Cities', 'SUNY Broome', 'Binghamton University', 'Bearcats', 'Rumble Ponies', 'Black Bears', 'Section IV', 'Section 4'],
  tioga: ['Tioga', 'Southern Tier', 'Tioga Downs', 'Section IV', 'Section 4'],
  jefferson: ['Jefferson County', 'North Country', 'Thousand Islands', '1000 Islands', 'SUNY Jefferson', 'Cannoneers', 'Watertown Wolves', 'Frontier League', 'Section III', 'Lowville', 'Gouverneur'],
};
// National stories only get in with one of these words (Dan: "some crazy shit, like COVID").
// The desk can replace the list with the BIG_EVENT_WORDS variable (| separated).
const BIG_DEFAULT = 'pandemic|state of emergency|national emergency|outbreak|quarantine|evacuat|shelter in place|boil water|recall|amber alert|terror|nationwide outage|government shutdown|snap benefits|food stamps|disaster declaration';

// filter: 'local'  = the newsroom only covers here, keep everything
//         'county' = mixed feed (sister stations, AP wire): keep only if it names the county/town, or a big event
// section: top | sports | schools | county
export const NEWS_SOURCES = [
  // ---------- Broome ----------
  { id: 'wivt', name: 'WIVT NewsChannel 34', county: 'broome', section: 'top', filter: 'county', url: 'https://www.binghamtonhomepage.com/feed/' },
  { id: 'wivt-sports', name: 'WIVT Sports', county: 'broome', section: 'sports', filter: 'county', url: 'https://www.binghamtonhomepage.com/sports/feed/' },
  { id: 'wbng', name: 'WBNG 12 News', county: 'broome', section: 'top', filter: 'county', url: 'https://www.wbng.com/arc/outboundfeeds/rss/?outputType=xml' },
  { id: 'wicz', name: 'WICZ Fox 40', county: 'broome', section: 'top', filter: 'county', url: 'https://www.wicz.com/search/?f=rss&t=article&l=25&s=start_time&sd=desc' },
  { id: 'wnbf', name: 'WNBF News Radio', county: 'broome', section: 'top', filter: 'county', url: 'https://wnbf.com/feed/' },
  { id: 'bearcats', name: 'Binghamton Bearcats', county: 'broome', section: 'sports', filter: 'local', url: 'https://binghamtonbearcats.com/rss', college: true },
  { id: 'broomegov', name: 'Broome County', county: 'broome', section: 'county', filter: 'local', url: 'https://www.broomecountyny.gov/feed/', skip: /examination date|last date to file/i },
  // ---------- Tioga ----------
  { id: 'wivt-t', name: 'WIVT NewsChannel 34', county: 'tioga', section: 'top', filter: 'county', url: 'https://www.binghamtonhomepage.com/feed/' },
  { id: 'wbng-t', name: 'WBNG 12 News', county: 'tioga', section: 'top', filter: 'county', url: 'https://www.wbng.com/arc/outboundfeeds/rss/?outputType=xml' },
  { id: 'morningtimes', name: 'Morning Times', county: 'tioga', section: 'top', filter: 'county', url: 'https://www.morning-times.com/search/?f=rss&t=article&l=25&s=start_time&sd=desc' },
  // ---------- Jefferson ----------
  { id: 'wwti', name: 'WWTI ABC50', county: 'jefferson', section: 'top', filter: 'county', url: 'https://www.informnny.com/feed/' },
  { id: 'wwny', name: 'WWNY 7 News', county: 'jefferson', section: 'top', filter: 'county', url: 'https://www.wwnytv.com/arc/outboundfeeds/rss/?outputType=xml' },
  { id: 'nny360', name: 'Watertown Daily Times', county: 'jefferson', section: 'top', filter: 'county', url: 'https://www.nny360.com/search/?f=rss&t=article&l=25&s=start_time&sd=desc' },
  { id: 'section3', name: 'Section III Athletics', county: 'jefferson', section: 'sports', filter: 'local', url: 'https://section3.org/rss.aspx' },
];

const SPORTS = /\b(basketball|hockey|football|soccer|baseball|softball|wrestling|volleyball|lacrosse|swim|track|cross country|bowling|scores?|playoffs?|sectional|varsity|athlete of the week|bearcats|rumble ponies|black bears|wolves|cannoneers)\b/i;
const SCHOOLS = /\b(school|district|students?|college|university|suny|campus|graduat|tuition|closings?|delay)\b/i;
const HS = /\b(high school|varsity|sectional|section (iii|iv|3|4)|frontier league|stac|athlete of the week)\b/i;
const ATHLETE = /athlete of the week|player of the week|student[- ]athlete of the week/i;
const nowIso = () => new Date().toISOString();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i')); return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() : ''; };

export function parseNewsRSS(text) {
  const items = String(text).match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.map(it => {
    const link = decodeEntities(tag(it, 'link')).trim();
    const pub = Date.parse(tag(it, 'pubDate') || tag(it, 'dc:date') || '');
    return {
      uid: (decodeEntities(tag(it, 'guid')) || link).slice(0, 300),
      title: stripTags(tag(it, 'title')).replace(/\s+/g, ' ').trim().slice(0, 200),
      text: stripTags(tag(it, 'description')).slice(0, 600),
      cats: (it.match(/<category[^>]*>([\s\S]*?)<\/category>/gi) || []).map(c => stripTags(c)).join(' '),
      creator: stripTags(tag(it, 'dc:creator')),
      url: link,
      published: isNaN(pub) ? '' : new Date(pub).toISOString(),
    };
  }).filter(r => r.title && r.url);
}

const AMBIGUOUS = new Set(['Union', 'Maine', 'Deposit', 'Windsor', 'Fenton', 'Lisle', 'Dickinson', 'Barton', 'Nichols', 'Spencer', 'Berkshire', 'Adams',
  'Philadelphia', 'Henderson', 'Dexter', 'Antwerp', 'Theresa', 'Calcium', 'Herrings', 'Black River', 'Belleville', 'Clayton', 'Alexandria Bay', 'Adams']);
const wordRe = list => new RegExp('\\b(' + list.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'i');
export function isRelevant(item, src, env = {}) {
  if (src.skip && src.skip.test(item.title)) return false;
  // Box scores and agate tables from the wire ("WAKE FOREST 106, HAMPTON 64") never fit.
  if (/agate|sportradar|xml team/i.test(item.url + ' ' + item.creator)) return false;
  if (src.filter === 'local') return true;
  const hay = `${item.title} ${item.text} ${item.cats}`;
  const towns = COUNTY_TOWNS[src.county], plain = towns.filter(t => !AMBIGUOUS.has(t)), odd = towns.filter(t => AMBIGUOUS.has(t));
  if (wordRe([...plain, ...COUNTY_WORDS[src.county]]).test(hay)) return true;
  // Town names that are also everyday words or surnames only count as "<Town>, N.Y." or "Town/Village of <Town>".
  if (odd.length && new RegExp(`\\b(${odd.join('|')}),? N\\.?Y\\b|\\b(town|village) of (${odd.join('|')})\\b`, 'i').test(hay)) return true;
  // Stations put the place first: "BINGHAMTON, N.Y. (WBNG) --"
  const big = new RegExp(env.BIG_EVENT_WORDS || BIG_DEFAULT, 'i');
  return big.test(hay);
}
export function sectionOf(item, src) {
  const hay = `${item.title} ${item.cats}`;
  if (src.section === 'county') return 'county';
  if (src.section === 'sports' || SPORTS.test(hay)) return 'sports';
  if (SCHOOLS.test(hay)) return 'schools';
  return 'top';
}
const level = (item, src) => src.college ? 'college' : HS.test(`${item.title} ${item.text} ${item.cats}`) ? 'hs' : '';

async function pullSource(env, src) {
  const fetcher = env.FETCH || fetch;
  const at = nowIso();
  let found = 0, added = 0;
  try {
    const res = await fetcher(src.url, { headers: { 'user-agent': 'ResourceHubPulse/1.0 (+https://resourcehubs.org)', accept: 'application/rss+xml, application/xml, text/xml' }, cf: { cacheTtl: 300 } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const items = parseNewsRSS(await res.text());
    found = items.length;
    for (const it of items) {
      if (!isRelevant(it, src, env)) continue;
      const r = await env.DB.prepare(`INSERT INTO news (source_id, county, uid, title, title_key, url, section, level, athlete, published, first_seen)
          VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source_id, uid) DO UPDATE SET title = excluded.title, url = excluded.url`)
        .bind(src.id, src.county, it.uid, it.title, normKey(it.title).split(' ').slice(0, 8).join(' '), it.url, sectionOf(it, src), level(it, src),
          ATHLETE.test(it.title) ? 1 : 0, it.published || at, at).run();
      if (r.meta.changes && r.meta.last_row_id) added++;
    }
    await env.DB.prepare(`INSERT INTO runs (source_id, at, ok, found, added) VALUES (?,?,1,?,?)`).bind('news:' + src.id, at, found, added).run();
    return { id: src.id, ok: true, found, added };
  } catch (e) {
    const error = String(e && e.message || e).slice(0, 200);
    await env.DB.prepare(`INSERT INTO runs (source_id, at, ok, found, added, error) VALUES (?,?,0,0,0,?)`).bind('news:' + src.id, at, error).run();
    return { id: src.id, ok: false, error };
  }
}

// ---------- weather alerts (every 15 minutes) ----------
export async function pullWeather(env, county) {
  const fetcher = env.FETCH || fetch;
  try {
    const res = await fetcher(`https://api.weather.gov/alerts/active?zone=${NWS_ZONE[county]}`, { headers: { 'user-agent': 'ResourceHubPulse/1.0 (+https://resourcehubs.org)', accept: 'application/geo+json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const alerts = (data.features || []).map(f => f.properties || {}).filter(p => p.status === 'Actual' || !p.status).map(p => ({
      event: p.event || '', headline: p.headline || '', severity: p.severity || '', ends: p.ends || p.expires || '',
      url: 'https://alerts.weather.gov/search?zone=' + NWS_ZONE[county],
    }));
    await env.DB.prepare(`INSERT INTO pulse_state (key, value, at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at`)
      .bind('weather:' + county, JSON.stringify(alerts), nowIso()).run();
    return { county, ok: true, alerts: alerts.length };
  } catch (e) {
    return { county, ok: false, error: String(e && e.message || e).slice(0, 200) }; // keep the last alerts we had
  }
}

// ---------- building an edition ----------
const pub = r => ({ id: 'n' + r.id, title: r.title, url: r.url, source: r.source_name, published: r.published, level: r.level || undefined, also: r.also || undefined });
const srcName = id => (NEWS_SOURCES.find(s => s.id === id) || {}).name || id;

export async function buildEdition(env, county, edition, ms = Date.now()) {
  const since = new Date(ms - 36 * 3600e3).toISOString();
  const rows = (await env.DB.prepare(`SELECT * FROM news WHERE county = ? AND hidden = 0 AND published >= ? ORDER BY published DESC LIMIT 400`).bind(county, since).all()).results;
  // Same story from two stations: keep the newest, name the others.
  const seen = new Map(), list = [];
  for (const r of rows) {
    r.source_name = srcName(r.source_id);
    const k = r.title_key;
    if (seen.has(k)) { const first = seen.get(k); if (first.source_name !== r.source_name && !(first.also || []).includes(r.source_name)) (first.also = first.also || []).push(r.source_name); continue; }
    seen.set(k, r); list.push(r);
  }
  const take = (sec, n) => list.filter(r => r.section === sec).slice(0, n).map(pub);
  const weather = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('weather:' + county).first();
  const ny = nyParts(ms);
  const out = {
    name: PULSE_NAMES[county], county, edition: edition.id, edition_name: edition.name,
    made_at: new Date(ms).toISOString(), made_at_local: ny.date + ' ' + ny.time,
    next: EDITIONS[(EDITIONS.indexOf(edition) + 1) % EDITIONS.length].hour,
    top: take('top', 8), sports: take('sports', 10), schools: take('schools', 6), county_news: take('county', 5),
    weather: weather ? JSON.parse(weather.value) : [],
    coming_up: await comingUp(env, county, ny.date),
  };
  out.spotlight = await spotlight(env, county, ms, list, out.coming_up);
  return out;
}

async function comingUp(env, county, today) {
  const end = new Date(Date.parse(today + 'T12:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
  try {
    const r = await env.DB.prepare(`SELECT id, title, date, start, town, url, verified_url FROM events WHERE status = 'approved' AND county = ? AND date >= ? AND date <= ? ORDER BY date, start LIMIT 8`).bind(county, today, end).all();
    return r.results.map(e => ({ id: 'f' + e.id, title: e.title, date: e.date, start: e.start, town: e.town, url: e.verified_url || e.url }));
  } catch { return []; }
}

// Rotates by week: athlete of the week -> event coming up -> county news -> local business/group.
// If this week's kind has nothing, the next kind fills in. Athletes only when a newsroom or
// school already named them; we link their story.
export async function spotlight(env, county, ms, list, coming) {
  const week = Math.floor((ms / 864e5 + 4) / 7); // weeks since 1970, Sunday-aligned
  const kinds = ['athlete', 'event', 'county', 'business'];
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[(week + i) % kinds.length];
    if (kind === 'athlete') {
      const a = (await env.DB.prepare(`SELECT * FROM news WHERE county = ? AND athlete = 1 AND hidden = 0 AND published >= ? ORDER BY published DESC LIMIT 1`).bind(county, new Date(ms - 8 * 864e5).toISOString()).first());
      if (a) return { kind, label: 'Athlete of the week', title: a.title, url: a.url, source: srcName(a.source_id) };
    }
    if (kind === 'event' && coming.length) { const e = coming[0]; return { kind, label: 'Coming up this week', title: e.title, url: e.url, date: e.date }; }
    if (kind === 'county') {
      const c = list.find(r => r.section === 'county');
      if (c) return { kind, label: 'New from the county', title: c.title, url: c.url, source: c.source_name };
    }
    if (kind === 'business' && env.SPOTLIGHT_LIST) {
      // A JSON list the Hub publishes: [{name, url, blurb}] of listings that opted in. Neutral rotation, no paid spots.
      try {
        const res = await (env.FETCH || fetch)(env.SPOTLIGHT_LIST.replace('{county}', county));
        const L = res.ok ? await res.json() : [];
        if (L.length) { const b = L[week % L.length]; return { kind, label: 'Local spotlight', title: b.name, url: b.url, blurb: b.blurb || '' }; }
      } catch { /* try the next kind */ }
    }
  }
  return null;
}

async function saveEdition(env, county, ed) {
  await env.DB.prepare(`INSERT INTO pulse_state (key, value, at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at`)
    .bind('edition:' + county, JSON.stringify(ed), ed.made_at).run();
}

export async function runEdition(env, edition, onlyCounty, ms = Date.now()) {
  const counties = onlyCounty ? [onlyCounty] : Object.keys(PULSE_NAMES);
  const pulls = [];
  for (const src of NEWS_SOURCES.filter(s => counties.includes(s.county))) pulls.push(await pullSource(env, src));
  const made = [];
  for (const c of counties) {
    await pullWeather(env, c);
    const okHere = pulls.some(p => p.ok && NEWS_SOURCES.find(s => s.id === p.id).county === c);
    // Every source failed: keep the last good edition up instead of an empty page.
    if (!okHere) { made.push({ county: c, kept_last: true }); continue; }
    const ed = await buildEdition(env, c, edition, ms);
    await saveEdition(env, c, ed);
    made.push({ county: c, top: ed.top.length, sports: ed.sports.length });
  }
  // Keep the news table small: 10 days is plenty.
  await env.DB.prepare(`DELETE FROM news WHERE published < ?`).bind(new Date(ms - 10 * 864e5).toISOString()).run();
  return { edition: edition.id, pulls, made };
}

// Called by the one cron ("*/15 * * * *"). Works off New York time, so daylight time never shifts it.
export function dueNow(ms) {
  const { time } = nyParts(ms);
  const [h, m] = time.split(':').map(Number);
  return { edition: m < 15 ? EDITIONS.find(e => e.hour === h) || null : null, h, m };
}
// ---- Catch-up (Vinny, Dec 9; proposed, tested in test/catchup.mjs) ----
// The exact-window rule above builds an edition only if a timer tick lands in the first 15 minutes of 6, 12 or 17.
// Cloudflare cron triggers have no retry, so one missed tick used to mean a missing edition until the next one.
// Dan, Dec 9: functionality matters more than exact times. So: when the stored edition is OLDER than the latest scheduled
// edition, build that one now (late), at most one attempt per county per 30 minutes, and keep the last good edition if
// every source fails (runEdition already does that). Nothing here changes what an edition contains.
export function latestDue(ms) {
  const { date, time } = nyParts(ms);
  const h = Number(time.split(':')[0]);
  const e = [...EDITIONS].reverse().find(x => x.hour <= h);
  if (e) return { edition: e, key: date + ' ' + String(e.hour).padStart(2, '0') + ':00' };
  const last = EDITIONS[EDITIONS.length - 1];
  return { edition: last, key: nyParts(ms - 24 * 3600e3).date + ' ' + String(last.hour).padStart(2, '0') + ':00' };
}
export const CATCHUP_RETRY_MS = 30 * 60e3;
export async function catchUp(env, ms = Date.now()) {
  const { edition, key } = latestDue(ms);
  const done = [];
  for (const c of Object.keys(PULSE_NAMES)) {
    const row = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('edition:' + c).first();
    let have = ''; try { have = row ? (JSON.parse(row.value).made_at_local || '') : ''; } catch { have = ''; }
    if (have >= key) continue; // today's edition (or a later one) is already up
    const t = await env.DB.prepare(`SELECT at FROM pulse_state WHERE key = ?`).bind('attempt:' + c).first();
    if (t && ms - Date.parse(t.at) < CATCHUP_RETRY_MS) continue; // tried a moment ago
    await env.DB.prepare(`INSERT INTO pulse_state (key, value, at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at`)
      .bind('attempt:' + c, key, new Date(ms).toISOString()).run();
    const r = await runEdition(env, edition, c, ms);
    done.push({ county: c, late: true, edition: edition.id, ...r.made[0] });
  }
  return done.length ? { catch_up: done } : null;
}
export async function pulseTick(env, ms = Date.now()) {
  const { edition } = dueNow(ms);
  if (edition) return runEdition(env, edition, null, ms);
  const late = await catchUp(env, ms);
  if (late) return late;
  const w = [];
  for (const c of Object.keys(PULSE_NAMES)) w.push(await pullWeather(env, c));
  return { weather: w };
}

// ---------- HTTP ----------
export async function pulsePublic(env, url, headers) {
  const county = (url.searchParams.get('county') || '').toLowerCase();
  if (!PULSE_NAMES[county]) return new Response(JSON.stringify({ error: 'county must be broome, tioga or jefferson' }), { status: 400, headers: { 'content-type': 'application/json', ...headers } });
  const row = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('edition:' + county).first();
  const ed = row ? JSON.parse(row.value) : { name: PULSE_NAMES[county], county, edition: null, top: [], sports: [], schools: [], county_news: [], weather: [], coming_up: [], spotlight: null };
  // Weather is fresher than the edition (every 15 minutes).
  const w = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('weather:' + county).first();
  if (w) ed.weather = JSON.parse(w.value);
  return new Response(JSON.stringify(ed), { headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}

export async function pulseDesk(req, env, url, json, bad) {
  const p = url.pathname;
  if (req.method === 'GET' && p === '/api/desk/news') {
    const county = (url.searchParams.get('county') || 'broome').toLowerCase();
    const r = await env.DB.prepare(`SELECT id, source_id, title, url, section, hidden, published FROM news WHERE county = ? ORDER BY published DESC LIMIT 200`).bind(county).all();
    return json({ news: r.results });
  }
  const m = p.match(/^\/api\/desk\/news\/(\d+)\/(hide|show)$/);
  if (req.method === 'POST' && m) {
    await env.DB.prepare(`UPDATE news SET hidden = ? WHERE id = ?`).bind(m[2] === 'hide' ? 1 : 0, Number(m[1])).run();
    return json({ ok: true, note: 'Takes effect at the next edition, or run /api/desk/pulse/run now.' });
  }
  if (req.method === 'POST' && p === '/api/desk/pulse/run') {
    let b = {}; try { b = await req.json(); } catch { /* empty body is fine */ }
    const county = b.county && PULSE_NAMES[b.county] ? b.county : null;
    const hour = Number(nyParts(Date.now()).time.slice(0, 2));
    const ed = EDITIONS.find(e => e.id === b.edition) || [...EDITIONS].reverse().find(e => e.hour <= hour) || EDITIONS[2];
    return json(await runEdition(env, ed, county));
  }
  return null;
}

// ---------- Classifieds (Dan, Dec 9: "like a real paper") ----------
// One store for every send-in: the Pulse classifieds, the Volunteering page's open requests
// (types vol + hand) and the Jobs page (type job) all read GET /api/classifieds.
// People send them by email (the same mailto form the Volunteering page uses, subject
// "Classified: <kind>"); the desk gives a quick look and posts it with POST /api/desk/classifieds.
export const CLASS_TYPES = {
  job: { name: 'Help wanted', days: 21 }, vol: { name: 'Volunteers needed', days: 30 }, hand: { name: 'Neighbor needs a hand', days: 30 },
  free: { name: 'Free stuff', days: 14 }, pet: { name: 'Lost & found pets', days: 14 }, sale: { name: 'Yard & rummage sales', days: 14 }, thanks: { name: 'Thank-yous', days: 14 },
};
const HOME_ADDR = /\b\d{1,5}\s+[A-Za-z0-9.' ]{2,30}\s(st|street|ave|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|pl|place|way|ter|terrace)\b/i;
export function checkClassified(b) {
  const e = [];
  if (!CLASS_TYPES[b.type]) e.push('Pick a kind: ' + Object.keys(CLASS_TYPES).join(', ') + '.');
  if (!PULSE_NAMES[b.county]) e.push('County must be broome, tioga or jefferson.');
  if (!String(b.title || '').trim()) e.push('A headline is needed.');
  if (!String(b.contact || '').trim()) e.push('A public way to reach them is needed.');
  if (b.type === 'job' && !/\$\s?\d/.test(`${b.title} ${b.body}`)) e.push('Job ads must show pay (NY pay-transparency law).');
  // Home addresses stay out of neighbor asks, free stuff and pets. Businesses and sales may give theirs.
  if (['hand', 'free', 'pet', 'thanks'].includes(b.type) && HOME_ADDR.test(`${b.body} ${b.contact}`)) e.push('Take the street address out; use a public meeting spot or the contact route.');
  return e;
}
export async function classifiedsPublic(env, url, headers, ms = Date.now()) {
  const county = (url.searchParams.get('county') || '').toLowerCase(), types = (url.searchParams.get('type') || '').split(',').filter(t => CLASS_TYPES[t]);
  if (!PULSE_NAMES[county]) return new Response(JSON.stringify({ error: 'county must be broome, tioga or jefferson' }), { status: 400, headers: { 'content-type': 'application/json', ...headers } });
  const now = new Date(ms).toISOString();
  const q = `SELECT * FROM classifieds WHERE county = ? AND status = 'up' AND expires > ? ${types.length ? `AND type IN (${types.map(() => '?').join(',')})` : ''} ORDER BY posted DESC LIMIT 200`;
  const r = await env.DB.prepare(q).bind(county, now, ...types).all();
  const ads = r.results.map(a => ({ id: 'c' + a.id, type: a.type, kind: CLASS_TYPES[a.type].name, title: a.title, town: a.town, body: a.body, contact: a.contact, posted: a.posted, expires: a.expires }));
  return new Response(JSON.stringify({ ads }), { headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}
export async function classifiedsDesk(req, env, url, json, bad, who, ms = Date.now()) {
  const p = url.pathname;
  if (req.method === 'POST' && p === '/api/desk/classifieds') {
    let b; try { b = await req.json(); } catch { return bad('Send JSON.'); }
    b.county = String(b.county || '').toLowerCase();
    const errs = checkClassified(b); if (errs.length) return bad(errs.join(' '));
    const posted = new Date(ms).toISOString(), expires = new Date(ms + CLASS_TYPES[b.type].days * 864e5).toISOString();
    const r = await env.DB.prepare(`INSERT INTO classifieds (county, type, title, town, body, contact, status, posted, expires, posted_by) VALUES (?,?,?,?,?,?,'up',?,?,?)`)
      .bind(b.county, b.type, String(b.title).trim().slice(0, 120), String(b.town || '').slice(0, 60), String(b.body || '').slice(0, 800), String(b.contact).slice(0, 200), posted, expires, who.name).run();
    return json({ ok: true, id: 'c' + r.meta.last_row_id, expires });
  }
  const m = p.match(/^\/api\/desk\/classifieds\/(\d+)\/down$/);
  if (req.method === 'POST' && m) { await env.DB.prepare(`UPDATE classifieds SET status = 'down' WHERE id = ?`).bind(Number(m[1])).run(); return json({ ok: true }); }
  return null;
}
