import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { checkCounty, checkAll } from '../newsroom/edition_check.mjs';
const require = createRequire(import.meta.url);
const C = require('../newsroom/pulse_client.cjs');
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), _m: m }; };
const ed = (o = {}) => ({ name: 'Broome Pulse', county: 'broome', edition: 'noon', edition_name: 'Noon edition', made_at: '2026-12-09T17:05:00.000Z', made_at_local: '2026-12-09 12:05', top: [{ title: 'x' }], sports: [], schools: [], county_news: [], weather: [], coming_up: [], ...o });
const ok = body => async () => ({ ok: true, json: async () => body });
const NOW = Date.parse('2026-12-09T18:00:00Z');
test('live edition: shown with its time, saved as the last good one', async () => {
  const s = mem(); const r = await C.load({ county: 'broome', url: '/api/pulse?county=broome', fetch: ok(ed()), storage: s, now: NOW });
  assert.equal(r.source, 'live'); assert.equal(r.stale, false); assert.match(r.label, /^Updated 12:05 PM/); assert.match(r.dateText, /Wednesday, December 9, 12:05 PM/);
  assert.ok(s._m.has('brh_pulse_last_broome')); assert.equal([...s._m.keys()].length, 1, 'only its own key');
});
test('Worker down or bad answer: last good edition is shown with its date, and says so', async () => {
  const s = mem(); await C.load({ county: 'broome', url: 'u', fetch: ok(ed()), storage: s, now: NOW });
  for (const f of [async () => { throw new Error('offline'); }, async () => ({ ok: false, status: 503 }), ok({ error: 'x' }), ok(null), ok(ed({ edition: null })), ok(ed({ county: 'tioga' }))]) {
    const r = await C.load({ county: 'broome', url: 'u', fetch: f, storage: s, now: NOW + 3600e3 });
    assert.equal(r.source, 'cached'); assert.equal(r.stale, true); assert.match(r.label, /did not come through/); assert.match(r.label, /Wednesday, December 9, 12:05 PM/);
  }
});
test('nothing saved and nothing live: a plain empty state, never a blank page', async () => {
  const r = await C.load({ county: 'broome', url: 'u', fetch: async () => { throw new Error('x'); }, storage: mem(), now: NOW });
  assert.equal(r.source, 'none'); assert.match(r.label, /don't have today's news yet/);
});
test('an old live edition says how old; an older response never replaces a newer saved one', async () => {
  const s = mem(); const newer = ed({ made_at: '2026-12-09T22:05:00.000Z', made_at_local: '2026-12-09 17:05', edition: 'pm', edition_name: 'Evening edition' });
  await C.load({ county: 'broome', url: 'u', fetch: ok(newer), storage: s, now: NOW + 5 * 3600e3 });
  const r = await C.load({ county: 'broome', url: 'u', fetch: ok(ed()), storage: s, now: NOW + 6 * 3600e3 });
  assert.equal(r.edition.edition, 'pm'); assert.equal(r.source, 'cached');
  const old = await C.load({ county: 'broome', url: 'u', fetch: ok(ed()), storage: mem(), now: NOW + 20 * 3600e3 });
  assert.equal(old.stale, true); assert.match(old.label, /A newer one is on its way/);
});
test('storage blocked: still works live', async () => {
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const r = await C.load({ county: 'broome', url: 'u', fetch: ok(ed()), storage: bad, now: NOW }); assert.equal(r.source, 'live');
});
test('fence: the module never names brh_mylist, Quick Exit or the crisis numbers', () => {
  const src = fs.readFileSync(new URL('../newsroom/pulse_client.cjs', import.meta.url), 'utf8').replace(/\/\/[^\n]*/g, '');
  for (const bad of [/brh_mylist/, /quick exit/i, /\b988\b/, /\b741741\b/]) assert.doesNotMatch(src, bad);
});
const mkFetch = bodies => async url => { const c = new URL(url).searchParams.get('county'); const b = bodies[c]; if (b === 'down') throw new Error('down'); return { ok: true, json: async () => b }; };
test('edition check: ok, late (inside grace), missed, no edition, unreachable', async () => {
  const at = hm => Date.parse(`2026-12-09T${hm}:00-05:00`);
  const up = ed(), old = ed({ made_at_local: '2026-12-09 06:05' });
  const one = (county, bodies, now) => checkCounty({ base: 'https://w', county, fetchFn: mkFetch(bodies), now });
  assert.equal((await one('broome', { broome: up }, at('12:20'))).state, 'ok');
  assert.equal((await one('broome', { broome: old }, at('12:20'))).state, 'late');
  assert.equal((await one('broome', { broome: old }, at('13:30'))).state, 'missed');
  assert.equal((await one('tioga', { tioga: { edition: null } }, at('12:20'))).state, 'no_edition');
  assert.equal((await one('jefferson', { jefferson: 'down' }, at('12:20'))).state, 'unreachable');
  const all = await checkAll({ base: 'https://w', fetchFn: mkFetch({ broome: up, tioga: old, jefferson: up }), now: at('13:30') });
  assert.deepEqual(all.map(r => r.state), ['ok', 'missed', 'ok']);
});
