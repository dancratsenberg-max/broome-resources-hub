// Pulse news channel tests: node test/pulse.mjs  (Node 22+, no network: fetch is faked)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { parseNewsRSS, isRelevant, dueNow, runEdition, EDITIONS, NEWS_SOURCES } from '../src/news.js';
import { makeD1 } from './d1-shim.mjs';
import { makeComic } from '../src/comic.js';

const root = new URL('..', import.meta.url);
const fx = n => readFileSync(new URL('test/fixtures/pulse/' + n, root), 'utf8');
const feeds = {
  'https://wnbf.com/feed/': fx('wnbf.xml'),
  'https://www.wbng.com/arc/outboundfeeds/rss/?outputType=xml': fx('wbng.xml'),
  'https://www.broomecountyny.gov/feed/': fx('broomegov.xml'),
};
let fetched = [], weatherDown = false;
const env = {
  DB: makeD1(readFileSync(new URL('schema.sql', root), 'utf8')),
  DESK_KEY: 'k', TODAY: '2026-12-09',
  FETCH: async url => {
    fetched.push(url);
    if (url.startsWith('https://api.weather.gov/')) return weatherDown ? new Response('x', { status: 503 }) : new Response(fx('nws.json'));
    return url in feeds ? new Response(feeds[url]) : new Response('nope', { status: 404 });
  },
};
const get = async (path, desk) => {
  const r = await worker.fetch(new Request('https://feed.test' + path, { method: desk?.method || 'GET', headers: desk ? { authorization: 'Bearer k' } : {}, body: desk?.body }), env);
  return { status: r.status, body: await r.json() };
};
const NOON = Date.parse('2026-12-09T17:05:00Z'); // 12:05 PM EST
let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('ok  ' + name); };

await t('RSS: reads title, link, date; CDATA and entities cleaned', async () => {
  const rows = parseNewsRSS(fx('wnbf.xml'));
  assert.equal(rows.length, 4);
  assert.equal(rows[0].url, 'https://wnbf.com/doubleday-comfort-center-binghamton/');
  assert.equal(rows[0].published, '2026-12-08T20:00:00.000Z');
});
await t('county filter: keeps local + crime, drops other states and sister stations, lets huge news through', async () => {
  const src = { county: 'broome', filter: 'county' };
  const keep = title => isRelevant({ title, text: '', cats: '', url: '', creator: '' }, src);
  assert.ok(keep('Endicott police investigate overnight robbery'));
  assert.ok(!keep('Union contract talks stall in Ohio'));
  assert.ok(!keep('Watertown council approves budget'));
  assert.ok(keep('Governor declares state of emergency ahead of ice storm'));
  assert.ok(keep('Fire in the Town of Union'));
  assert.ok(!isRelevant({ title: 'WAKE FOREST 106, HAMPTON 64', text: '', cats: '', url: 'https://x/ap/sports/agate/1', creator: 'Sportradar' }, { county: 'tioga', filter: 'county' }));
});
await t('timer: editions at 6 AM, noon, 5 PM New York time, in winter and summer', async () => {
  assert.equal(dueNow(Date.parse('2026-12-09T11:00:00Z')).edition.id, 'am');   // 6:00 EST
  assert.equal(dueNow(Date.parse('2026-07-09T10:05:00Z')).edition.id, 'am');   // 6:05 EDT
  assert.equal(dueNow(Date.parse('2026-12-09T22:10:00Z')).edition.id, 'pm');   // 5:10 PM EST
  assert.equal(dueNow(Date.parse('2026-12-09T17:20:00Z')).edition, null);      // 12:20: weather only
});
await t('noon edition: no desk step, dedupes the same story, skips old and exam notices, sorts sections', async () => {
  const r = await runEdition(env, EDITIONS[1], 'broome', NOON);
  assert.ok(r.made[0].top >= 1);
  const ed = (await get('/api/pulse?county=broome')).body;
  assert.equal(ed.name, 'Broome Pulse'); assert.equal(ed.edition, 'noon');
  const titles = ed.top.map(x => x.title);
  assert.ok(titles.includes('Endicott police investigate overnight robbery'));
  assert.equal(titles.filter(x => /comfort center/i.test(x)).length, 1, 'same story from WNBF and WBNG shows once');
  assert.ok(ed.top.find(x => /comfort center/i.test(x.title)).also);
  assert.ok(!titles.includes('Old story') && !titles.some(x => /Ohio|Watertown/.test(x)));
  assert.ok(ed.sports.some(x => /Rumble Ponies/.test(x.title)));
  assert.deepEqual(ed.county_news.map(x => x.title), ['Broome County Health Department Urges Residents to Check Measles Vaccine Status']);
  assert.equal(ed.weather[0].event, 'Winter Weather Advisory');
  assert.equal(ed.sports.find(x => /Athlete of the Week/.test(x.title)).level, 'hs');
});
await t('spotlight fills itself (athlete, county news or event, never empty when there is something)', async () => {
  const ed = (await get('/api/pulse?county=broome')).body;
  assert.ok(ed.spotlight && ed.spotlight.title && ed.spotlight.url);
});
await t('a source going down keeps the last good edition', async () => {
  const before = (await get('/api/pulse?county=broome')).body.made_at;
  const saved = { ...feeds }; for (const k of Object.keys(feeds)) delete feeds[k];
  const r = await runEdition(env, EDITIONS[2], 'broome', NOON + 5 * 3600e3);
  Object.assign(feeds, saved);
  assert.equal(r.made[0].kept_last, true);
  assert.equal((await get('/api/pulse?county=broome')).body.made_at, before);
});
await t('weather outage keeps the last alerts', async () => {
  weatherDown = true;
  await worker.scheduled({ scheduledTime: Date.parse('2026-12-09T18:30:00Z') }, env, {});
  weatherDown = false;
  assert.equal((await get('/api/pulse?county=broome')).body.weather.length, 1);
});
await t('desk can pull one item; it is gone after the next run; desk routes need the key', async () => {
  const list = (await get('/api/desk/news?county=broome', { method: 'GET' })).body.news;
  const rob = list.find(x => /robbery/.test(x.title));
  assert.equal((await get(`/api/desk/news/${rob.id}/hide`, { method: 'POST' })).status, 200);
  await runEdition(env, EDITIONS[1], 'broome', NOON);
  assert.ok(!(await get('/api/pulse?county=broome')).body.top.some(x => /robbery/.test(x.title)));
  const r = await worker.fetch(new Request('https://feed.test/api/desk/news?county=broome'), env);
  assert.equal(r.status, 401);
});
await t('unknown county is refused; every county has sources', async () => {
  assert.equal((await get('/api/pulse?county=chenango')).status, 400);
  for (const c of ['broome', 'tioga', 'jefferson']) assert.ok(NEWS_SOURCES.some(s => s.county === c));
});
await t('classifieds: desk posts one ad, Pulse and the Volunteering page both read it; rules hold', async () => {
  const post = b => get('/api/desk/classifieds', { method: 'POST', body: JSON.stringify(b) });
  assert.equal((await post({ county: 'broome', type: 'vol', title: 'Sort winter coats Sat 9-noon', town: 'Binghamton', contact: 'Call the group line 607-555-0100' })).status, 200);
  assert.equal((await post({ county: 'broome', type: 'job', title: 'Line cook', contact: 'Apply in person' })).status, 400, 'job without pay');
  assert.equal((await post({ county: 'broome', type: 'job', title: 'Line cook, $17.50/hr', contact: 'Apply in person' })).status, 200);
  assert.equal((await post({ county: 'broome', type: 'hand', title: 'Steps shoveled', body: 'I live at 12 Oak Street', contact: 'Reply via Hub' })).status, 400, 'home address');
  const all = (await get('/api/classifieds?county=broome')).body.ads;
  assert.equal(all.length, 2);
  const vol = (await get('/api/classifieds?county=broome&type=vol,hand')).body.ads;
  assert.deepEqual(vol.map(a => a.kind), ['Volunteers needed']);
  const id = all.find(a => a.type === 'job').id.slice(1);
  await get(`/api/desk/classifieds/${id}/down`, { method: 'POST' });
  assert.equal((await get('/api/classifieds?county=broome')).body.ads.length, 1);
  const r = await worker.fetch(new Request('https://feed.test/api/desk/classifieds', { method: 'POST', body: '{}' }), env);
  assert.equal(r.status, 401);
});
await t('daily comic: AI script is used when clean, refused when not (bank strip runs), drawn as SVG, made by the 5:30 timer', async () => {
  const good = { title: 'Plow day', panels: [{ who: 'walt', mood: 'happy', say: 'Sunny all week!' }, { who: 'rosa', mood: 'neutral', say: 'It is snowing right now.' }, { who: 'walt', mood: 'thinking', say: 'Sunny snow, then.' }] };
  env.AI = { run: async () => ({ response: 'Here you go: ' + JSON.stringify(good) }) };
  const a = await makeComic(env, Date.parse('2026-12-10T10:35:00Z'));
  assert.equal(a.made_by, 'ai'); assert.equal(a.title, 'Plow day');
  env.AI = { run: async () => ({ response: JSON.stringify({ ...good, panels: [{ who: 'walt', mood: 'happy', say: 'Grab a beer?' }, ...good.panels.slice(1)] }) }) };
  const b = await makeComic(env, Date.parse('2026-12-11T10:35:00Z'));
  assert.equal(b.made_by, 'bank'); assert.match(b.note, /never-list/);
  const svg = await worker.fetch(new Request('https://feed.test/comic.svg?date=2026-12-10'), env);
  assert.equal(svg.headers.get('content-type').split(';')[0], 'image/svg+xml');
  assert.match(await svg.text(), /Sunny snow, then\./);
  env.AI = { run: async () => ({ response: JSON.stringify(good) }) };
  await worker.scheduled({ scheduledTime: Date.parse('2026-12-12T10:35:00Z') }, env, {}); // 5:35 AM EST
  assert.equal((await (await worker.fetch(new Request('https://feed.test/api/comic?date=2026-12-12'), env)).json()).made_by, 'ai');
  delete env.AI;
});
console.log(`\n${passed} Pulse checks passed`);
