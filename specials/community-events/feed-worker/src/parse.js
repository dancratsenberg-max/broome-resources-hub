// Parsers: turn a source's raw text into plain event rows.
// Every parser returns rows shaped like:
//   { uid, title, date:'YYYY-MM-DD'|null, end_date, start:'HH:MM'|'', end:'HH:MM'|'',
//     loc, town, desc, url, cost, cats:[] }
// normalize() then fills town/county/topic/free and the dedupe keys.
import { COUNTY_TOWNS } from './sources.js';

const TZ = 'America/New_York';

// ---------- small helpers ----------
export function decodeEntities(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"').replace(/&ndash;/g, '-').replace(/&mdash;/g, '-').replace(/&hellip;/g, '...');
}
export function stripTags(s) {
  return decodeEntities(String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

// Local wall-clock date and time in New York for a UTC instant.
export function nyParts(ms) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
// "2026-12-07T19:00:00-05:00", "2026-12-07T19:00", "2026-12-07 19:00:00", "2026-12-07"
export function isoToLocal(s) {
  if (!s) return { date: null, time: '' };
  s = String(s).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/);
  if (!m) { const t = Date.parse(s); return isNaN(t) ? { date: null, time: '' } : nyParts(t); }
  if (!m[2]) return { date: m[1], time: '' };
  if (m[4]) { const p = nyParts(Date.parse(`${m[1]}T${m[2]}:${m[3]}:00${m[4] === 'Z' ? 'Z' : m[4].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2')}`)); return p; }
  return { date: m[1], time: `${m[2]}:${m[3]}` };
}

// ---------- iCalendar ----------
function icalUnescape(v) { return v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1'); }
function icalTime(prop) {
  // prop = { params:{TZID, VALUE}, value }
  if (!prop) return { date: null, time: '' };
  const v = prop.value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return { date: null, time: '' };
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  if (!m[4] || prop.params.VALUE === 'DATE') return { date, time: '', allDay: true };
  if (m[7] === 'Z') return nyParts(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  // TZID given, or floating time. Our sources are all New York; other zones are converted.
  const tz = prop.params.TZID;
  if (tz && tz !== TZ) {
    try {
      const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
      const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' });
      const off = (f.formatToParts(new Date(guess)).find(x => x.type === 'timeZoneName') || {}).value || 'GMT';
      const om = off.match(/GMT([+-])(\d{2}):?(\d{2})?/);
      const offMin = om ? (om[1] === '-' ? -1 : 1) * (+om[2] * 60 + +(om[3] || 0)) : 0;
      return nyParts(guess - offMin * 60000);
    } catch { /* fall through */ }
  }
  return { date, time: `${m[4]}:${m[5]}` };
}
export function parseICal(text) {
  const lines = String(text).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const [name, ...ps] = line.slice(0, i).split(';');
    const params = Object.fromEntries(ps.map(p => { const [k, v = ''] = p.split('='); return [k.toUpperCase(), v.replace(/^"|"$/g, '')]; }));
    cur[name.toUpperCase()] = { params, value: line.slice(i + 1) };
  }
  return out.filter(e => (e.STATUS?.value || '').toUpperCase() !== 'CANCELLED').map(e => {
    const s = icalTime(e.DTSTART), en = icalTime(e.DTEND);
    let endDate = en.date;
    if (en.allDay && endDate && endDate > s.date) { // all-day DTEND is exclusive
      const d = new Date(endDate + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); endDate = d.toISOString().slice(0, 10);
    }
    return {
      // A changed single date of a repeating event shares the UID, so the RECURRENCE-ID keeps them apart.
      uid: e.UID ? e.UID.value + (e['RECURRENCE-ID'] ? '#' + e['RECURRENCE-ID'].value : '') : '',
      rrule: e.RRULE ? e.RRULE.value : '',
      title: icalUnescape(e.SUMMARY?.value || '').trim(),
      date: s.date, end_date: endDate && endDate !== s.date ? endDate : '',
      start: s.time, end: en.date === s.date ? en.time : '',
      loc: icalUnescape(e.LOCATION?.value || '').trim(),
      desc: icalUnescape(e.DESCRIPTION?.value || '').trim(),
      url: (e.URL?.value || '').trim(),
      cost: '', cats: (e.CATEGORIES?.value || '').split(',').map(x => icalUnescape(x).trim()).filter(Boolean),
    };
  });
}

// ---------- The Events Calendar (WordPress) REST ----------
export function parseTEC(text) {
  const j = typeof text === 'string' ? JSON.parse(text) : text;
  return (j.events || []).filter(e => e.status === 'publish' || !e.status).map(e => {
    const s = isoToLocal(e.start_date), en = isoToLocal(e.end_date);
    const v = e.venue && !Array.isArray(e.venue) ? e.venue : null;
    const loc = v ? [decodeEntities(v.venue), v.address, v.city].filter(Boolean).join(', ') : '';
    return {
      uid: e.global_id || String(e.id),
      title: decodeEntities(e.title || '').trim(),
      date: s.date, end_date: en.date && en.date !== s.date ? en.date : '',
      start: e.all_day ? '' : s.time, end: e.all_day || en.date !== s.date ? '' : en.time,
      loc, town: v?.city || '',
      desc: stripTags(e.description || e.excerpt || ''),
      url: e.url || '', cost: String(e.cost || ''),
      cats: (e.categories || []).map(c => decodeEntities(c.name)),
    };
  });
}

// ---------- RSS (only items that carry an event date) ----------
function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  if (!m) return '';
  return m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim();
}
export function parseRSS(text) {
  const items = String(text).match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.map(it => {
    const startRaw = tag(it, 'ev:startdate') || tag(it, 'event:startdate') || tag(it, 'xCal:dtstart') || tag(it, 'startdate');
    const endRaw = tag(it, 'ev:enddate') || tag(it, 'event:enddate') || tag(it, 'xCal:dtend') || tag(it, 'enddate');
    const s = isoToLocal(startRaw), en = isoToLocal(endRaw);
    return {
      uid: tag(it, 'guid') || tag(it, 'link'),
      title: stripTags(tag(it, 'title')),
      date: s.date, end_date: en.date && en.date !== s.date ? en.date : '',
      start: s.time, end: en.date === s.date ? en.time : '',
      loc: stripTags(tag(it, 'ev:location') || tag(it, 'event:location') || tag(it, 'xCal:location')),
      desc: stripTags(tag(it, 'description')),
      url: tag(it, 'link'), cost: '', cats: [],
    };
  });
}

// ---------- schema.org Event inside JSON-LD ----------
export function parseJSONLD(html, baseUrl = '') {
  const blocks = String(html).match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  const found = [];
  const walk = n => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const t = [].concat(n['@type'] || []);
    if (t.some(x => /Event$/.test(x))) found.push(n);
    if (n['@graph']) walk(n['@graph']);
  };
  for (const b of blocks) {
    try { walk(JSON.parse(b.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, ''))); } catch { /* bad block: skip */ }
  }
  return found.filter(e => !/Cancelled/i.test(e.eventStatus || '')).map(e => {
    const s = isoToLocal(e.startDate), en = isoToLocal(e.endDate);
    const L = [].concat(e.location || [])[0] || {};
    const A = typeof L.address === 'object' ? L.address : {};
    const loc = [L.name, typeof L.address === 'string' ? L.address : A.streetAddress, A.addressLocality].filter(Boolean).map(decodeEntities).join(', ');
    let url = e.url || '';
    try { if (url && baseUrl) url = new URL(url, baseUrl).href; } catch { /* keep */ }
    const offer = [].concat(e.offers || [])[0] || {};
    return {
      uid: e['@id'] || url || '',
      title: decodeEntities(e.name || '').trim(),
      date: s.date, end_date: en.date && en.date !== s.date ? en.date : '',
      start: s.time, end: en.date === s.date ? en.time : '',
      loc, town: A.addressLocality || '',
      desc: stripTags(e.description || ''), url,
      cost: offer.price !== undefined ? String(offer.price) : (e.isAccessibleForFree ? 'free' : ''), cats: [],
    };
  });
}

export function parseBody(kind, body, baseUrl) {
  if (kind === 'ical') return parseICal(body);
  if (kind === 'tec') return parseTEC(body);
  if (kind === 'rss') return parseRSS(body);
  if (kind === 'jsonld') return parseJSONLD(body, baseUrl);
  throw new Error('unknown source kind: ' + kind);
}

// ---------- normalize, topic, dedupe ----------
// Topic keys match the special's topic rail.
const TOPIC_WORDS = [
  ['veterans', /\bveteran|\bvfw\b|american legion|memorial day|military/i],
  ['meals', /\bdinner\b|\bbreakfast\b|\blunch\b|\bsupper\b|community meal|pancake|soup kitchen|\bfeast\b|food pantry|free meal/i],
  ['faith', /\bchurch\b|\bworship\b|\bmass\b|\bcarol service|\bsynagogue\b|\bmosque\b|\bvespers\b|\bbible\b/i],
  ['sports', /basketball|hockey|football|soccer|baseball|softball|wrestling|\bgame vs\b|\bvs\.?\b|black bears|rumble ponies|5k|\brace\b|tournament/i],
  ['seniors', /\bseniors?\b|older adults|\b55\+|\b60\+|medicare/i],
  ['civic', /board of trustees|board meeting|town board|city council|legislature|public hearing|open meeting|budget hearing/i],
  ['volunteer', /volunteer|food drive|toy drive|coat drive|blood drive|clean-?up/i],
  ['history', /museum|historical|history|heritage|antique/i],
  ['festive', /christmas|holiday|santa|tree lighting|hanukkah|chanukah|kwanzaa|new year|polar express|winterfest|festival of lights|parade/i],
  ['shows', /concert|theat(er|re)|\bplay\b|musical|orchestra|symphony|band\b|comedy|film|movie|screening|recital|dance performance|open mic/i],
  ['family', /\bkids?\b|children|family|toddler|baby|babies|story ?(time|hour)|teen|tween|lego|craft|ages \d/i],
];
export function guessTopic(row, fallback = '') {
  const hay = `${row.title} ${(row.cats || []).join(' ')} ${row.desc.slice(0, 300)}`;
  for (const [k, re] of TOPIC_WORDS) if (re.test(hay)) return k;
  return fallback || 'shows';
}
export function isFree(cost, desc = '') {
  const c = String(cost || '').trim().toLowerCase();
  if (c === 'free' || c === '0' || c === '$0' || c === '0.00' || /^free\b/.test(c)) return 1;
  if (/\$\s?\d/.test(c) && !/^\$?0(\.00)?$/.test(c)) return 0;
  if (/\bfree\b|no cost|no charge|at no cost/i.test(desc)) return 1;
  return null; // unknown: page shows nothing rather than guess
}
export function findTown(text, county) {
  const lists = county ? [COUNTY_TOWNS[county] || []] : Object.values(COUNTY_TOWNS);
  for (const list of lists) for (const t of [...list].sort((a, b) => b.length - a.length)) {
    if (new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)) return t;
  }
  return '';
}
export function normKey(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/\b(the|a|an|at|of|in|with)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}
// Same event seen twice (two sources, or a feed and a flyer): same day, same place-town, same core title.
export function matchKey(row) {
  return `${row.date || 'nodate'}|${normKey(row.town)}|${normKey(row.title).split(' ').slice(0, 6).join(' ')}`;
}

export function normalize(row, source) {
  const town = findTown(`${row.town || ''} ${row.loc || ''}`, source.county) || findTown(row.loc || '', null) || source.town || '';
  const desc = clip((row.desc || '').replace(/\s+/g, ' ').trim(), 600);
  const out = {
    source_id: source.id,
    uid: row.uid ? String(row.uid).slice(0, 300) : '',
    title: clip((row.title || '').replace(/\s+/g, ' ').trim(), 160),
    date: row.date || null, end_date: row.end_date || '',
    start: row.start || '', end: row.end || '',
    town, county: source.county || '',
    loc: clip(row.loc && row.loc !== 'NY' ? row.loc : (source.name || ''), 200),
    descr: desc, url: row.url || source.home || source.url || '',
    free: isFree(row.cost, desc),
    topic: guessTopic({ ...row, desc }, source.topic),
  };
  // At a library, kids' and show-type programs stay under "Library"; holiday, civic, meals etc. still move.
  if (source.topic === 'library' && ['family', 'shows', 'history'].includes(out.topic)) out.topic = 'library';
  out.match_key = matchKey(out);
  return out;
}
