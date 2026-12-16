// Hub event feed: a timer-run Worker that reads a hand-picked list of local event
// sources, drops new events into a review queue, and only ever serves events the
// desk approved. Shaped like the site watcher: the cron fetches, the desk checks.
//
// Public (read-only, approved + not past only):
//   GET  /api/events            JSON in the Community & Live Events page's shape
//   GET  /events.ics            the same events as a calendar feed
// Desk (Authorization: Bearer <DESK_KEY>, name in X-Desk-Name):
//   GET  /desk                  review page
//   GET  /api/desk/queue        ?status=pending|approved|rejected|expired|all&source=
//   GET  /api/desk/sources      source list + last run of each
//   POST /api/desk/events/:id/approve   { ...edits, verified_url, note }
//   POST /api/desk/events/:id/reject    { note }
//   POST /api/desk/events/:id/edit      { ...edits }
//   POST /api/desk/flyer        enter a flyer or word-of-mouth lead by hand
//   POST /api/desk/run          { source? } fetch now instead of waiting for the timer
// From Hub Rapid Alerts (signed with BRIDGE_SECRET):
//   POST /api/bridge/heads-up   { action: post|pull, alert_id, title, date, start, end, place, counties, topics, descr, org }
//        A heads-up Dan already OK'd in the alerts system (Dan, Dec 7). Shows on the calendar and Today door
//        right away, unless HUB_HEADSUPS = "desk" asks the desk to check it here too.
import { SOURCES, COUNTY_TOWNS } from './sources.js';
import { parseBody, normalize, nyParts, normKey, matchKey, guessTopic } from './parse.js';
import { DESK_PAGE } from './desk-page.js';
import { makeComic, comicRoutes, comicPull } from './comic.js';
import { pulseTick, pulsePublic, pulseDesk, classifiedsPublic, classifiedsDesk } from './news.js';

const TOPICS = ['festive', 'shows', 'family', 'library', 'sports', 'meals', 'faith', 'history', 'seniors', 'veterans', 'civic', 'volunteer'];
const EDITABLE = ['title', 'date', 'end_date', 'start', 'end', 'town', 'county', 'loc', 'descr', 'url', 'free', 'topic', 'verified_url'];
const nowIso = () => new Date().toISOString();
const today = env => env.TODAY || nyParts(Date.now()).date;
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra } });
}
const bad = (msg, status = 400) => json({ error: msg }, status);
// Public read-only feed: any of the listed sites may read it (comma list), else everyone.
const publicHeaders = (env, req) => { const list = String(env.ALLOWED_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean), o = req?.headers?.get('origin'); return { 'access-control-allow-origin': !list.length ? '*' : list.includes(o) ? o : list[0], vary: 'origin', 'cache-control': 'public, max-age=300' }; };

function deskName(req, env) {
  const key = env.DESK_KEY || '';
  if (!key) return { error: bad('The desk key is not set on this Worker yet (wrangler secret put DESK_KEY).', 503) };
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let diff = got.length ^ key.length;
  for (let i = 0; i < Math.max(got.length, key.length); i++) diff |= (got.charCodeAt(i) || 0) ^ (key.charCodeAt(i) || 0);
  if (diff) return { error: bad('Desk key needed.', 401) };
  return { name: (req.headers.get('x-desk-name') || 'desk').slice(0, 40) };
}

// ---------- shapes going out ----------
function toPublic(r, srcName) {
  return {
    id: 'f' + r.id, d: r.date, e: r.end_date || '', t: r.title, k: r.topic, s: r.start, en: r.end,
    town: r.town, county: r.county, loc: r.loc, desc: r.descr, url: r.verified_url || r.url,
    free: r.free === null || r.free === undefined ? null : !!r.free,
    live: r.origin === 'feed' ? 'Feed' : r.origin === 'hub' ? 'Hub heads-up' : 'Desk', src: srcName,
  };
}
const srcName = id => (SOURCES.find(s => s.id === id) || {}).name || (id === 'flyer' ? 'Flyer (checked by the desk)' : id === 'hub-alerts' ? 'Hub heads-up (sent in by the organization, OK\'d by the Hub)' : id);

async function approvedUpcoming(env, county) {
  const t = today(env);
  const q = `SELECT * FROM events WHERE status = 'approved' AND date IS NOT NULL
             AND (CASE WHEN end_date <> '' THEN end_date ELSE date END) >= ?
             ${county ? 'AND county = ?' : ''} ORDER BY date, start, title LIMIT 2000`;
  const st = env.DB.prepare(q);
  return (await (county ? st.bind(t, county) : st.bind(t)).all()).results;
}

function icsEscape(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
function icsFold(line) { const out = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); }
export function toICS(rows, host) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Broome Resources Hub//Community and Live Events//EN', 'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Hub Community & Live Events', 'X-WR-TIMEZONE:America/New_York'];
  const stamp = nowIso().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  for (const r of rows) {
    const d = r.date.replace(/-/g, '');
    L.push('BEGIN:VEVENT', `UID:hub-event-${r.id}@${host}`, `DTSTAMP:${stamp}`);
    if (r.start) {
      L.push(`DTSTART;TZID=America/New_York:${d}T${r.start.replace(':', '')}00`);
      if (r.end) L.push(`DTEND;TZID=America/New_York:${(r.end_date || r.date).replace(/-/g, '')}T${r.end.replace(':', '')}00`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(r.end_date || r.date, 1).replace(/-/g, '')}`);
    }
    L.push(`SUMMARY:${icsEscape(r.title)}`);
    if (r.loc) L.push(`LOCATION:${icsEscape(r.loc)}`);
    if (r.descr) L.push(`DESCRIPTION:${icsEscape(r.descr)}`);
    if (r.verified_url || r.url) L.push(`URL:${r.verified_url || r.url}`);
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(icsFold).join('\r\n') + '\r\n';
}

// ---------- the timer job ----------
async function fetchText(env, url) {
  const f = env.FETCH || fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await f(url, { signal: ctl.signal, headers: { 'user-agent': 'HubEventFeed/1.0 (community events calendar; checks once or twice a day)', accept: 'text/calendar, application/json, application/rss+xml, text/html;q=0.8, */*;q=0.5' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.text();
  } finally { clearTimeout(timer); }
}

const SAME_FIELDS = ['title', 'date', 'end_date', 'start', 'end', 'loc'];
const FIELD_WORDS = { title: 'name', date: 'date', end_date: 'end date', start: 'start time', end: 'end time', loc: 'place' };

export async function runSource(env, source) {
  const at = nowIso(), t = today(env), horizon = addDays(t, Number(env.WINDOW_DAYS || 90));
  const stats = { found: 0, added: 0, updated: 0, dupes: 0 };
  try {
    const body = await fetchText(env, source.url);
    const rows = parseBody(source.kind, body, source.url)
      .filter(r => r.title && r.date && (r.end_date || r.date) >= t && r.date <= horizon)
      .slice(0, Number(env.MAX_PER_SOURCE || 300))
      .map(r => normalize(r, source));
    stats.found = rows.length;
    const seenUids = new Set();
    for (const r of rows) {
      if (!r.uid) r.uid = 'k:' + r.match_key;
      if (seenUids.has(r.uid)) continue;
      seenUids.add(r.uid);
      const old = await env.DB.prepare('SELECT * FROM events WHERE source_id = ? AND uid = ?').bind(source.id, r.uid).first();
      if (old) {
        const diffs = SAME_FIELDS.filter(f => (old[f] || '') !== (r[f] || ''));
        if (!diffs.length) {
          await env.DB.prepare('UPDATE events SET last_seen = ?, missing = 0 WHERE id = ?').bind(at, old.id).run();
          continue;
        }
        // The source changed something. Date-sensitive: an approved event goes back to the desk.
        const note = 'Source changed the ' + diffs.map(f => FIELD_WORDS[f]).join(', ') +
          ' (was: ' + diffs.map(f => old[f] || 'blank').join(' / ') + ')';
        const back = old.status === 'approved' ? 'pending' : old.status;
        await env.DB.prepare(`UPDATE events SET title=?, date=?, end_date=?, start=?, end=?, loc=?, match_key=?, status=?,
            changed=?, last_seen=?, missing=0 WHERE id=?`)
          .bind(r.title, r.date, r.end_date, r.start, r.end, r.loc, r.match_key, back, note, at, old.id).run();
        stats.updated++;
        continue;
      }
      const twin = await env.DB.prepare(`SELECT id, also_from FROM events WHERE match_key = ? AND source_id <> ?
          AND status IN ('pending','approved') LIMIT 1`).bind(r.match_key, source.id).first();
      if (twin) {
        const also = new Set(twin.also_from ? twin.also_from.split(',') : []); also.add(source.id);
        await env.DB.prepare('UPDATE events SET also_from = ? WHERE id = ?').bind([...also].join(','), twin.id).run();
        stats.dupes++;
        continue;
      }
      await env.DB.prepare(`INSERT INTO events (origin, source_id, uid, match_key, title, date, end_date, start, end, town, county, loc,
          descr, url, free, topic, status, first_seen, last_seen) VALUES ('feed',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?,?)`)
        .bind(source.id, r.uid, r.match_key, r.title, r.date, r.end_date, r.start, r.end, r.town, r.county, r.loc,
          r.descr, r.url, r.free, r.topic, at, at).run();
      stats.added++;
    }
    // Gone from the source in the next two weeks: maybe cancelled. Never trust a run that found nothing.
    if (rows.length) {
      const soon = addDays(t, 14);
      await env.DB.prepare(`UPDATE events SET missing = 1,
            status = CASE WHEN status = 'approved' THEN 'pending' ELSE status END,
            changed = CASE WHEN status = 'approved' THEN 'No longer listed on the source. Maybe cancelled or moved.' ELSE changed END
          WHERE source_id = ? AND origin = 'feed' AND status IN ('pending','approved') AND missing = 0
            AND date >= ? AND date <= ? AND last_seen < ?`).bind(source.id, t, soon, at).run();
    }
    await env.DB.prepare('INSERT INTO runs (source_id, at, ok, found, added, updated, dupes) VALUES (?,?,1,?,?,?,?)')
      .bind(source.id, at, stats.found, stats.added, stats.updated, stats.dupes).run();
    return { source: source.id, ok: true, ...stats };
  } catch (e) {
    const msg = String(e && e.message || e).slice(0, 300);
    await env.DB.prepare('INSERT INTO runs (source_id, at, ok, error) VALUES (?,?,0,?)').bind(source.id, at, msg).run();
    return { source: source.id, ok: false, error: msg };
  }
}

export async function expireOld(env) {
  const t = today(env);
  const r = await env.DB.prepare(`UPDATE events SET status = 'expired' WHERE status IN ('pending','approved') AND date IS NOT NULL
      AND (CASE WHEN end_date <> '' THEN end_date ELSE date END) < ?`).bind(t).run();
  await env.DB.prepare('DELETE FROM runs WHERE at < ?').bind(new Date(Date.now() - 60 * 864e5).toISOString()).run();
  return r.meta.changes;
}

export async function runAll(env, only) {
  const list = SOURCES.filter(s => s.kind !== 'leads' && (only ? s.id === only : s.on));
  const results = [];
  for (const s of list) results.push(await runSource(env, s)); // one at a time: polite to small library sites
  const expired = await expireOld(env);
  return { results, expired };
}

// ---------- desk actions ----------
function cleanEdits(b) {
  const e = {};
  for (const f of EDITABLE) if (b[f] !== undefined) e[f] = b[f] === null ? null : (f === 'free' ? (b[f] === '' ? null : (b[f] ? 1 : 0)) : String(b[f]).trim());
  if (e.title !== undefined) e.title = e.title.slice(0, 160);
  if (e.descr !== undefined) e.descr = e.descr.slice(0, 1200);
  return e;
}
function checkEvent(r, t) {
  const errs = [];
  if (!r.title) errs.push('Needs a name.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) errs.push('Needs a date (YYYY-MM-DD).');
  else if ((r.end_date || r.date) < t) errs.push('That date has already passed.');
  if (r.end_date && !/^\d{4}-\d{2}-\d{2}$/.test(r.end_date)) errs.push('End date must be YYYY-MM-DD.');
  if (r.start && !/^\d{2}:\d{2}$/.test(r.start)) errs.push('Start time must be HH:MM (24-hour).');
  if (r.end && !/^\d{2}:\d{2}$/.test(r.end)) errs.push('End time must be HH:MM (24-hour).');
  if (!COUNTY_TOWNS[r.county]) errs.push('County must be broome, tioga or jefferson.');
  if (r.topic && !TOPICS.includes(r.topic)) errs.push('Unknown topic.');
  for (const u of [r.url, r.verified_url]) if (u && !/^https:\/\//i.test(u)) errs.push('Links must start with https://');
  return errs;
}
async function applyEdits(env, id, edits) {
  if (!Object.keys(edits).length) return;
  const row = await env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(id).first();
  const merged = { ...row, ...edits };
  const keys = Object.keys(edits);
  await env.DB.prepare(`UPDATE events SET ${keys.map(k => `${k} = ?`).join(', ')}, match_key = ? WHERE id = ?`)
    .bind(...keys.map(k => edits[k]), matchKey(merged), id).run();
}

async function desk(req, env, url) {
  const who = deskName(req, env); if (who.error) return who.error;
  const t = today(env);
  const p = url.pathname;
  if (req.method === 'GET' && p === '/api/desk/queue') {
    const status = url.searchParams.get('status') || 'pending';
    const source = url.searchParams.get('source');
    const where = [], args = [];
    if (status !== 'all') { where.push('status = ?'); args.push(status); }
    if (source) { where.push('source_id = ?'); args.push(source); }
    const rows = (await env.DB.prepare(`SELECT * FROM events ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY (date IS NULL) DESC, changed <> '' DESC, date, start LIMIT 500`).bind(...args).all()).results;
    return json({ today: t, events: rows.map(r => ({ ...r, source_name: srcName(r.source_id) })) });
  }
  if (req.method === 'GET' && p === '/api/desk/sources') {
    const out = [];
    for (const s of SOURCES) {
      const last = await env.DB.prepare('SELECT * FROM runs WHERE source_id = ? ORDER BY id DESC LIMIT 1').bind(s.id).first();
      const pend = await env.DB.prepare(`SELECT COUNT(*) n FROM events WHERE source_id = ? AND status = 'pending'`).bind(s.id).first();
      out.push({ ...s, last_run: last, pending: pend ? pend.n : 0 });
    }
    return json({ sources: out });
  }
  if (req.method !== 'POST') return bad('Not found.', 404);
  let b; try { b = await req.json(); } catch { return bad('Send JSON.'); }

  if (p === '/api/desk/run') {
    if (b.source && !SOURCES.some(s => s.id === b.source && s.kind !== 'leads')) return bad('No fetchable source with that id.');
    return json(await runAll(env, b.source || null));
  }

  if (p === '/api/desk/flyer') {
    const county = String(b.county || '').toLowerCase();
    const r = {
      title: String(b.title || '').trim().slice(0, 160), date: String(b.date || '').trim() || null,
      end_date: String(b.end_date || '').trim(), start: String(b.start || '').trim(), end: String(b.end || '').trim(),
      town: String(b.town || '').trim(), county, loc: String(b.loc || '').trim().slice(0, 200),
      descr: String(b.descr || '').trim().slice(0, 1200), url: String(b.url || '').trim(),
      free: b.free === undefined || b.free === '' || b.free === null ? null : (b.free ? 1 : 0),
    };
    r.topic = TOPICS.includes(b.topic) ? b.topic : guessTopic({ title: r.title, desc: r.descr, cats: [] }, '');
    if (!r.title) return bad('A flyer lead needs at least a name.');
    if (!COUNTY_TOWNS[county]) return bad('County must be broome, tioga or jefferson.');
    if (r.date && !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return bad('Date must be YYYY-MM-DD, or leave it blank.');
    if (r.url && !/^https:\/\//i.test(r.url)) return bad('Links must start with https://');
    r.match_key = matchKey(r);
    const twin = r.date ? await env.DB.prepare(`SELECT id, title, status, source_id FROM events WHERE match_key = ? AND status IN ('pending','approved') LIMIT 1`).bind(r.match_key).first() : null;
    const note = [b.seen_where && 'Seen: ' + String(b.seen_where).slice(0, 200), 'Entered by: ' + String(b.sent_by || who.name).slice(0, 80)].filter(Boolean).join(' · ');
    const at = nowIso();
    const res = await env.DB.prepare(`INSERT INTO events (origin, source_id, uid, match_key, title, date, end_date, start, end, town, county, loc,
        descr, url, free, topic, status, is_lead, lead_note, first_seen, last_seen)
        VALUES ('flyer','flyer','',?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',1,?,?,?)`)
      .bind(r.match_key, r.title, r.date, r.end_date, r.start, r.end, r.town, county, r.loc, r.descr, r.url, r.free, r.topic, note, at, at).run();
    return json({ id: res.meta.last_row_id, status: 'pending', is_lead: true,
      possible_duplicate: twin ? { id: twin.id, title: twin.title, status: twin.status, source: srcName(twin.source_id) } : null }, 201);
  }

  const m = p.match(/^\/api\/desk\/events\/(\d+)\/(approve|reject|edit)$/);
  if (!m) return bad('Not found.', 404);
  const id = +m[1];
  const row = await env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(id).first();
  if (!row) return bad('No event with that id.', 404);
  const edits = cleanEdits(b);
  const merged = { ...row, ...edits };
  const errs = checkEvent(merged, t);

  if (m[2] === 'edit') {
    const fieldErrs = errs.filter(e => !/already passed|Needs a date/.test(e) || edits.date !== undefined);
    if (fieldErrs.length) return bad(fieldErrs.join(' '));
    await applyEdits(env, id, edits);
    return json({ ok: true });
  }
  if (m[2] === 'reject') {
    await env.DB.prepare(`UPDATE events SET status = 'rejected', review_note = ?, reviewed_by = ?, reviewed_at = ?, changed = '' WHERE id = ?`)
      .bind(String(b.note || '').slice(0, 300), who.name, nowIso(), id).run();
    return json({ ok: true, status: 'rejected' });
  }
  // approve
  if (row.status === 'expired') return bad('That event has already passed.');
  // Source-Website Rule: a flyer or lead is checked against the organization's own page before it goes up.
  if (row.is_lead && !merged.verified_url) errs.push('This is a lead: add the organization\'s own web page you checked it against (verified_url).');
  if (errs.length) return bad(errs.join(' '));
  await applyEdits(env, id, edits);
  await env.DB.prepare(`UPDATE events SET status = 'approved', changed = '', missing = 0, review_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`)
    .bind(String(b.note || '').slice(0, 300), who.name, nowIso(), id).run();
  return json({ ok: true, status: 'approved' });
}


// ---------- heads-ups from Hub Rapid Alerts ----------
const enc = new TextEncoder();
async function bridgeOk(req, env, raw) {
  const ts = req.headers.get('x-brh-ts') || '', sig = req.headers.get('x-brh-sig') || '';
  if (!env.BRIDGE_SECRET || !ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(env.BRIDGE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(ts + '|' + raw)))));
  if (want.length !== sig.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return d === 0;
}
// Food heads-ups sit with meals; everything else is civic news.
const HUB_TOPIC = t => (t || []).includes('food') ? 'meals' : 'civic';
async function headsUp(req, env) {
  const raw = await req.text();
  if (!(await bridgeOk(req, env, raw))) return bad('Bad signature.', 401);
  let b; try { b = JSON.parse(raw); } catch { return bad('Send JSON.'); }
  const id = Number(b.alert_id);
  if (!id) return bad('alert_id needed.');
  const counties = (Array.isArray(b.counties) ? b.counties : []).map(c => String(c).toLowerCase()).filter(c => COUNTY_TOWNS[c]);
  const at = nowIso();
  if (b.action === 'pull') {
    const r = await env.DB.prepare(`UPDATE events SET status = 'rejected', review_note = 'Pulled by the Hub (called off)', reviewed_at = ? WHERE source_id = 'hub-alerts' AND uid LIKE ?`)
      .bind(at, 'a' + id + '-%').run();
    return json({ ok: true, pulled: r.meta.changes });
  }
  const r = {
    title: String(b.title || '').trim().slice(0, 160), date: String(b.date || ''), end_date: '', start: String(b.start || ''), end: String(b.end || ''),
    loc: String(b.place || '').slice(0, 200), descr: String(b.descr || '').slice(0, 1200), url: '', free: 1, topic: HUB_TOPIC(b.topics),
  };
  const status = env.HUB_HEADSUPS === 'desk' ? 'pending' : 'approved';
  const ids = [];
  for (const county of counties) {
    const town = (COUNTY_TOWNS[county] || []).find(tw => (r.loc + ' ' + r.descr).toLowerCase().includes(tw.toLowerCase())) || '';
    const row = { ...r, county, town };
    const errs = checkEvent(row, today(env));
    if (errs.length) return bad(errs.join(' '));
    const uid = 'a' + id + '-' + county, mk = matchKey(row);
    const note = 'From Hub Rapid Alerts #' + id + (b.org ? ', sent in by ' + String(b.org).slice(0, 80) : '');
    const old = await env.DB.prepare(`SELECT id FROM events WHERE source_id = 'hub-alerts' AND uid = ?`).bind(uid).first();
    if (old) {
      await env.DB.prepare(`UPDATE events SET title=?, date=?, start=?, end=?, town=?, loc=?, descr=?, topic=?, match_key=?, status=?, last_seen=? WHERE id=?`)
        .bind(row.title, row.date, row.start, row.end, town, row.loc, row.descr, row.topic, mk, status, at, old.id).run();
      ids.push(old.id); continue;
    }
    const res = await env.DB.prepare(`INSERT INTO events (origin, source_id, uid, match_key, title, date, end_date, start, end, town, county, loc,
        descr, url, free, topic, status, lead_note, reviewed_by, reviewed_at, first_seen, last_seen)
        VALUES ('hub','hub-alerts',?,?,?,?,'',?,?,?,?,?,?,'',NULL,?,?,?,?,?,?,?)`)
      .bind(uid, mk, row.title, row.date, row.start, row.end, town, county, row.loc, row.descr, row.topic, status, note,
        status === 'approved' ? 'Hub Alerts (' + String(b.reviewed_by || 'reviewer').slice(0, 40) + ')' : '', status === 'approved' ? at : '', at, at).run();
    ids.push(res.meta.last_row_id);
    // The same thing already on the calendar from a feed or a flyer: note it so the desk can merge.
    const twin = await env.DB.prepare(`SELECT id FROM events WHERE match_key = ? AND source_id <> 'hub-alerts' AND status IN ('pending','approved') LIMIT 1`).bind(mk).first();
    if (twin) await env.DB.prepare(`UPDATE events SET changed = ? WHERE id = ?`).bind('Same as Hub heads-up #' + id + ' (event ' + res.meta.last_row_id + '). Keep one.', twin.id).run();
  }
  return json({ ok: true, posted: ids.length, ids, status });
}

export async function tick(env, ms) {
  const { time } = nyParts(ms);
  const [h, m] = time.split(':').map(Number);
  const out = {};
  if ((h === 5 || h === 16) && m >= 15 && m < 30) out.events = await runAll(env, null);
  if (h === 5 && m >= 30 && m < 45) out.comic = await makeComic(env, ms); // before the 6 AM edition
  out.pulse = await pulseTick(env, ms);
  return out;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...publicHeaders(env, req), 'access-control-allow-methods': 'GET' } });
      if (req.method === 'GET' && p === '/api/events') {
        const county = (url.searchParams.get('county') || '').toLowerCase();
        if (county && !COUNTY_TOWNS[county]) return bad('Unknown county.');
        const rows = await approvedUpcoming(env, county);
        return json({ updated: nowIso(), events: rows.map(r => toPublic(r, srcName(r.source_id))) }, 200, publicHeaders(env, req));
      }
      if (req.method === 'GET' && p === '/events.ics') {
        const county = (url.searchParams.get('county') || '').toLowerCase();
        const rows = await approvedUpcoming(env, COUNTY_TOWNS[county] ? county : '');
        return new Response(toICS(rows, url.hostname), { headers: { 'content-type': 'text/calendar; charset=utf-8', ...publicHeaders(env, req) } });
      }
      if (req.method === 'GET' && (p === '/desk' || p === '/desk/')) {
        return new Response(DESK_PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
      }
      if (req.method === 'GET' && p === '/api/pulse') return await pulsePublic(env, url, publicHeaders(env, req));
      if (req.method === 'GET' && (p === '/api/comic' || p === '/comic.svg')) return await comicRoutes(req, env, url, publicHeaders(env, req));
      if (req.method === 'POST' && p === '/api/desk/comic/pull') { const who = deskName(req, env); if (who.error) return who.error; return json(await comicPull(env)); }
      if (req.method === 'GET' && p === '/api/classifieds') return await classifiedsPublic(env, url, publicHeaders(env, req));
      if (p.startsWith('/api/desk/news') || p === '/api/desk/pulse/run' || p.startsWith('/api/desk/classifieds')) {
        const who = deskName(req, env); if (who.error) return who.error;
        return (await pulseDesk(req, env, url, json, bad)) || (await classifiedsDesk(req, env, url, json, bad, who)) || bad('Not found.', 404);
      }
      if (p.startsWith('/api/desk/')) return await desk(req, env, url);
      if (req.method === 'POST' && p === '/api/bridge/heads-up') return await headsUp(req, env);
      return bad('Not found.', 404);
    } catch (e) {
      return bad('Something went wrong: ' + String(e && e.message || e).slice(0, 200), 500);
    }
  },
  // One cron, every 15 minutes ("*/15 * * * *"). Everything is timed in New York hours,
  // so daylight time never moves it: events at about 5:15 AM and 4:15 PM, Pulse editions at
  // 6 AM, noon and 5 PM, weather alerts every 15 minutes.
  async scheduled(event, env, ctx) {
    const job = tick(env, event && event.scheduledTime || Date.now());
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  },
};
