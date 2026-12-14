// Broome Resources Hub: community backend (Cloudflare Worker + D1).
// Sign-in (username + password, no email, one-time recovery code), the review queue,
// and community groups. Nothing here is deployed. See README.md.
//
// Bindings (wrangler.toml): DB (D1 database). Optional vars: SESSION_DAYS, POST_DAYS, ALLOWED_ORIGIN.
//
// TWO FULLY SEPARATE SYSTEMS (Dan, Dec 6): the same code is deployed twice, each with its own database.
//   SYSTEM=community  -> Community Groups for residents. API at /api/,     cookie brh_session.
//   SYSTEM=business   -> Business & Professional Groups. API at /api/biz/, cookie brh_biz_session.
// Accounts, sessions, review queue, groups and reports never cross between the two.
const sys = env => {
  const business = env.SYSTEM === 'business';
  return {
    business,
    prefix: business ? '/api/biz' : '/api',
    cookie: business ? 'brh_biz_session' : 'brh_session',
    // Business groups take group requests and group news only. Residents also post volunteer requests and neighbor asks.
    kinds: business ? ['group_request', 'group_news'] : ['group_request', 'volunteer_request', 'neighbor_ask', 'group_news']
  };
};

const enc = new TextEncoder();
const now = () => new Date();
const iso = d => d.toISOString();
const addDays = (d, n) => new Date(d.getTime() + n * 864e5);
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const randomToken = (bytes = 32) => b64(crypto.getRandomValues(new Uint8Array(bytes)).buffer).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
const sha256 = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));

// PBKDF2-SHA256, 100k iterations (the Workers runtime limit).
async function pbkdf2(secret, saltB64) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
async function hashSecret(secret) { const salt = b64(crypto.getRandomValues(new Uint8Array(16)).buffer); return { hash: await pbkdf2(secret, salt), salt }; }
function safeEqual(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function checkSecret(secret, hash, salt) { return safeEqual(await pbkdf2(secret, salt), hash); }
// Recovery code: 4 groups of 4, no look-alike letters. Shown once, then only its hash is kept.
function recoveryCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(16)); return [0, 4, 8, 12].map(i => Array.from(r.slice(i, i + 4), x => A[x % A.length]).join('')).join('-'); }

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

// ---------- input checks ----------
const USERNAME = /^[a-zA-Z0-9_.-]{3,30}$/;
const ADDRESS = /\b\d{1,6}\s+[A-Za-z0-9.' ]+\s(st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|ct|court|pl|place|way|ter|terrace)\b/i;
function text(v, name, { min = 1, max = 500, optional = false } = {}) {
  if (v == null || v === '') { if (optional) return ''; throw new HttpError(400, `${name} is required`); }
  if (typeof v !== 'string') throw new HttpError(400, `${name} must be text`);
  const t = v.trim().replace(/\s+/g, ' ');
  if (t.length < min || t.length > max) throw new HttpError(400, `${name} must be ${min} to ${max} characters`);
  return t;
}
function noHomeAddress(v, name) { if (ADDRESS.test(v)) throw new HttpError(400, `${name} looks like a street address. Use a phone, email or link instead.`); return v; }
const TOWNS = ['Binghamton', 'Johnson City', 'Endicott', 'Vestal', 'Conklin', 'Kirkwood', 'Whitney Point', 'Deposit', 'Windsor', 'Chenango Bridge', 'Port Dickinson', 'Whole county', 'Online only', 'Remote / from home'];
const SECTORS = ['Retail & shops', 'Food & restaurants', 'Trades & contractors', 'Health & care', 'Professional services', 'Nonprofit & agency leaders', 'Farms & food producers', 'Arts & creative', 'Tech', 'Hiring & workforce', 'Other'];
function link(v) { if (!v) return ''; const t = text(v, 'Website', { max: 200 }); let u; try { u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); } catch { throw new HttpError(400, 'Website must be a web address'); } if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new HttpError(400, 'Website must be a web address'); return u.href; }
const oneOf = (v, list, name) => { if (!list.includes(v)) throw new HttpError(400, `${name} must be one of: ${list.join(', ')}`); return v; };

// Each kind of submission has its own fields. Returns the cleaned payload.
const KINDS = {
  group_request: b => ({
    kind: b._business ? 'business' : 'resident',
    sector: b._business ? oneOf(b.sector, SECTORS, 'Kind of business') : '',
    website: b._business ? link(b.website) : '',
    name: text(b.name, 'Group name', { min: 3, max: 80 }),
    purpose: text(b.purpose, 'What the group is for', { min: 10, max: 600 }),
    who_for: text(b.who_for, 'Who it is for', { optional: true, max: 120 }),
    area: oneOf(b.area, TOWNS, 'Area'),
    organizer: text(b.organizer, 'Organizer name', { min: 2, max: 60 }),
    visibility: oneOf(b.visibility, ['public', 'listed', 'unlisted'], 'Who can find it'),
    contact: noHomeAddress(text(b.contact, 'How to ask to join', { min: 5, max: 200 }), 'How to ask to join'),
    adult: b.adult === true ? true : (() => { throw new HttpError(400, 'Organizers must be 18 or older'); })()
  }),
  volunteer_request: b => ({
    org: text(b.org, 'Group or organization', { min: 2, max: 100 }),
    title: text(b.title, 'What you need', { min: 3, max: 100 }),
    count: Math.max(1, Math.min(500, parseInt(b.count, 10) || 1)),
    town: oneOf(b.town, TOWNS, 'Town'),
    when: text(b.when, 'When', { max: 120 }),
    how_often: oneOf(b.how_often, ['One-time', 'Every week', 'Every month', 'Flexible'], 'How often'),
    details: text(b.details, 'Details', { optional: true, max: 800 }),
    contact: noHomeAddress(text(b.contact, 'Public sign-up route', { min: 5, max: 200 }), 'Public sign-up route'),
    schedule: Array.isArray(b.schedule) ? b.schedule.slice(0, 14).filter(s => s && s.day >= 0 && s.day <= 6 && /^\d\d:\d\d$/.test(s.start) && /^\d\d:\d\d$/.test(s.end)).map(s => ({ day: s.day, start: s.start, end: s.end })) : []
  }),
  // Dan, Dec 6: residents can ask for a hand. First name only, public route only.
  neighbor_ask: b => ({
    first_name: text(b.first_name || 'A neighbor', 'First name', { max: 30 }),
    title: noHomeAddress(text(b.title, 'What you need help with', { min: 3, max: 100 }), 'What you need help with'),
    town: oneOf(b.town, TOWNS, 'Town'),
    when: text(b.when, 'When', { optional: true, max: 120 }),
    details: noHomeAddress(text(b.details, 'Details', { optional: true, max: 600 }), 'Details'),
    contact: noHomeAddress(text(b.contact, 'How helpers reach you', { min: 5, max: 200 }), 'How helpers reach you')
  }),
  group_news: b => ({
    headline: text(b.headline, 'The update', { min: 5, max: 140 }),
    details: text(b.details, 'Details', { optional: true, max: 600 })
  })
};
const slugify = s => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'group';

// ---------- helpers on the database ----------
async function rateLimit(env, key, max, perMinutes = 10) {
  const bucket = Math.floor(Date.now() / 60000 / perMinutes) * perMinutes; // window start, in unix minutes
  await env.DB.prepare('INSERT INTO rate_limits (key, window_start, hits) VALUES (?, ?, 1) ON CONFLICT(key, window_start) DO UPDATE SET hits = hits + 1').bind(key, bucket).run();
  const row = await env.DB.prepare('SELECT hits FROM rate_limits WHERE key = ? AND window_start = ?').bind(key, bucket).first();
  if (row && row.hits > max) throw new HttpError(429, 'Too many tries. Please wait a few minutes.');
}
const audit = (env, userId, action, detail) => env.DB.prepare('INSERT INTO audit_log (at, user_id, action, detail) VALUES (?, ?, ?, ?)').bind(iso(now()), userId ?? null, action, detail ? JSON.stringify(detail) : null).run();
const clientKey = req => req.headers.get('cf-connecting-ip') || 'local';

function cookie(env, token, days) {
  return `${sys(env).cookie}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.round(days * 86400)}`;
}
async function currentUser(req, env) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + sys(env).cookie + '=([^;]+)'));
  if (!m) return null;
  const row = await env.DB.prepare('SELECT u.id, u.username, u.role, u.disabled, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(await sha256(m[1])).first();
  if (!row || row.disabled || row.expires_at < iso(now())) return null;
  return { id: row.id, username: row.username, role: row.role };
}
const need = u => { if (!u) throw new HttpError(401, 'Please sign in'); return u; };
const reviewer = u => { need(u); if (u.role !== 'reviewer' && u.role !== 'admin') throw new HttpError(403, 'Reviewers only'); return u; };
async function startSession(env, userId) {
  const token = randomToken(), days = Number(env.SESSION_DAYS || 30);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(token), userId, iso(now()), iso(addDays(now(), days))).run();
  return cookie(env, token, days);
}
async function membership(env, groupId, userId) {
  if (!userId) return null;
  return env.DB.prepare('SELECT role, state FROM memberships WHERE group_id = ? AND user_id = ?').bind(groupId, userId).first();
}
const canRun = m => m && m.state === 'active' && (m.role === 'organizer' || m.role === 'moderator');

// ---------- routes ----------
const routes = [];
const on = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

// Sign-in
on('POST', '/api/auth/signup', async ({ req, env, body }) => {
  await rateLimit(env, 'signup:' + clientKey(req), 5, 60);
  const username = text(body.username, 'Username', { min: 3, max: 30 });
  if (!USERNAME.test(username)) throw new HttpError(400, 'Usernames use letters, numbers, dots, dashes and underscores only');
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 10) throw new HttpError(400, 'Password must be at least 10 characters');
  if (password.toLowerCase().includes(username.toLowerCase())) throw new HttpError(400, 'Password cannot contain your username');
  if (await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) throw new HttpError(409, 'That username is taken');
  const pw = await hashSecret(password), code = recoveryCode(), rc = await hashSecret(code);
  const r = await env.DB.prepare('INSERT INTO users (username, pw_hash, pw_salt, rc_hash, rc_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(username, pw.hash, pw.salt, rc.hash, rc.salt, iso(now())).run();
  const id = r.meta.last_row_id;
  await audit(env, id, 'signup');
  return json({ user: { id, username, role: 'member' }, recovery_code: code, note: 'Write this code down. It is the only way back in if you forget your password. It will not be shown again.' }, 201, { 'x-set-cookie': await startSession(env, id) });
});
on('POST', '/api/auth/login', async ({ req, env, body }) => {
  await rateLimit(env, 'login:' + clientKey(req), 10, 10);
  const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(String(body.username || '')).first();
  if (!u || u.disabled || !(await checkSecret(String(body.password || ''), u.pw_hash, u.pw_salt))) throw new HttpError(401, 'Username or password is wrong');
  return json({ user: { id: u.id, username: u.username, role: u.role } }, 200, { 'x-set-cookie': await startSession(env, u.id) });
});
on('POST', '/api/auth/logout', async ({ req, env }) => {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + sys(env).cookie + '=([^;]+)'));
  if (m) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(m[1])).run();
  return json({ ok: true }, 200, { 'x-set-cookie': cookie(env, '', 0) });
});
on('GET', '/api/auth/me', async ({ user }) => json({ user }));
on('POST', '/api/auth/recover', async ({ req, env, body }) => {
  await rateLimit(env, 'recover:' + clientKey(req), 5, 60);
  const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(String(body.username || '')).first();
  const code = String(body.recovery_code || '').toUpperCase().replace(/\s/g, '');
  if (!u || u.disabled || !(await checkSecret(code, u.rc_hash, u.rc_salt))) throw new HttpError(401, 'Username or recovery code is wrong');
  const password = typeof body.new_password === 'string' ? body.new_password : '';
  if (password.length < 10) throw new HttpError(400, 'Password must be at least 10 characters');
  const pw = await hashSecret(password), next = recoveryCode(), rc = await hashSecret(next);
  await env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, rc_hash = ?, rc_salt = ? WHERE id = ?').bind(pw.hash, pw.salt, rc.hash, rc.salt, u.id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run(); // sign out everywhere else
  await audit(env, u.id, 'recover');
  return json({ user: { id: u.id, username: u.username, role: u.role }, recovery_code: next, note: 'Your old recovery code no longer works. Write this new one down.' }, 200, { 'x-set-cookie': await startSession(env, u.id) });
});

// ---------- Pages adapter (desk, Dec 8, 2026): auth-only dispatch for /api/auth/* ----------
// Otis's handlers return the session cookie in an x-set-cookie header (his test
// harness translated it). Here it becomes a real Set-Cookie header. The D1
// binding is COMMUNITY (falls back to DB). Groups endpoints are NOT routed:
// only the five auth routes registered above exist in this build.
export async function handleAuth(req, env0) {
  const env = { ...env0, DB: env0.COMMUNITY || env0.DB };
  if (!env.DB) return json({ error: 'Sign-in is not switched on yet' }, 503);
  const url = new URL(req.url);
  if (!url.pathname.startsWith('/api/auth/')) return json({ error: 'Not found' }, 404);
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && origin !== url.origin) return json({ error: 'Not allowed from another site' }, 403);
  }
  try {
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.re);
      if (!m) continue;
      let body = {};
      if (req.method === 'POST') { try { body = await req.json(); } catch { body = {}; } if (!body || typeof body !== 'object') body = {}; }
      const user = await currentUser(req, env);
      const resp = await r.fn({ req, env, url, body, user, params: m.groups || {} });
      const xc = resp.headers.get('x-set-cookie');
      if (!xc) return resp;
      const h = new Headers(resp.headers); h.delete('x-set-cookie'); h.append('Set-Cookie', xc);
      return new Response(resp.body, { status: resp.status, headers: h });
    }
    return json({ error: 'Not found' }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong on our side' }, 500);
  }
}
