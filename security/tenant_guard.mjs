// Reference implementation of the tenant-isolation rule in docs/CLIENT_ISOLATION_ARCHITECTURE.md. PROPOSAL: used by nothing live.
// The rule: a storage handle is created FROM a verified tenant id and can only ever see that tenant's keys. Code never passes a tenant id per call.
export const ROLES = { owner: ['read', 'write', 'export', 'delete', 'admin'], editor: ['read', 'write'], viewer: ['read'], agent_readonly: ['read'] };
const TENANT_RE = /^[a-z0-9][a-z0-9-]{2,40}$/;
export function openTenantStore(backing, session) {
  if (!session || !TENANT_RE.test(session.tenant || '')) throw new Error('no verified tenant');
  const allowed = ROLES[session.role]; if (!allowed) throw new Error('unknown role');
  const prefix = session.tenant + '/';
  const need = (p) => { if (!allowed.includes(p)) throw new Error('role ' + session.role + ' may not ' + p); };
  const key = (k) => { if (typeof k !== 'string' || !k || k.includes('..') || k.startsWith('/') || k.includes('\0') || k.includes(':') ) throw new Error('bad key'); return prefix + k; };
  const audit = (action, k) => backing.audit?.({ tenant: session.tenant, actor: session.actor, role: session.role, action, key: k, at: new Date().toISOString() });
  return {
    get(k) { need('read'); audit('read', k); return backing.get(key(k)); },
    put(k, v) { need('write'); audit('write', k); return backing.put(key(k), v); },
    list() { need('read'); audit('list', ''); return backing.list(prefix).map(x => x.slice(prefix.length)); },
    delete(k) { need('delete'); audit('delete', k); return backing.delete(key(k)); },
    exportAll() { need('export'); audit('export', ''); return Object.fromEntries(backing.list(prefix).map(x => [x.slice(prefix.length), backing.get(x)])); },
  };
}
export function memoryBacking() {
  const m = new Map(), log = [];
  return { get: k => m.get(k), put: (k, v) => void m.set(k, v), delete: k => void m.delete(k), list: p => [...m.keys()].filter(k => k.startsWith(p)), audit: e => log.push(e), _log: log, _m: m };
}
