// Local tests: node test/run.mjs   (Node 22+, no installs needed). No network: fetch is faked.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker, { runAll } from '../src/worker.js';
import { parseICal, parseTEC, parseRSS, parseJSONLD, isoToLocal, normalize } from '../src/parse.js';
import { SOURCES } from '../src/sources.js';
import { makeD1 } from './d1-shim.mjs';

const root = new URL('..', import.meta.url);
const fx = n => readFileSync(new URL('test/fixtures/' + n, root), 'utf8');
const feeds = {
  'https://coburnfreelibrary.org/events/?ical=1': fx('coburn.ics'),
  'https://www.flowermemoriallibrary.org/wp-json/tribe/events/v1/events?per_page=50': fx('flower-tec.json'),
};
let fetched = [];
const env = {
  DB: makeD1(readFileSync(new URL('schema.sql', root), 'utf8')),
  DESK_KEY: 'test-desk-key', TODAY: '2026-12-07',
  FETCH: async url => { fetched.push(url); if (!(url in feeds)) return new Response('nope', { status: 404 }); return new Response(feeds[url]); },
};
const call = async (method, path, body, desk = false) => {
  const res = await worker.fetch(new Request('https://feed.test' + path, {
    method, headers: { 'content-type': 'application/json', ...(desk ? { authorization: 'Bearer test-desk-key', 'x-desk-name': 'Deeds' } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env);
  const type = res.headers.get('content-type') || '';
  return { status: res.status, body: type.includes('json') ? await res.json() : await res.text(), headers: res.headers };
};
const queue = async (status = 'pending', source = '') => (await call('GET', `/api/desk/queue?status=${status}&source=${source}`, null, true)).body.events;
let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('ok  ' + name); };

// ---------- parsers ----------
await t('iCal: unfolds lines, unescapes commas, keeps New York times, drops cancelled', async () => {
  const rows = parseICal(fx('coburn.ics'));
  assert.equal(rows.length, 5);
  const s = rows.find(r => r.title === 'Special Story Hour');
  assert.equal(s.date, '2026-12-09'); assert.equal(s.start, '10:15'); assert.equal(s.end, '11:00');
  assert.match(s.desc, /listen to stories/); assert.match(s.loc, /110 Front St, Owego/);
  assert.ok(!rows.some(r => r.title === 'Cancelled Thing'));
});
await t('iCal: UTC times and all-day events convert correctly', async () => {
  const r = parseICal('BEGIN:VEVENT\nUID:a\nSUMMARY:X\nDTSTART:20261215T000000Z\nEND:VEVENT\nBEGIN:VEVENT\nUID:b\nSUMMARY:Y\nDTSTART;VALUE=DATE:20261224\nDTEND;VALUE=DATE:20261226\nEND:VEVENT');
  assert.deepEqual([r[0].date, r[0].start], ['2026-12-14', '19:00']); // midnight UTC = 7 PM Eastern the day before
  assert.deepEqual([r[1].date, r[1].start, r[1].end_date], ['2026-12-24', '', '2026-12-25']);
});
await t('Events Calendar REST: venue, cost, entities, all-day', async () => {
  const rows = parseTEC(fx('flower-tec.json'));
  assert.equal(rows[0].title, 'Ages 0-5 Music & Movement with Guest Sarah Wolfe');
  assert.equal(rows[0].loc, 'Flower Library, 229 Washington Street, Watertown');
  assert.equal(rows[0].cost, 'Free'); assert.equal(rows[0].start, '10:30');
  assert.equal(rows[2].start, ''); assert.equal(rows[2].loc, '');
});
await t('RSS: event-dated items parse, plain news posts get no date', async () => {
  const rows = parseRSS(fx('events.rss'));
  assert.deepEqual([rows[0].date, rows[0].start, rows[0].end, rows[0].loc], ['2026-12-12', '18:00', '19:30', 'Village Green, Owego']);
  assert.equal(rows[1].date, null);
});
await t('JSON-LD: finds Events inside @graph, skips cancelled, fixes relative links', async () => {
  const rows = parseJSONLD(fx('page-jsonld.html'), 'https://example.org/events');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'Holiday Concert & Sing-Along'); assert.equal(rows[0].url, 'https://example.org/e/55');
  assert.equal(rows[0].town, 'Binghamton'); assert.equal(rows[0].start, '19:00'); assert.equal(rows[0].desc, 'Community band plays carols.');
});
await t('isoToLocal handles offsets and summer time', async () => {
  assert.deepEqual(isoToLocal('2026-07-04T21:30:00-04:00'), { date: '2026-07-04', time: '21:30' });
  assert.deepEqual(isoToLocal('2026-07-05T01:30:00Z'), { date: '2026-07-04', time: '21:30' });
});
await t('normalize: town from the source when the feed only says "NY", topic and free guessed', async () => {
  const src = SOURCES.find(s => s.id === 'coburn');
  const [babies, special, board, polar] = parseICal(fx('coburn.ics')).map(r => normalize(r, src));
  assert.equal(babies.town, 'Owego'); assert.equal(babies.loc, 'Coburn Free Library'); assert.equal(babies.topic, 'library');
  assert.equal(board.topic, 'civic'); assert.equal(polar.topic, 'festive'); assert.equal(special.county, 'tioga');
  const fl = parseTEC(fx('flower-tec.json')).map(r => normalize(r, SOURCES.find(s => s.id === 'flower')));
  assert.deepEqual(fl.map(r => r.free), [1, null, 0]);
});

// ---------- timer run + review queue ----------
await t('nothing is public before the desk checks it', async () => {
  const r = await runAll(env);
  assert.ok(fetched.every(u => feeds[u]), 'only switched-on sources are fetched');
  assert.ok(!fetched.some(u => /thebcpl|binghamton\.edu|wskg|sunyjefferson/.test(u)), 'sources that are off or leads-only are not fetched');
  const c = r.results.find(x => x.source === 'coburn');
  assert.equal(c.added, 4, 'past and cancelled events skipped');
  assert.equal(r.results.find(x => x.source === 'flower').added, 3);
  const pub = await call('GET', '/api/events');
  assert.equal(pub.status, 200); assert.equal(pub.body.events.length, 0);
  assert.equal((await queue()).length, 7);
});
await t('running again adds nothing (dedupe by source id)', async () => {
  const r = await runAll(env);
  assert.deepEqual(r.results.map(x => x.added), [0, 0]);
  assert.equal((await queue()).length, 7);
});
await t('desk endpoints need the desk key', async () => {
  assert.equal((await call('GET', '/api/desk/queue')).status, 401);
  const noKey = { ...env, DESK_KEY: '' };
  const res = await worker.fetch(new Request('https://feed.test/api/desk/queue'), noKey);
  assert.equal(res.status, 503);
});
await t('approving puts it on the public calendar in the page\'s shape, and in /events.ics', async () => {
  const polar = (await queue()).find(e => e.title === 'Holiday Polar Express Party');
  const r = await call('POST', `/api/desk/events/${polar.id}/approve`, { note: 'checked on coburnfreelibrary.org' }, true);
  assert.equal(r.status, 200);
  const pub = (await call('GET', '/api/events')).body.events;
  assert.equal(pub.length, 1);
  assert.deepEqual({ d: pub[0].d, s: pub[0].s, en: pub[0].en, k: pub[0].k, town: pub[0].town, live: pub[0].live },
    { d: '2026-12-19', s: '11:00', en: '12:00', k: 'festive', town: 'Owego', live: 'Feed' });
  assert.equal((await call('GET', '/api/events?county=broome')).body.events.length, 0);
  const ics = await call('GET', '/events.ics');
  assert.match(ics.body, /SUMMARY:Holiday Polar Express Party/); assert.match(ics.body, /DTSTART;TZID=America\/New_York:20261219T110000/);
  assert.ok(ics.body.split('\r\n').every(l => l.length <= 75), 'ics lines folded');
});
await t('desk can fix details before approving; bad values are refused', async () => {
  const hot = (await queue()).find(e => /Hot Chocolate/.test(e.title));
  assert.equal((await call('POST', `/api/desk/events/${hot.id}/approve`, { start: '4pm' }, true)).status, 400);
  assert.equal((await call('POST', `/api/desk/events/${hot.id}/approve`, { date: '2026-12-01' }, true)).status, 400, 'past date refused');
  const ok = await call('POST', `/api/desk/events/${hot.id}/approve`, { title: 'Homemade Hot Chocolate Mix (ages 18+)', free: true }, true);
  assert.equal(ok.status, 200);
  const pub = (await call('GET', '/api/events')).body.events.find(e => e.id === 'f' + hot.id);
  assert.equal(pub.t, 'Homemade Hot Chocolate Mix (ages 18+)'); assert.equal(pub.free, true);
});
await t('turning down keeps it off, and the next fetch does not bring it back', async () => {
  const board = (await queue()).find(e => /Board of Trustees/.test(e.title));
  await call('POST', `/api/desk/events/${board.id}/reject`, { note: 'board meeting, not for the calendar' }, true);
  await runAll(env);
  assert.equal((await queue('rejected')).length, 1);
  assert.ok(!(await queue()).some(e => e.id === board.id));
});
await t('if the source changes an approved event, it comes back to the desk and leaves the public list', async () => {
  feeds['https://coburnfreelibrary.org/events/?ical=1'] = fx('coburn.ics').replace('DTSTART;TZID=America/New_York:20261219T110000', 'DTSTART;TZID=America/New_York:20261219T130000');
  const r = await runAll(env);
  assert.equal(r.results[0].updated, 1);
  const back = (await queue()).find(e => /Polar Express/.test(e.title));
  assert.match(back.changed, /start time.*11:00/);
  assert.ok(!(await call('GET', '/api/events')).body.events.some(e => /Polar/.test(e.t)));
  await call('POST', `/api/desk/events/${back.id}/approve`, {}, true);
  assert.equal((await call('GET', '/api/events')).body.events.find(e => /Polar/.test(e.t)).s, '13:00');
});
await t('an approved event that vanishes from its source goes back for a check (maybe cancelled)', async () => {
  feeds['https://coburnfreelibrary.org/events/?ical=1'] = feeds['https://coburnfreelibrary.org/events/?ical=1']
    .replace(/BEGIN:VEVENT\r\nDTSTART;TZID=America\/New_York:20261219T130000[\s\S]*?END:VEVENT\r\n/, '');
  await runAll(env);
  const gone = (await queue()).find(e => /Polar Express/.test(e.title));
  assert.equal(gone.missing, 1); assert.match(gone.changed, /No longer listed/);
  assert.ok(!(await call('GET', '/api/events')).body.events.some(e => /Polar/.test(e.t)));
});
await t('a broken source is logged and does not wipe anything', async () => {
  const before = (await queue('all')).length;
  feeds['https://coburnfreelibrary.org/events/?ical=1'] = 'not a calendar';
  const r = await runAll(env);
  assert.equal(r.results[0].ok, true); assert.equal(r.results[0].found, 0);
  delete feeds['https://coburnfreelibrary.org/events/?ical=1'];
  const r2 = await runAll(env);
  assert.equal(r2.results[0].ok, false); assert.match(r2.results[0].error, /404/);
  assert.equal((await queue('all')).length, before);
  const src = (await call('GET', '/api/desk/sources', null, true)).body.sources.find(s => s.id === 'coburn');
  assert.equal(src.last_run.ok, 0);
});

// ---------- flyer leads by hand ----------
await t('desk can enter a flyer lead; it needs the organization\'s own page before approval', async () => {
  const r = await call('POST', '/api/desk/flyer', { title: 'Toy Drive Drop-off Night', date: '2026-12-15', start: '17:00', end: '19:00',
    county: 'broome', town: 'Endicott', loc: 'Fire Station 2', seen_where: 'Flyer, Dec 5 batch', descr: 'Bring a new unwrapped toy.' }, true);
  assert.equal(r.status, 201); assert.equal(r.body.is_lead, true);
  const lead = (await queue('pending', 'flyer'))[0];
  assert.equal(lead.topic, 'volunteer'); assert.match(lead.lead_note, /Dec 5 batch/); assert.match(lead.lead_note, /Deeds/);
  const no = await call('POST', `/api/desk/events/${lead.id}/approve`, {}, true);
  assert.equal(no.status, 400); assert.match(no.body.error, /organization's own web page/);
  assert.equal((await call('POST', `/api/desk/events/${lead.id}/approve`, { verified_url: 'http://insecure.example' }, true)).status, 400);
  const yes = await call('POST', `/api/desk/events/${lead.id}/approve`, { verified_url: 'https://endicottfire.example.org/toy-drive' }, true);
  assert.equal(yes.status, 200);
  const pub = (await call('GET', '/api/events')).body.events.find(e => /Toy Drive/.test(e.t));
  assert.equal(pub.url, 'https://endicottfire.example.org/toy-drive'); assert.equal(pub.live, 'Desk');
});
await t('flyer leads can be saved without a date, but need a county in our three', async () => {
  assert.equal((await call('POST', '/api/desk/flyer', { title: 'Craft fair', county: 'onondaga' }, true)).status, 400);
  const r = await call('POST', '/api/desk/flyer', { title: 'Spring craft fair', county: 'tioga' }, true);
  assert.equal(r.status, 201);
  const lead = (await queue('pending', 'flyer')).find(e => e.id === r.body.id);
  assert.equal(lead.date, null);
  assert.match((await call('POST', `/api/desk/events/${lead.id}/approve`, { verified_url: 'https://x.example.org' }, true)).body.error, /Needs a date/);
});
await t('a flyer for an event a feed already has is flagged as a likely duplicate', async () => {
  const r = await call('POST', '/api/desk/flyer', { title: 'Babies at Play', date: '2026-12-07', county: 'tioga', town: 'Owego' }, true);
  assert.equal(r.body.possible_duplicate.source, 'Coburn Free Library');
});
await t('the same event from two sources is kept once and the second source noted', async () => {
  const extra = { id: 'coburn2', name: 'Test second source', county: 'tioga', town: 'Owego', topic: 'library', kind: 'ical', url: 'https://second.test/ics', on: true };
  SOURCES.push(extra);
  feeds['https://second.test/ics'] = 'BEGIN:VEVENT\r\nUID:zzz\r\nSUMMARY:Babies at Play!\r\nDTSTART;TZID=America/New_York:20261214T100000\r\nLOCATION:Owego\r\nEND:VEVENT\r\n'
    + 'BEGIN:VEVENT\r\nUID:yyy\r\nSUMMARY:Babies at Play\r\nDTSTART;TZID=America/New_York:20261207T100000\r\nLOCATION:Owego\r\nEND:VEVENT\r\n';
  const r = await call('POST', '/api/desk/run', { source: 'coburn2' }, true);
  const res = r.body.results[0];
  assert.equal(res.dupes, 1); assert.equal(res.added, 1); // Dec 7 one matches Coburn's; Dec 14 one is new
  const orig = (await queue('all')).find(e => e.source_id === 'coburn' && e.title === 'Babies at Play');
  assert.equal(orig.also_from, 'coburn2');
  SOURCES.pop();
});
await t('past events expire off the public list on the next run', async () => {
  env.TODAY = '2026-12-16';
  await runAll(env);
  const pub = (await call('GET', '/api/events')).body.events;
  assert.ok(!pub.some(e => e.d < '2026-12-16'));
  assert.ok((await queue('expired')).some(e => /Hot Chocolate/.test(e.title)));
  env.TODAY = '2026-12-07';
});
await t('desk page is served and not indexed', async () => {
  const r = await call('GET', '/desk');
  assert.equal(r.status, 200); assert.match(r.body, /Event feed — desk review/); assert.equal(r.headers.get('x-robots-tag'), 'noindex');
  assert.ok(!r.body.includes('test-desk-key'));
});
await t('scheduled(): the one 15-minute timer pulls events at about 5:15 AM New York time, not at other times', async () => {
  fetched = [];
  await worker.scheduled({ scheduledTime: Date.parse('2026-12-07T10:15:00Z') }, env, { waitUntil: p => p }); // 5:15 AM EST
  assert.ok(fetched.includes('https://coburnfreelibrary.org/events/?ical=1'));
  fetched = [];
  await worker.scheduled({ scheduledTime: Date.parse('2026-12-07T13:30:00Z') }, env, { waitUntil: p => p }); // 8:30 AM: weather only
  assert.ok(!fetched.includes('https://coburnfreelibrary.org/events/?ical=1'));
  assert.ok(fetched.every(u => u.startsWith('https://api.weather.gov/')));
});
console.log(`\n${passed} checks passed`);
