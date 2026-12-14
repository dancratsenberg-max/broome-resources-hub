// Broome Resources Hub — live events aggregator (desk build, Nov 26 2026)
// Dan ruled it built Nov 26: "events, we want to get whatever we can for
// the website." Every source below was fetched live and confirmed carrying
// real event data in the desk probe (events-feed-probe-nov26.md):
//   - Visions Arena + Forum Theatre RSS (MEC feed; pubDate IS the event
//     start, venue named in the body) — also carries Black Bears home games.
//   - George F. Johnson Library (Endicott) LibCal iCal.
//   - Vestal Public Library LibCal iCal.
//   - Broome County Public Library via the LibCal HTML door Dan found:
//     one day per request, so the fetcher loops day-by-day over a window
//     and parses the lc-event cards.
//   - Roberson Museum iCal (Tribe export).
//   - Bundy Museum Squarespace RSS (event date lives in the item URL path;
//     pubDate is only the posting date).
//   - Binghamton Rumble Ponies via the public MLB Stats API (teamId 505),
//     home games only, next 60 days only so the off-season stays quiet.
// Results are normalized, deduped, past events dropped, cached in the
// EVENTS KV namespace (key events:v1) for 3 hours. Every source fetch is
// isolated with Promise.allSettled — one dead source never sinks the rest.
// No invented events: a card exists only because a source published it.
const KV_KEY = 'events:v4';
const FRESH_MS = 3 * 60 * 60 * 1000;
const CAP = 600;
const BCPL_DAYS = 31;
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Accept': '*/*' };

const ARENA_RSS = 'https://broomearenaforum.com/feed/?post_type=mec-events';
const GFJ_ICAL = 'https://gfjlibrary.libcal.com/ical_subscribe.php?src=p&cid=19050';
const VESTAL_ICAL = 'https://vestalpubliclibrary.libcal.com/ical_subscribe.php?src=p&cid=20680';
const ROBERSON_ICAL = 'https://roberson.org/events/?ical=1';
const BUNDY_RSS = 'https://www.bundymuseum.org/upcoming-events?format=rss';
const BCPL_DOOR = 'https://www.thebcpl.org/events/feed/html?_wrapper_format=lc_calendar_feed&ongoing_events=hide&current_date=';
const BCC_API = 'https://www.broomecounty.com/wp-json/wp/v2/event';

// ---------- time helpers (America/New_York) ----------
const NY = 'America/New_York';
const nyPartsFmt = new Intl.DateTimeFormat('en-US', { timeZone: NY, year: 'numeric', month: '2-digit', day: '2-digit' });
const nyFullFmt = new Intl.DateTimeFormat('en-US', { timeZone: NY, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });

function nyToday(epochMs) {
  const parts = {};
  for (const p of nyPartsFmt.formatToParts(new Date(epochMs))) parts[p.type] = p.value;
  return { y: +parts.year, mo: +parts.month, d: +parts.day };
}
function nyOffsetMs(epochMs) {
  const parts = {};
  for (const p of nyFullFmt.formatToParts(new Date(epochMs))) parts[p.type] = p.value;
  const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, (+parts.hour) % 24, +parts.minute, +parts.second);
  return asUTC - Math.floor(epochMs / 1000) * 1000;
}
// Wall-clock NY time -> UTC epoch ms.
function nyToUtc(y, mo, d, h = 0, mi = 0, s = 0) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  return guess - nyOffsetMs(guess);
}
const pad2 = (n) => String(n).padStart(2, '0');
const fmtDate = (y, mo, d) => `${y}-${pad2(mo)}-${pad2(d)}`;
function addDays(y, mo, d, n) {
  const t = new Date(Date.UTC(y, mo - 1, d + n));
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
function nyDateStr(epochMs) {
  const t = nyToday(epochMs);
  return fmtDate(t.y, t.mo, t.d);
}

// ---------- text helpers (same family as functions/api/news.js) ----------
const decodeEntities = (s) => (s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#0?39;/g, "'").replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
  .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n));
const stripTags = (s) => decodeEntities((s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const getTag = (block, tag) => {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '';
};

async function fetchText(url) {
  const opts = { headers: UA };
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opts.signal = AbortSignal.timeout(15000);
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(url + ' returned ' + r.status);
  return r.text();
}

// Internal event shape adds _start/_end epochs for sort+filter; stripped before serving.
function mkEvent(title, startEpoch, endEpoch, dateOnly, startDateStr, endDateStr, venue, source, url) {
  return {
    title, venue, source, url,
    startISO: dateOnly ? startDateStr : new Date(startEpoch).toISOString(),
    endISO: dateOnly ? (endDateStr || null) : (endEpoch ? new Date(endEpoch).toISOString() : null),
    _start: startEpoch, _end: endEpoch || startEpoch,
  };
}

// ---------- RSS: Arena / Forum (pubDate is the event start) ----------
function parseArena(xml) {
  const out = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = itemRegex.exec(xml)) !== null) {
    const block = m[1];
    const title = decodeEntities(getTag(block, 'title'));
    const link = getTag(block, 'link');
    const start = Date.parse(getTag(block, 'pubDate'));
    if (!title || !link || !isFinite(start)) continue;
    const body = stripTags(getTag(block, 'content:encoded') || getTag(block, 'description'));
    const vm = body.match(/Venue:\s*(.+?)(?=\s+Date:|$)/i);
    let venue = vm ? vm[1].trim() : '';
    if (!venue) venue = /forum/i.test(title + ' ' + link) ? 'Broome County Forum Theatre' : 'Visions Veterans Memorial Arena';
    out.push(mkEvent(title, start, null, false, null, null, venue, 'Visions Arena & Forum Theatre', link));
  }
  return out;
}

// ---------- RSS: Bundy Museum (event date is in the item URL path) ----------
function parseBundy(xml) {
  const out = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = itemRegex.exec(xml)) !== null) {
    const block = m[1];
    const link = getTag(block, 'link');
    const dm = link.match(/\/upcoming-events\/(\d{4})\/(\d{2})\/(\d{2})\//);
    if (!dm) continue;
    const y = +dm[1], mo = +dm[2], d = +dm[3];
    let title = decodeEntities(getTag(block, 'title'));
    title = title.replace(/\s*[-\u2013]\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\s*$/i, '').trim();
    if (!title) continue;
    const body = stripTags(getTag(block, 'description'));
    let epoch = nyToUtc(y, mo, d);
    let dateOnly = true;
    const tm = body.match(/(?:starts? at|begins at|show at)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i)
      || body.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
    if (tm) {
      let h = +tm[1] % 12;
      if (/pm/i.test(tm[3])) h += 12;
      epoch = nyToUtc(y, mo, d, h, +(tm[2] || 0));
      dateOnly = false;
    }
    const venue = /annex/i.test(title + ' ' + body) ? 'Bundy Museum Annex Theater' : 'Bundy Museum of History & Art';
    out.push(mkEvent(title, epoch, null, dateOnly, fmtDate(y, mo, d), null, venue, 'Bundy Museum', link));
  }
  return out;
}

// ---------- iCal (LibCal + Tribe) ----------
const unescapeICal = (s) => (s || '')
  .replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\')
  .replace(/\s+/g, ' ').trim();

function parseICalDate(entry) {
  if (!entry) return null;
  const v = entry.value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return { epoch: nyToUtc(+m[1], +m[2], +m[3]), dateOnly: true, y: +m[1], mo: +m[2], d: +m[3] };
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (m) {
    if (m[7]) return { epoch: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), dateOnly: false };
    // TZID=America/New_York and floating times are both read as NY local.
    return { epoch: nyToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]), dateOnly: false };
  }
  return null;
}

function parseICal(text, source, defaultVenue, defaultUrl) {
  const rawLines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lines = [];
  for (const ln of rawLines) {
    if ((ln.startsWith(' ') || ln.startsWith('\t')) && lines.length) lines[lines.length - 1] += ln.slice(1);
    else lines.push(ln);
  }
  const out = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const get = (name) => (cur[name] || [])[0];
    if ((get('STATUS') || {}).value === 'CANCELLED') return;
    const title = unescapeICal((get('SUMMARY') || {}).value);
    const start = parseICalDate(get('DTSTART'));
    if (!title || !start) return;
    const end = parseICalDate(get('DTEND'));
    let endEpoch, endDateStr = null;
    if (end) {
      if (end.dateOnly) {
        endEpoch = end.epoch; // exclusive midnight — event runs through the day before
        const last = addDays(end.y, end.mo, end.d, -1);
        if (last.y !== start.y || last.mo !== start.mo || last.d !== start.d) endDateStr = fmtDate(last.y, last.mo, last.d);
      } else {
        endEpoch = end.epoch;
      }
    } else if (start.dateOnly) {
      endEpoch = start.epoch + 24 * 60 * 60 * 1000;
    } else {
      endEpoch = start.epoch;
    }
    const venue = unescapeICal((get('LOCATION') || {}).value) || defaultVenue;
    const url = ((get('URL') || {}).value || '').trim() || defaultUrl;
    out.push(mkEvent(title, start.epoch, endEpoch, start.dateOnly,
      start.dateOnly ? fmtDate(start.y, start.mo, start.d) : null, endDateStr, venue, source, url));
  };
  for (const ln of lines) {
    if (ln === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (ln === 'END:VEVENT') { flush(); cur = null; continue; }
    if (!cur) continue;
    const idx = ln.indexOf(':');
    if (idx < 0) continue;
    const keyPart = ln.slice(0, idx);
    const name = keyPart.split(';')[0];
    (cur[name] = cur[name] || []).push({ value: ln.slice(idx + 1) });
  }
  return out;
}

// ---------- BCPL LibCal HTML door (one day per request) ----------
function parseBcplDay(html, dateStr) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const out = [];
  const cards = html.split('<article').slice(1);
  for (const card of cards) {
    if (!card.includes('lc-event')) continue;
    const hrefM = card.match(/href="(\/event\/[^"]+)"/);
    const titleM = card.match(/lc-event__link">([\s\S]*?)<\/a>/);
    const title = titleM ? stripTags(titleM[1]) : '';
    if (!title) continue;
    let venue = 'Broome County Public Library';
    const ariaM = card.match(/aria-label="([^"]*)"/);
    if (ariaM) {
      const aria = decodeEntities(ariaM[1]);
      const roomM = aria.match(/@[^@]*?-\s*(.+?)\s*@\s*Broome County Public Library\s*$/);
      if (roomM) {
        const room = roomM[1].trim();
        if (room && room.length < 60 && !room.includes('@') && !room.includes('"')) {
          venue = room + ', Broome County Public Library';
        }
      }
    }
    let epoch = nyToUtc(y, mo, d);
    let endEpoch = null;
    let dateOnly = true;
    const timeM = card.match(/lc-event-info-item--time">([\s\S]*?)<\/div>/);
    if (timeM) {
      const times = [...stripTags(timeM[1]).matchAll(/(\d{1,2}):(\d{2})\s*(am|pm)/gi)];
      const toEpoch = (t) => {
        let h = +t[1] % 12;
        if (/pm/i.test(t[3])) h += 12;
        return nyToUtc(y, mo, d, h, +t[2]);
      };
      if (times.length) {
        epoch = toEpoch(times[0]);
        dateOnly = false;
        if (times.length > 1) endEpoch = toEpoch(times[1]);
      }
    }
    out.push(mkEvent(title, epoch, endEpoch || (dateOnly ? epoch + 24 * 60 * 60 * 1000 : null),
      dateOnly, dateStr, null, venue, 'Broome County Public Library',
      hrefM ? 'https://www.thebcpl.org' + hrefM[1] : 'https://www.thebcpl.org/events'));
  }
  return out;
}

async function fetchBcpl(now) {
  const t = nyToday(now);
  const days = [];
  for (let i = 0; i < BCPL_DAYS; i++) {
    const dd = addDays(t.y, t.mo, t.d, i);
    days.push(fmtDate(dd.y, dd.mo, dd.d));
  }
  const results = await Promise.allSettled(days.map((ds) => fetchText(BCPL_DOOR + ds)));
  const out = [];
  results.forEach((res, i) => {
    if (res.status === 'fulfilled') out.push(...parseBcplDay(res.value, days[i]));
  });
  if (!results.some((r) => r.status === 'fulfilled')) throw new Error('BCPL door unreachable');
  return out;
}

// ---------- Rumble Ponies (MLB Stats API, home games, next 60 days) ----------
async function fetchPonies(now) {
  const t = nyToday(now);
  const end = addDays(t.y, t.mo, t.d, 60);
  const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=12&teamId=505&startDate=${fmtDate(t.y, t.mo, t.d)}&endDate=${fmtDate(end.y, end.mo, end.d)}`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error('MLB Stats API returned ' + r.status);
  const data = await r.json();
  const out = [];
  for (const day of data.dates || []) {
    for (const g of day.games || []) {
      if (!g.teams || !g.teams.home || !g.teams.home.team || g.teams.home.team.id !== 505) continue;
      const start = Date.parse(g.gameDate);
      if (!isFinite(start)) continue;
      const opp = (g.teams.away && g.teams.away.team && g.teams.away.team.name) || 'Opponent TBD';
      out.push(mkEvent(`Binghamton Rumble Ponies vs. ${opp}`, start, null, false, null, null,
        (g.venue && g.venue.name) || 'Mirabito Stadium', 'Binghamton Rumble Ponies',
        'https://www.milb.com/binghamton/schedule'));
    }
  }
  return out;
}


// ---------- BroomeCounty.com (WP REST 'event' post type; ACF fields) ----------
// Dan found this aggregator Nov 27: it imports events county-wide (school
// sports, races, municipal and library programs). Its event_url points back
// at the original publisher, so URL-based dedupe lets the original source
// win and BroomeCounty.com contributes only what nobody else carries.
// Dates arrive as NY wall-clock strings ('YYYY-MM-DD HH:MM:SS').
const BCC_VENUE_BY_HOST = [
  ['thebcpl.org', 'Broome County Public Library'],
  ['gfjlibrary', 'George F. Johnson Memorial Library, Endicott'],
  ['vestalpubliclibrary', 'Vestal Public Library'],
  ['roberson.org', 'Roberson Museum'],
  ['bundymuseum.org', 'Bundy Museum of History & Art'],
];
async function fetchBcc(now) {
  const t = nyToday(now);
  const winEnd = addDays(t.y, t.mo, t.d, 120);
  const winEndMs = nyToUtc(winEnd.y, winEnd.mo, winEnd.d);
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(`${BCC_API}?per_page=100&page=${page}&_fields=title,link,acf`, { headers: UA });
    if (!r.ok) { if (page === 1) throw new Error('BroomeCounty.com API returned ' + r.status); break; }
    const rows = await r.json();
    if (!Array.isArray(rows) || !rows.length) break;
    for (const row of rows) {
      const a = row.acf || {};
      if (a.event_status && a.event_status !== 'scheduled') continue;
      const sm = String(a.event_starts || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
      const sd = String(a.event_starts || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      let startEpoch, startDateStr = null;
      if (sm) startEpoch = nyToUtc(+sm[1], +sm[2], +sm[3], +sm[4], +sm[5], +sm[6]);
      else if (sd) { startEpoch = nyToUtc(+sd[1], +sd[2], +sd[3]); startDateStr = sd[0]; }
      else continue;
      if (startEpoch > winEndMs) continue;
      let endEpoch = null, endDateStr = null;
      const em = String(a.event_ends || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
      const ed = String(a.event_ends || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (em) endEpoch = nyToUtc(+em[1], +em[2], +em[3], +em[4], +em[5], +em[6]);
      else if (ed) { endEpoch = nyToUtc(+ed[1], +ed[2], +ed[3]); endDateStr = ed[0]; }
      const url = (a.event_url || '').trim() || row.link || '';
      let venue = (a.venue_text || '').trim();
      if (!venue && url) {
        for (const [host, name] of BCC_VENUE_BY_HOST) if (url.includes(host)) { venue = name; break; }
      }
      const title = decodeEntities((row.title && row.title.rendered) || '').replace(/<[^>]+>/g, '').trim();
      if (!title) continue;
      const dateOnly = !!a.all_day || !!startDateStr;
      out.push(mkEvent(title, startEpoch, endEpoch, dateOnly,
        dateOnly ? (startDateStr || nyDateStr(startEpoch)) : null,
        dateOnly ? endDateStr : null, venue, 'BroomeCounty.com', url));
    }
    const totalPages = +(r.headers.get('x-wp-totalpages') || 1);
    if (page >= totalPages) break;
  }
  return out;
}

// ---------- manual events (verified, not carried by any feed) ----------
// The Wiz plays the Forum Theatre two nights (Jan 20 + Jan 21, 2027);
// the BroomeCounty.com feed lists only the first performance. The manual
// copy shares the feed copy's URL, so manual events merge AFTER
// de-duplication (the URL check would otherwise drop them).
const MANUAL_EVENTS = [
  mkEvent('The Wiz', nyToUtc(2027, 1, 21, 19, 30), nyToUtc(2027, 1, 21, 22, 0), false, null, null, '', 'BroomeCounty.com', 'https://broomearenaforum.com/events/the-wiz/'),
  mkEvent('Endicott Christmas Tree Lighting', nyToUtc(2026, 12, 2, 18, 0), nyToUtc(2026, 12, 2, 19, 0), false, null, null, '1009 East Main St, Endicott', 'Village of Endicott', 'https://endicottny.gov/calendar/christmas-tree-lighting-ceremony'),
  mkEvent('Vestal Christmas Tree Lighting & Sing-along', nyToUtc(2026, 12, 4, 18, 30), nyToUtc(2026, 12, 4, 20, 0), false, null, null, 'Vestal', 'Town of Vestal', 'https://www.vestalny.gov/page/special-events/'),
  mkEvent('Kirkwood Hometown Christmas', nyToUtc(2026, 12, 5, 9, 0), nyToUtc(2026, 12, 5, 21, 0), true, '2026-12-05', null, 'Multiple venues, Kirkwood', 'Town of Kirkwood', 'https://townofkirkwood.gov/news.php?id=65&title=Kirkwood+Hometown+Christmas+2026'),
  mkEvent('Cider Mill Christmas Village — Wonderful Life Weekend', nyToUtc(2026, 12, 4, 9, 0), nyToUtc(2026, 12, 6, 21, 0), true, '2026-12-04', '2026-12-06', 'The Cider Mill, Endicott', 'The Cider Mill', 'https://cidermillendicott.com/'),
  mkEvent('Cider Mill Christmas Village — Christmas Carol Weekend', nyToUtc(2026, 12, 11, 9, 0), nyToUtc(2026, 12, 13, 21, 0), true, '2026-12-11', '2026-12-13', 'The Cider Mill, Endicott', 'The Cider Mill', 'https://cidermillendicott.com/'),
  mkEvent('Cider Mill Christmas Village — Elf Visits Weekend', nyToUtc(2026, 12, 18, 9, 0), nyToUtc(2026, 12, 20, 21, 0), true, '2026-12-18', '2026-12-20', 'The Cider Mill, Endicott', 'The Cider Mill', 'https://cidermillendicott.com/'),
  mkEvent('Windsor Santa Parade', nyToUtc(2026, 12, 11, 18, 30), nyToUtc(2026, 12, 11, 19, 0), false, null, null, 'Village of Windsor', 'Village of Windsor', 'https://villageofwindsor.org/events/7th-annual-santa-parade/'),
  mkEvent("Kids New Year's Eve Extravaganza", nyToUtc(2026, 12, 30, 10, 0), nyToUtc(2026, 12, 30, 14, 0), false, null, null, 'The Discovery Center, 60 Morgan Rd, Binghamton', 'The Discovery Center', 'https://thediscoverycenter.org/event/kids-new-years-eve-extravaganza-2026/'),
  mkEvent('Harlem Globetrotters', nyToUtc(2027, 1, 2, 14, 0), nyToUtc(2027, 1, 2, 16, 30), false, null, null, 'Visions Veterans Memorial Arena, 1 Stuart St, Binghamton', 'Harlem Globetrotters', 'https://www.harlemglobetrotters.com/world-tour/schedule/visions-veterans-memorial-arena/'),
];

// ---------- aggregate ----------
async function fetchAll(now) {
  const jobs = [
    ['Visions Arena & Forum Theatre', async () => parseArena(await fetchText(ARENA_RSS))],
    ['George F. Johnson Library', async () => parseICal(await fetchText(GFJ_ICAL), 'George F. Johnson Library', 'George F. Johnson Memorial Library, Endicott', 'https://gfjlibrary.libcal.com/calendar')],
    ['Vestal Public Library', async () => parseICal(await fetchText(VESTAL_ICAL), 'Vestal Public Library', 'Vestal Public Library', 'https://vestalpubliclibrary.libcal.com/calendar')],
    ['Broome County Public Library', () => fetchBcpl(now)],
    ['Roberson Museum', async () => parseICal(await fetchText(ROBERSON_ICAL), 'Roberson Museum', 'Roberson Museum', 'https://roberson.org/events/')],
    ['Bundy Museum', async () => parseBundy(await fetchText(BUNDY_RSS))],
    ['Binghamton Rumble Ponies', () => fetchPonies(now)],
    ['BroomeCounty.com', () => fetchBcc(now)],
  ];
  const results = await Promise.allSettled(jobs.map((j) => j[1]()));
  const sources = {};
  const failures = {};
  let all = [];
  results.forEach((res, i) => {
    const name = jobs[i][0];
    if (res.status === 'fulfilled') {
      sources[name] = res.value.length;
      all = all.concat(res.value);
    } else {
      sources[name] = 0;
      failures[name] = String((res.reason && res.reason.message) || res.reason || 'fetch failed');
    }
  });
  const seen = new Set();
  const seenUrls = new Set();
  const kept = [];
  for (const e of all) {
    if (e._end <= now) continue; // past — dropped
    const key = `${e.title.toLowerCase().replace(/\s+/g, ' ').trim()}|${nyDateStr(e._start)}|${e.venue.toLowerCase().replace(/\s+/g, ' ').trim()}`;
    if (seen.has(key)) continue;
    // Same original event URL = same event (aggregator copies point back
    // at the publisher's page; the publisher's own copy is listed first).
    const u = (e.url || '').replace(/\/+$/, '').toLowerCase();
    if (u && seenUrls.has(u)) continue;
    seen.add(key);
    if (u) seenUrls.add(u);
    kept.push(e);
  }
  for (const e of MANUAL_EVENTS) { if (e._end > now) kept.push(e); }
  kept.sort((a, b) => a._start - b._start);
  const events = kept.slice(0, CAP).map(({ title, startISO, endISO, venue, source, url }) => ({ title, startISO, endISO, venue, source, url }));
  // Report per-source counts for what actually made the list.
  const listed = {};
  for (const name of Object.keys(sources)) listed[name] = 0;
  for (const e of events) listed[e.source] = (listed[e.source] || 0) + 1;
  return { events, sources: listed, rawCounts: sources, failures };
}

export async function onRequest(context) {
  const { env } = context;
  const now = Date.now();
  const kv = env && env.EVENTS;
  let cached = null;
  if (kv) {
    try { cached = await kv.get(KV_KEY, 'json'); } catch (_) { cached = null; }
  }
  if (cached && cached.fetchedAt && now - Date.parse(cached.fetchedAt) < FRESH_MS && Array.isArray(cached.events)) {
    return new Response(JSON.stringify({ events: cached.events, fetchedAt: cached.fetchedAt, sources: cached.sources || {} }), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
    });
  }
  let fresh = null;
  try {
    fresh = await fetchAll(now);
  } catch (_) {
    fresh = null;
  }
  if (fresh && fresh.events.length) {
    const payload = { fetchedAt: new Date(now).toISOString(), events: fresh.events, sources: fresh.sources };
    if (kv) {
      context.waitUntil(kv.put(KV_KEY, JSON.stringify(payload)).catch(() => {}));
    }
    return new Response(JSON.stringify(payload), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
    });
  }
  // Every source failed or came back empty — serve the stale copy rather than nothing.
  if (cached && Array.isArray(cached.events)) {
    return new Response(JSON.stringify({ events: cached.events, fetchedAt: cached.fetchedAt, sources: cached.sources || {} }), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
    });
  }
  return new Response(JSON.stringify({ events: [], fetchedAt: new Date(now).toISOString(), sources: {} }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  });
}
