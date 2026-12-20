// A stand-in for Cloudflare D1 on top of Node's built-in SQLite, for local tests only.
import { DatabaseSync } from 'node:sqlite';
export function makeD1(schemaSql) {
  const db = new DatabaseSync(':memory:');
  db.exec(schemaSql);
  const fix = v => (v === undefined ? null : v);
  return {
    _db: db,
    prepare(sql) {
      let args = [];
      const st = {
        bind(...a) { args = a.map(fix); return st; },
        async run() { const r = db.prepare(sql).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; },
        async first() { return db.prepare(sql).get(...args) ?? null; },
        async all() { return { results: db.prepare(sql).all(...args) }; }
      };
      return st;
    }
  };
}
