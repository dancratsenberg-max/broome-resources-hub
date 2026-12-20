import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openTenantStore, memoryBacking } from '../security/tenant_guard.mjs';
const mk = () => { const b = memoryBacking(); const s = (tenant, role = 'owner', actor = 'u') => openTenantStore(b, { tenant, role, actor }); return { b, s }; };
test('a tenant cannot read, list or export another tenant\'s data', () => {
  const { s } = mk(); s('acme-co').put('clients/1', 'secret-A'); s('beta-llc').put('clients/1', 'secret-B');
  assert.equal(s('beta-llc').get('clients/1'), 'secret-B'); assert.deepEqual(s('beta-llc').list(), ['clients/1']);
  assert.deepEqual(Object.values(s('beta-llc').exportAll()), ['secret-B']);
});
test('path tricks cannot escape the tenant prefix', () => {
  const { s } = mk(); s('acme-co').put('x', 'A');
  for (const k of ['../acme-co/x', '/acme-co/x', 'acme-co:x', 'a\0b', '']) assert.throws(() => s('beta-llc').get(k), /bad key/, JSON.stringify(k));
});
test('no verified tenant, or a malformed one, opens nothing', () => {
  const { b } = mk();
  for (const sess of [null, {}, { tenant: '', role: 'owner' }, { tenant: '../x', role: 'owner' }, { tenant: 'ACME', role: 'owner' }, { tenant: 'a b', role: 'owner' }]) assert.throws(() => openTenantStore(b, sess), /tenant/);
});
test('roles: viewer and read-only agent cannot write; only owner deletes or exports; unknown role refused', () => {
  const { s } = mk(); s('acme-co').put('k', 'v');
  assert.throws(() => s('acme-co', 'viewer').put('k', 'x'), /may not write/); assert.throws(() => s('acme-co', 'agent_readonly').put('k', 'x'), /may not write/);
  assert.throws(() => s('acme-co', 'editor').delete('k'), /may not delete/); assert.throws(() => s('acme-co', 'editor').exportAll(), /may not export/);
  assert.equal(s('acme-co', 'viewer').get('k'), 'v'); assert.throws(() => s('acme-co', 'root'), /unknown role/);
});
test('every access is audited with tenant, actor, role and action; values are never logged', () => {
  const { b, s } = mk(); const t = s('acme-co', 'owner', 'dan'); t.put('k', 'TOPSECRET'); t.get('k'); t.delete('k');
  assert.deepEqual(b._log.map(e => e.action), ['write', 'read', 'delete']); assert.ok(b._log.every(e => e.tenant === 'acme-co' && e.actor === 'dan'));
  assert.doesNotMatch(JSON.stringify(b._log), /TOPSECRET/);
});
