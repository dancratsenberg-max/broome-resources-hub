// Catch-up tests: node test/catchup.mjs  (Node 22+, no network: fetch is faked)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { pulseTick, latestDue, catchUp } from '../src/news.js';
import { makeD1 } from './d1-shim.mjs';

const root = new URL('..', import.meta.url);
const fx = n => readFileSync(new URL('test/fixtures/pulse/' + n, root), 'utf8');
const feeds = {
  'https://wnbf.com/feed/': fx('wnbf.xml'),
  'https://www.wbng.com/arc/outboundfeeds/rss/?outputType=xml': fx('wbng.xml'),
  'https://www.broomecountyny.gov/feed/': fx('broomegov.xml'),
};
const mk = (down = false) => {
  const calls = [];
  const env = { DB: makeD1(readFileSync(new URL('schema.sql', root), 'utf8')), DESK_KEY: 'k', TODAY: '2026-12-09', calls,
    FETCH: async url => { calls.push(url); if (down) return new Response('down', { status: 503 }); if (url.startsWith('https://api.weather.gov/')) return new Response(fx('nws.json')); return url in feeds ? new Response(feeds[url]) : new Response('nope', { status: 404 }); } };
  return env;
};
const ed = async (env, c = 'broome') => { const r = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('edition:' + c).first(); return r ? JSON.parse(r.value) : null; };
const ET = (d, hm) => Date.parse(`${d}T${hm}:00-05:00`); // winter: EST
let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('ok  ' + name); };

await t('latestDue: the latest scheduled edition at or before now, before 6 AM it is last evening', async () => {
  assert.equal(latestDue(ET('2026-12-09', '06:20')).key, '2026-12-09 06:00');
  assert.equal(latestDue(ET('2026-12-09', '14:00')).edition.id, 'noon');
  assert.equal(latestDue(ET('2026-12-09', '18:30')).edition.id, 'pm');
  const early = latestDue(ET('2026-12-09', '03:10'));
  assert.equal(early.key, '2026-12-08 17:00'); assert.equal(early.edition.id, 'pm');
});
await t('a missed 6 AM window: the 6:20 tick builds the morning edition late', async () => {
  const env = mk();
  const r = await pulseTick(env, ET('2026-12-09', '06:20'));
  assert.ok(r.catch_up && r.catch_up.length === 3 && r.catch_up.every(x => x.late && x.edition === 'am'));
  const e = await ed(env); assert.equal(e.edition, 'am'); assert.match(e.made_at_local, /^2026-12-09 06:20/); assert.ok(e.top.length > 0);
});
await t('already up to date: no fetches, no change', async () => {
  const env = mk();
  await pulseTick(env, ET('2026-12-09', '06:05')); // the normal window
  env.calls.length = 0;
  const r = await pulseTick(env, ET('2026-12-09', '06:20'));
  // The fixtures only feed Broome, so Tioga and Jefferson (never built) are retried; Broome must not be.
  assert.ok(!(r.catch_up || []).some(x => x.county === 'broome'));
  assert.ok(!env.calls.some(u => u.includes('wnbf.com') || u.includes('wbng.com') || u.includes('broomecountyny.gov')), 'Broome sources were not fetched again');
});
await t('overnight: yesterday evening edition counts as current until 6 AM, a missing one is caught up', async () => {
  const env = mk();
  await pulseTick(env, ET('2026-12-08', '17:05'));
  env.calls.length = 0;
  const quiet = await pulseTick(env, ET('2026-12-09', '03:10'));
  assert.ok(!(quiet.catch_up || []).some(x => x.county === 'broome'));
  const env2 = mk();
  await pulseTick(env2, ET('2026-12-08', '12:05')); // only noon was made yesterday
  const r = await pulseTick(env2, ET('2026-12-09', '03:10'));
  const b = r.catch_up.find(x => x.county === 'broome');
  assert.ok(b && b.edition === 'pm' && b.late);
});
await t('every source down: last good edition stays, with its own date, and retries are throttled to 30 minutes', async () => {
  const good = mk();
  await pulseTick(good, ET('2026-12-08', '17:05'));
  const before = await ed(good);
  const bad = Object.assign(good, { FETCH: async url => { bad.calls.push(url); return new Response('down', { status: 503 }); } });
  const r1 = await pulseTick(bad, ET('2026-12-09', '06:20'));
  assert.ok(r1.catch_up.every(x => x.kept_last));
  const after = await ed(bad);
  assert.equal(after.made_at, before.made_at); assert.equal(after.made_at_local, before.made_at_local);
  bad.calls.length = 0;
  await pulseTick(bad, ET('2026-12-09', '06:35'));
  assert.ok(!bad.calls.some(u => !u.startsWith('https://api.weather.gov/')), 'no news fetch within 30 minutes');
  bad.calls.length = 0;
  await pulseTick(bad, ET('2026-12-09', '06:55'));
  assert.ok(bad.calls.some(u => !u.startsWith('https://api.weather.gov/')), 'retries after 30 minutes');
});
console.log(passed + ' catch-up checks passed');
