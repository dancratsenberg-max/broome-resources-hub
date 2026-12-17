// Resource Hubs (Broome, Tioga, Jefferson): community backend (Cloudflare Worker + D1).
// Sign-in (username + password, no email, one-time recovery code), the review queue,
// and community groups. LIVE on Pages from Dec 16, 2026 (Sarge, Dan's go): functions/api/{groups,me,invites,handover,public,review,admin,reports,submissions} route here.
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
// Dec 17 Sarge: one backend for all three Hubs. Each Hub's groups and posts carry its county (column 'county').
const TOWNS_BY = {
  tioga: ['Owego', 'Waverly', 'Candor', 'Newark Valley', 'Spencer', 'Apalachin', 'Nichols', 'Barton', 'Berkshire', 'Richford', 'Tioga Center', 'Whole county', 'Online only', 'Remote / from home'],
  jefferson: ['Watertown', 'Carthage', 'Clayton', 'Alexandria Bay', 'Sackets Harbor', 'Adams', 'Dexter', 'Cape Vincent', 'Evans Mills', 'Fort Drum', 'Theresa', 'Black River', 'Brownville', 'Chaumont', 'Philadelphia', 'Antwerp', 'Whole county', 'Online only', 'Remote / from home'],
};
let TOWNS = TOWNS_BY.broome = ['Binghamton', 'Johnson City', 'Endicott', 'Vestal', 'Conklin', 'Kirkwood', 'Whitney Point', 'Deposit', 'Windsor', 'Chenango Bridge', 'Port Dickinson', 'Whole county', 'Online only', 'Remote / from home'];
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

// Submissions (the review queue)
on('POST', '/api/submissions', async ({ req, env, body, user }) => {
  const kind = oneOf(body.kind, sys(env).kinds, 'kind');
  if (kind === 'group_request' || kind === 'group_news') need(user);
  await rateLimit(env, 'submit:' + (user ? 'u' + user.id : clientKey(req)), 8, 60);
  const payload = KINDS[kind]({ ...(body.payload || {}), _business: sys(env).business });
  let groupId = null;
  if (kind === 'group_news') {
    const g = await env.DB.prepare('SELECT id FROM groups WHERE slug = ? AND status = ?').bind(String(body.group || ''), 'active').first();
    if (!g || !canRun(await membership(env, g.id, user.id))) throw new HttpError(403, 'Only a group\'s organizers can post its news');
    groupId = g.id;
  }
  const days = Math.max(1, Math.min(60, Number(body.days) || Number(env.POST_DAYS || 30)));
  const r = await env.DB.prepare('INSERT INTO submissions (kind, user_id, group_id, payload, created_at, expires_at, county) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(kind, user ? user.id : null, groupId, JSON.stringify(payload), iso(now()), iso(addDays(now(), days)), env.COUNTY).run();
  return json({ id: r.meta.last_row_id, status: 'pending', message: 'Thanks. The Hub checks every post before it goes up, usually within a day.' }, 201);
});
on('GET', '/api/public/:kind', async ({ env, params, url }) => {
  const kind = oneOf(params.kind, sys(env).kinds.filter(k => k !== 'group_request'), 'kind');
  const town = url.searchParams.get('town');
  const rows = (await env.DB.prepare(`SELECT s.id, s.payload, s.created_at, s.expires_at, g.slug AS group_slug, g.name AS group_name FROM submissions s LEFT JOIN groups g ON g.id = s.group_id
    WHERE s.kind = ? AND s.status = 'approved' AND s.expires_at > ? AND s.county = ?
    AND (SELECT COUNT(*) FROM reports r WHERE r.submission_id = s.id AND r.resolved = 0) < 3
    ORDER BY s.created_at DESC LIMIT 200`).bind(kind, iso(now()), env.COUNTY).all()).results;
  const items = rows.map(r => ({ id: r.id, posted: r.created_at, comes_down: r.expires_at, group: r.group_slug ? { slug: r.group_slug, name: r.group_name } : undefined, ...JSON.parse(r.payload) }))
    .filter(i => !town || i.town === town);
  return json({ items });
});
on('POST', '/api/submissions/:id/withdraw', async ({ env, params, user }) => {
  need(user);
  const r = await env.DB.prepare("UPDATE submissions SET status = 'withdrawn' WHERE id = ? AND user_id = ? AND status IN ('pending','approved')").bind(params.id, user.id).run();
  if (!r.meta.changes) throw new HttpError(404, 'Not found');
  return json({ ok: true });
});
on('POST', '/api/reports', async ({ req, env, body, user }) => {
  const reason = text(body.reason, 'Reason', { min: 3, max: 300 });
  const key = user ? 'u' + user.id : await sha256(clientKey(req));
  await rateLimit(env, 'report:' + key, 10, 60);
  const sid = body.submission_id ? Number(body.submission_id) : null;
  const gid = body.group ? (await env.DB.prepare('SELECT id FROM groups WHERE slug = ?').bind(String(body.group)).first())?.id : null;
  if (!sid && !gid) throw new HttpError(400, 'Say what you are reporting');
  const dup = await env.DB.prepare('SELECT 1 FROM reports WHERE reporter_key = ? AND (submission_id IS ? AND group_id IS ?) AND post_id IS NULL AND resolved = 0').bind(key, sid, gid ?? null).first();
  if (!dup) await env.DB.prepare('INSERT INTO reports (submission_id, group_id, reason, reporter_key, created_at) VALUES (?, ?, ?, ?, ?)').bind(sid, gid ?? null, reason, key, iso(now())).run();
  return json({ ok: true, message: 'Thanks. A reviewer will look at it.' }, 201);
});

// Reviewer tools
on('GET', '/api/review/queue', async ({ env, user, url }) => {
  reviewer(user);
  const status = url.searchParams.get('status') || 'pending';
  const rows = (await env.DB.prepare('SELECT s.*, u.username FROM submissions s LEFT JOIN users u ON u.id = s.user_id WHERE s.status = ? ORDER BY s.created_at ASC LIMIT 200').bind(status).all()).results;
  const reports = (await env.DB.prepare('SELECT r.*, p.body AS post_body, g.name AS group_name FROM reports r LEFT JOIN posts p ON p.id = r.post_id LEFT JOIN groups g ON g.id = r.group_id WHERE r.resolved = 0 ORDER BY r.created_at ASC LIMIT 200').all()).results;
  return json({ items: rows.map(r => ({ ...r, payload: JSON.parse(r.payload) })), reports });
});
on('POST', '/api/review/:id', async ({ env, user, params, body }) => {
  reviewer(user);
  const action = oneOf(body.action, ['approve', 'reject'], 'action');
  const note = text(body.note, 'Note', { optional: true, max: 300 });
  const s = await env.DB.prepare("SELECT * FROM submissions WHERE id = ? AND status = 'pending'").bind(params.id).first();
  if (!s) throw new HttpError(404, 'Nothing pending with that number');
  let group;
  if (action === 'approve' && s.kind === 'group_request') {
    const p = JSON.parse(s.payload);
    let slug = slugify(p.name), n = 1;
    while (await env.DB.prepare('SELECT 1 FROM groups WHERE slug = ?').bind(slug).first()) slug = slugify(p.name) + '-' + (++n);
    const g = await env.DB.prepare('INSERT INTO groups (slug, kind, sector, website, name, purpose, who_for, area, visibility, contact, created_at, from_submission, county) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(slug, p.kind || 'resident', p.sector || null, p.website || null, p.name, p.purpose, p.who_for || null, p.area, p.visibility, p.contact, iso(now()), s.id, s.county || 'broome').run();
    if (s.user_id) await env.DB.prepare("INSERT INTO memberships (group_id, user_id, role, state, created_at) VALUES (?, ?, 'organizer', 'active', ?)").bind(g.meta.last_row_id, s.user_id, iso(now())).run();
    group = { slug };
  }
  await env.DB.prepare('UPDATE submissions SET status = ?, reviewed_at = ?, reviewed_by = ?, review_note = ? WHERE id = ?').bind(action === 'approve' ? 'approved' : 'rejected', iso(now()), user.id, note || null, s.id).run();
  await audit(env, user.id, 'review:' + action, { id: s.id, kind: s.kind });
  return json({ ok: true, group });
});
on('POST', '/api/review/reports/:id/resolve', async ({ env, user, params, body }) => {
  reviewer(user);
  const r = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!r) throw new HttpError(404, 'Not found');
  if (body.take_down && r.submission_id) await env.DB.prepare("UPDATE submissions SET status = 'rejected', review_note = 'Taken down after a report' WHERE id = ?").bind(r.submission_id).run();
  if (body.take_down && r.post_id) await env.DB.prepare('UPDATE posts SET removed = 1 WHERE id = ?').bind(r.post_id).run();
  else if (body.take_down && r.group_id) await env.DB.prepare("UPDATE groups SET status = 'paused' WHERE id = ?").bind(r.group_id).run();
  if (r.post_id) await env.DB.prepare('UPDATE reports SET resolved = 1 WHERE post_id = ?').bind(r.post_id).run();
  else await env.DB.prepare('UPDATE reports SET resolved = 1 WHERE (submission_id IS ? AND group_id IS ? AND post_id IS NULL)').bind(r.submission_id, r.group_id).run();
  await audit(env, user.id, 'report:resolve', { id: r.id, take_down: !!body.take_down });
  return json({ ok: true });
});

// Groups
const groupCard = g => ({ slug: g.slug, kind: g.kind, sector: g.sector || undefined, website: g.website || undefined, name: g.name, purpose: g.purpose, who_for: g.who_for, area: g.area, visibility: g.visibility, contact: g.contact, members: g.members ?? undefined });
on('GET', '/api/groups', async ({ env, url }) => {
  const q = (url.searchParams.get('q') || '').toLowerCase(), area = url.searchParams.get('area'), kind = url.searchParams.get('kind'), sector = url.searchParams.get('sector');
  const rows = (await env.DB.prepare("SELECT g.*, (SELECT COUNT(*) FROM memberships m WHERE m.group_id = g.id AND m.state = 'active') AS members FROM groups g WHERE g.status = 'active' AND g.visibility IN ('public','listed') AND g.county = ? ORDER BY g.name").bind(env.COUNTY).all()).results;
  return json({ sectors: SECTORS, groups: rows.filter(g => (!area || g.area === area) && (!kind || g.kind === kind) && (!sector || g.sector === sector) && (!q || (g.name + ' ' + g.purpose + ' ' + (g.who_for || '')).toLowerCase().includes(q))).map(groupCard) });
});
async function loadGroup(env, slug, user) {
  const g = await env.DB.prepare("SELECT g.*, (SELECT COUNT(*) FROM memberships m WHERE m.group_id = g.id AND m.state = 'active') AS members FROM groups g WHERE g.slug = ? AND g.status = 'active'").bind(slug).first();
  if (!g) throw new HttpError(404, 'Group not found');
  const m = await membership(env, g.id, user?.id);
  if (g.visibility === 'unlisted' && !(m && m.state === 'active')) throw new HttpError(404, 'Group not found');
  return { g, m };
}
// Dec 16, 2026 (Dan: "people can't actually start a group"): anyone signed in can start a group right away and becomes its organizer.
// Reports still apply (three open reports hide it), and Hub admins can pause it.
on('POST', '/api/groups', async ({ req, env, user, body }) => {
  need(user);
  await rateLimit(env, 'group-create:' + user.id, 3, 24 * 60);
  const p = KINDS.group_request({ ...body, organizer: body.organizer || user.username, _business: sys(env).business });
  let slug = slugify(p.name), n = 1;
  while (await env.DB.prepare('SELECT 1 FROM groups WHERE slug = ?').bind(slug).first()) slug = slugify(p.name) + '-' + (++n);
  const g = await env.DB.prepare('INSERT INTO groups (slug, kind, sector, website, name, purpose, who_for, area, visibility, contact, created_at, hub_held, county) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)').bind(slug, p.kind, p.sector || null, p.website || null, p.name, p.purpose, p.who_for || null, p.area, p.visibility, p.contact, iso(now()), env.COUNTY).run();
  await env.DB.prepare("INSERT INTO memberships (group_id, user_id, role, state, created_at) VALUES (?, ?, 'organizer', 'active', ?)").bind(g.meta.last_row_id, user.id, iso(now())).run();
  await audit(env, user.id, 'group:create', { slug });
  if (env.NOTIFY_HOOK) { try { await fetch(env.NOTIFY_HOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ county: env.COUNTY || 'broome', kind: 'group_request', id: 'group ' + slug, title: p.name + ' (started, live now)', text: 'A new group was started on the Hub and is live now.\nName: ' + p.name + '\nFor: ' + p.purpose + '\nArea: ' + p.area + '\nWho can find it: ' + p.visibility + '\nOrganizer account: ' + user.username + '\nPage: /community/group.html?g=' + slug, reply_email: '' }) }); } catch {} }
  return json({ group: { slug } }, 201);
});
on('GET', '/api/groups/:slug', async ({ env, params, user }) => {
  const { g, m } = await loadGroup(env, params.slug, user);
  const news = (await env.DB.prepare("SELECT id, payload, created_at, expires_at FROM submissions WHERE group_id = ? AND kind = 'group_news' AND status = 'approved' AND expires_at > ? ORDER BY created_at DESC LIMIT 20").bind(g.id, iso(now())).all()).results.map(r => ({ id: r.id, posted: r.created_at, comes_down: r.expires_at, ...JSON.parse(r.payload) }));
  const out = { group: { ...groupCard(g), about: g.about || '', meets: g.meets || '', links: JSON.parse(g.links || '[]'), cover: g.cover || 'river' }, news, you: m ? { role: m.role, state: m.state } : null };
  if (canRun(m)) {
    out.join_requests = (await env.DB.prepare("SELECT u.username, m.created_at FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND m.state = 'requested'").bind(g.id).all()).results;
    out.members = (await env.DB.prepare("SELECT u.username, m.role FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND m.state = 'active' ORDER BY m.role, u.username").bind(g.id).all()).results;
  }
  return json(out);
});
on('POST', '/api/groups/:slug/join', async ({ env, params, user }) => {
  need(user);
  const { g, m } = await loadGroup(env, params.slug, user);
  if (m) return json({ state: m.state });
  if (g.visibility !== 'public') throw new HttpError(403, 'This group joins by invitation. Ask the organizer: ' + g.contact);
  await env.DB.prepare("INSERT INTO memberships (group_id, user_id, role, state, created_at) VALUES (?, ?, 'member', 'requested', ?)").bind(g.id, user.id, iso(now())).run();
  return json({ state: 'requested', message: 'Asked. The organizer will let you in.' }, 201);
});
on('POST', '/api/groups/:slug/leave', async ({ env, params, user }) => {
  need(user);
  const { g, m } = await loadGroup(env, params.slug, user);
  if (m && m.role === 'organizer') {
    const others = await env.DB.prepare("SELECT COUNT(*) AS n FROM memberships WHERE group_id = ? AND role = 'organizer' AND state = 'active' AND user_id != ?").bind(g.id, user.id).first();
    if (!others.n) throw new HttpError(409, 'Name another organizer before you leave, so the group is not left without one');
  }
  await env.DB.prepare('DELETE FROM memberships WHERE group_id = ? AND user_id = ?').bind(g.id, user.id).run();
  return json({ ok: true });
});
on('POST', '/api/groups/:slug/members', async ({ env, params, user, body }) => {
  need(user);
  const { g, m } = await loadGroup(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const action = oneOf(body.action, ['approve', 'decline', 'remove', 'make_moderator', 'make_organizer', 'make_member'], 'action');
  const target = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(String(body.username || '')).first();
  if (!target) throw new HttpError(404, 'No such member');
  if (action.startsWith('make_') && m.role !== 'organizer') throw new HttpError(403, 'Only organizers can change roles');
  const sql = {
    approve: "UPDATE memberships SET state = 'active' WHERE group_id = ? AND user_id = ? AND state = 'requested'",
    decline: "DELETE FROM memberships WHERE group_id = ? AND user_id = ? AND state = 'requested'",
    remove: "DELETE FROM memberships WHERE group_id = ? AND user_id = ? AND role != 'organizer'",
    make_moderator: "UPDATE memberships SET role = 'moderator' WHERE group_id = ? AND user_id = ? AND state = 'active'",
    make_organizer: "UPDATE memberships SET role = 'organizer' WHERE group_id = ? AND user_id = ? AND state = 'active'",
    make_member: "UPDATE memberships SET role = 'member' WHERE group_id = ? AND user_id = ? AND state = 'active' AND user_id != " + Number(user.id)
  }[action];
  const r = await env.DB.prepare(sql).bind(g.id, target.id).run();
  if (!r.meta.changes) throw new HttpError(409, 'Nothing changed');
  await audit(env, user.id, 'group:' + action, { group: g.slug, username: body.username });
  return json({ ok: true });
});
on('POST', '/api/groups/:slug/invites', async ({ env, params, user, body }) => {
  need(user);
  const { g, m } = await loadGroup(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const token = randomToken(18), days = Math.max(1, Math.min(30, Number(body.days) || 7)), uses = Math.max(1, Math.min(200, Number(body.uses) || 25));
  await env.DB.prepare('INSERT INTO invites (token_hash, group_id, created_by, created_at, expires_at, uses_left) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha256(token), g.id, user.id, iso(now()), iso(addDays(now(), days)), uses).run();
  return json({ token, expires_in_days: days, uses }, 201);
});
on('POST', '/api/groups/:slug/invites/revoke', async ({ env, params, user, body }) => {
  need(user);
  const { g, m } = await loadGroup(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  await env.DB.prepare('UPDATE invites SET revoked = 1 WHERE group_id = ? AND token_hash = ?').bind(g.id, await sha256(String(body.token || ''))).run();
  return json({ ok: true });
});
on('POST', '/api/invites/:token/accept', async ({ env, params, user }) => {
  need(user);
  const inv = await env.DB.prepare('SELECT i.*, g.slug, g.name FROM invites i JOIN groups g ON g.id = i.group_id WHERE i.token_hash = ? AND g.status = ?').bind(await sha256(params.token), 'active').first();
  if (!inv || inv.revoked || inv.uses_left < 1 || inv.expires_at < iso(now())) throw new HttpError(410, 'This invite has expired or was turned off. Ask the organizer for a new one.');
  await env.DB.prepare("INSERT INTO memberships (group_id, user_id, role, state, created_at) VALUES (?, ?, 'member', 'active', ?) ON CONFLICT(group_id, user_id) DO UPDATE SET state = 'active'").bind(inv.group_id, user.id, iso(now())).run();
  await env.DB.prepare('UPDATE invites SET uses_left = uses_left - 1 WHERE token_hash = ?').bind(inv.token_hash).run();
  return json({ group: { slug: inv.slug, name: inv.name } });
});
on('GET', '/api/me/groups', async ({ env, user }) => {
  need(user);
  const rows = (await env.DB.prepare('SELECT g.slug, g.name, g.area, m.role, m.state FROM memberships m JOIN groups g ON g.id = m.group_id WHERE m.user_id = ? ORDER BY g.name').bind(user.id).all()).results;
  const mine = (await env.DB.prepare("SELECT id, kind, status, created_at, expires_at, payload FROM submissions WHERE user_id = ? AND status IN ('pending','approved','rejected') ORDER BY created_at DESC LIMIT 50").bind(user.id).all()).results.map(r => ({ ...r, payload: JSON.parse(r.payload) }));
  return json({ groups: rows, posts: mine });
});

// ---------- Group spaces (Dan, Dec 6) ----------
// Each group has a private space only its active members can open: a message board, partner rooms shared
// with other groups (coalitions, associations), and the group's own page, which organizers edit.
// The Hub can set a group up itself and hand it to the group's leaders with a one-time link.
const COVERS = ['river', 'garden', 'downtown', 'hills', 'carousel', 'market', 'library', 'workshop'];
const member = m => m && m.state === 'active';
async function space(env, slug, user) {
  need(user);
  const { g, m } = await loadGroup(env, slug, user);
  if (!member(m)) throw new HttpError(403, 'Only members can open this group\'s space');
  return { g, m };
}
const postRow = p => ({ id: p.id, body: p.removed ? '' : p.body, removed: !!p.removed, pinned: !!p.pinned, reply_to: p.reply_to || undefined, by: p.username || 'Former member', group: p.group_name || undefined, posted: p.created_at });
const HIDE = 'AND (SELECT COUNT(*) FROM reports r WHERE r.post_id = p.id AND r.resolved = 0) < 3';
async function roomFor(env, g, id) {
  const rg = await env.DB.prepare('SELECT r.id, r.name, r.started_by, rg.state FROM rooms r JOIN room_groups rg ON rg.room_id = r.id WHERE r.id = ? AND rg.group_id = ?').bind(id, g.id).first();
  if (!rg) throw new HttpError(404, 'Room not found');
  return rg;
}
function cleanLinks(v) {
  if (!Array.isArray(v)) return [];
  // Dec 16 (Dan: clerks use a lot of the same websites): up to 24 quick links, each with an optional shelf name
  return v.slice(0, 24).filter(l => l && l.url).map(l => ({ label: text(l.label || 'Link', 'Link name', { max: 40 }), url: link(l.url), section: text(l.section, 'Shelf name', { optional: true, max: 40 }) }));
}

on('GET', '/api/groups/:slug/space', async ({ env, params, user }) => {
  const { g, m } = await space(env, params.slug, user);
  const posts = (await env.DB.prepare(`SELECT p.*, u.username FROM posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.group_id = ? AND p.room_id IS NULL ${HIDE} ORDER BY p.pinned DESC, p.created_at DESC LIMIT 100`).bind(g.id).all()).results.map(postRow);
  const rooms = (await env.DB.prepare(`SELECT r.id, r.name, rg.state, (SELECT name FROM groups WHERE id = r.started_by) AS started_by,
      (SELECT group_concat(g2.name, ' · ') FROM room_groups x JOIN groups g2 ON g2.id = x.group_id WHERE x.room_id = r.id AND x.state = 'active') AS groups
    FROM rooms r JOIN room_groups rg ON rg.room_id = r.id WHERE rg.group_id = ? ORDER BY rg.state DESC, r.name`).bind(g.id).all()).results;
  const members = (await env.DB.prepare("SELECT u.username, m.role FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND m.state = 'active' ORDER BY CASE m.role WHEN 'organizer' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END, u.username").bind(g.id).all()).results;
  return json({ group: { ...groupCard(g), about: g.about || '', meets: g.meets || '', links: JSON.parse(g.links || '[]'), cover: g.cover || 'river', hub_held: !!g.hub_held }, you: { role: m.role, username: user.username }, posts, rooms: rooms.filter(r => r.state === 'active' || canRun(m)), members, covers: COVERS });
});
on('POST', '/api/groups/:slug/space/posts', async ({ env, params, user, body }) => {
  const { g } = await space(env, params.slug, user);
  await rateLimit(env, 'post:u' + user.id, 30, 10);
  const msg = text(body.body, 'Message', { max: 2000 });
  const reply = body.reply_to ? (await env.DB.prepare('SELECT id FROM posts WHERE id = ? AND group_id = ? AND room_id IS NULL').bind(body.reply_to, g.id).first())?.id : null;
  const r = await env.DB.prepare('INSERT INTO posts (group_id, user_id, body, reply_to, created_at) VALUES (?, ?, ?, ?, ?)').bind(g.id, user.id, msg, reply ?? null, iso(now())).run();
  return json({ id: r.meta.last_row_id }, 201);
});
async function ownPost(env, g, id) {
  const p = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Message not found');
  // Messages in a partner room can be removed by the poster or by organizers of the poster's group.
  if (p.group_id !== g.id) throw new HttpError(404, 'Message not found');
  return p;
}
on('POST', '/api/groups/:slug/space/posts/:id/remove', async ({ env, params, user }) => {
  const { g, m } = await space(env, params.slug, user);
  const p = await ownPost(env, g, params.id);
  if (p.user_id !== user.id && !canRun(m)) throw new HttpError(403, 'Only the person who wrote it, or an organizer, can remove it');
  await env.DB.prepare('UPDATE posts SET removed = 1 WHERE id = ?').bind(p.id).run();
  await audit(env, user.id, 'post:remove', { group: g.slug, id: p.id });
  return json({ ok: true });
});
on('POST', '/api/groups/:slug/space/posts/:id/pin', async ({ env, params, user }) => {
  const { g, m } = await space(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const p = await ownPost(env, g, params.id);
  if (p.room_id) throw new HttpError(400, 'Only messages in your own space can be pinned');
  await env.DB.prepare('UPDATE posts SET pinned = 1 - pinned WHERE id = ?').bind(p.id).run();
  return json({ ok: true });
});
on('POST', '/api/groups/:slug/space/posts/:id/report', async ({ env, params, user, body }) => {
  const { g } = await space(env, params.slug, user);
  const reason = text(body.reason, 'Reason', { min: 3, max: 300 });
  const p = await env.DB.prepare('SELECT p.id FROM posts p LEFT JOIN room_groups rg ON rg.room_id = p.room_id AND rg.group_id = ? AND rg.state = \'active\' WHERE p.id = ? AND ((p.room_id IS NULL AND p.group_id = ?) OR rg.group_id IS NOT NULL)').bind(g.id, params.id, g.id).first();
  if (!p) throw new HttpError(404, 'Message not found');
  const key = 'u' + user.id;
  if (!(await env.DB.prepare('SELECT 1 FROM reports WHERE reporter_key = ? AND post_id = ? AND resolved = 0').bind(key, p.id).first()))
    await env.DB.prepare('INSERT INTO reports (post_id, group_id, reason, reporter_key, created_at) VALUES (?, ?, ?, ?, ?)').bind(p.id, g.id, reason, key, iso(now())).run();
  return json({ ok: true, message: 'Thanks. A Hub reviewer will look at it.' }, 201);
});

// The group's own page
on('POST', '/api/groups/:slug/page', async ({ env, params, user, body }) => {
  const { g, m } = await space(env, params.slug, user);
  if (m.role !== 'organizer') throw new HttpError(403, 'Only organizers can change the group page');
  const v = {
    purpose: body.purpose != null ? text(body.purpose, 'What the group is for', { min: 10, max: 600 }) : g.purpose,
    about: text(body.about, 'About', { optional: true, max: 2000 }),
    meets: noHomeAddress(text(body.meets, 'When and where you meet', { optional: true, max: 200 }), 'When and where you meet'),
    contact: body.contact != null ? noHomeAddress(text(body.contact, 'How to ask to join', { min: 5, max: 200 }), 'How to ask to join') : g.contact,
    visibility: body.visibility != null ? oneOf(body.visibility, ['public', 'listed', 'unlisted'], 'Who can find it') : g.visibility,
    links: JSON.stringify(cleanLinks(body.links)),
    cover: body.cover ? oneOf(body.cover, COVERS, 'Cover picture') : (g.cover || 'river')
  };
  await env.DB.prepare('UPDATE groups SET purpose = ?, about = ?, meets = ?, contact = ?, visibility = ?, links = ?, cover = ? WHERE id = ?').bind(v.purpose, v.about, v.meets, v.contact, v.visibility, v.links, v.cover, g.id).run();
  await audit(env, user.id, 'group:page', { group: g.slug });
  return json({ ok: true });
});

// Partner rooms: groups talking to other groups
on('POST', '/api/groups/:slug/rooms', async ({ env, params, user, body }) => {
  const { g, m } = await space(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const name = text(body.name, 'Room name', { min: 3, max: 80 });
  const r = await env.DB.prepare('INSERT INTO rooms (name, started_by, created_at) VALUES (?, ?, ?)').bind(name, g.id, iso(now())).run();
  const id = r.meta.last_row_id;
  await env.DB.prepare("INSERT INTO room_groups (room_id, group_id, state, created_at) VALUES (?, ?, 'active', ?)").bind(id, g.id, iso(now())).run();
  for (const s of (Array.isArray(body.invite) ? body.invite : []).slice(0, 20)) await inviteGroup(env, id, g, s);
  await audit(env, user.id, 'room:create', { group: g.slug, id });
  return json({ id }, 201);
});
async function inviteGroup(env, roomId, from, slug) {
  const t = await env.DB.prepare("SELECT id FROM groups WHERE slug = ? AND status = 'active' AND visibility IN ('public','listed')").bind(String(slug)).first();
  if (!t) throw new HttpError(404, 'No listed group called ' + slug);
  if (t.id === from.id) return;
  await env.DB.prepare("INSERT OR IGNORE INTO room_groups (room_id, group_id, state, created_at) VALUES (?, ?, 'invited', ?)").bind(roomId, t.id, iso(now())).run();
}
on('POST', '/api/groups/:slug/rooms/:id/invite', async ({ env, params, user, body }) => {
  const { g, m } = await space(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const r = await roomFor(env, g, params.id);
  if (r.state !== 'active') throw new HttpError(403, 'Say yes to the room first');
  await inviteGroup(env, r.id, g, body.group);
  return json({ ok: true });
});
on('POST', '/api/groups/:slug/rooms/:id/accept', async ({ env, params, user }) => {
  const { g, m } = await space(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const r = await roomFor(env, g, params.id);
  await env.DB.prepare("UPDATE room_groups SET state = 'active' WHERE room_id = ? AND group_id = ?").bind(r.id, g.id).run();
  await audit(env, user.id, 'room:accept', { group: g.slug, id: r.id });
  return json({ ok: true });
});
on('POST', '/api/groups/:slug/rooms/:id/leave', async ({ env, params, user }) => {
  const { g, m } = await space(env, params.slug, user);
  if (!canRun(m)) throw new HttpError(403, 'Organizers only');
  const r = await roomFor(env, g, params.id);
  await env.DB.prepare('DELETE FROM room_groups WHERE room_id = ? AND group_id = ?').bind(r.id, g.id).run();
  return json({ ok: true });
});
on('GET', '/api/groups/:slug/rooms/:id', async ({ env, params, user }) => {
  const { g } = await space(env, params.slug, user);
  const r = await roomFor(env, g, params.id);
  if (r.state !== 'active') throw new HttpError(403, 'Your group has been invited. An organizer needs to say yes first.');
  const groups = (await env.DB.prepare('SELECT g.slug, g.name, rg.state FROM room_groups rg JOIN groups g ON g.id = rg.group_id WHERE rg.room_id = ? ORDER BY rg.state, g.name').bind(r.id).all()).results;
  const posts = (await env.DB.prepare(`SELECT p.*, u.username, g.name AS group_name FROM posts p LEFT JOIN users u ON u.id = p.user_id JOIN groups g ON g.id = p.group_id WHERE p.room_id = ? ${HIDE} ORDER BY p.created_at DESC LIMIT 100`).bind(r.id).all()).results.map(postRow);
  return json({ room: { id: r.id, name: r.name }, groups, posts });
});
on('POST', '/api/groups/:slug/rooms/:id/posts', async ({ env, params, user, body }) => {
  const { g } = await space(env, params.slug, user);
  const r = await roomFor(env, g, params.id);
  if (r.state !== 'active') throw new HttpError(403, 'An organizer needs to say yes to this room first');
  await rateLimit(env, 'post:u' + user.id, 30, 10);
  const msg = text(body.body, 'Message', { max: 2000 });
  const x = await env.DB.prepare('INSERT INTO posts (group_id, room_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(g.id, r.id, user.id, msg, iso(now())).run();
  return json({ id: x.meta.last_row_id }, 201);
});

// The Hub sets a group up, then hands it to the group's leaders
const admin = u => { need(u); if (u.role !== 'admin') throw new HttpError(403, 'Hub admins only'); return u; };
on('POST', '/api/admin/groups', async ({ env, user, body }) => {
  admin(user);
  const p = KINDS.group_request({ ...body, organizer: body.organizer || HUBNAME[env.COUNTY], adult: true, _business: sys(env).business });
  let slug = slugify(p.name), n = 1;
  while (await env.DB.prepare('SELECT 1 FROM groups WHERE slug = ?').bind(slug).first()) slug = slugify(p.name) + '-' + (++n);
  const g = await env.DB.prepare('INSERT INTO groups (slug, kind, sector, website, name, purpose, who_for, area, visibility, contact, created_at, hub_held, county) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)').bind(slug, p.kind, p.sector || null, p.website || null, p.name, p.purpose, p.who_for || null, p.area, p.visibility, p.contact, iso(now()), env.COUNTY).run();
  await env.DB.prepare("INSERT INTO memberships (group_id, user_id, role, state, created_at) VALUES (?, ?, 'organizer', 'active', ?)").bind(g.meta.last_row_id, user.id, iso(now())).run();
  await audit(env, user.id, 'admin:create_group', { slug });
  return json({ group: { slug } }, 201);
});
on('GET', '/api/admin/groups', async ({ env, user }) => {
  admin(user);
  const rows = (await env.DB.prepare("SELECT g.slug, g.name, g.area, g.hub_held, g.status, (SELECT COUNT(*) FROM memberships m WHERE m.group_id = g.id AND m.state = 'active') AS members, (SELECT group_concat(u.username, ', ') FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.group_id = g.id AND m.role = 'organizer') AS organizers FROM groups g ORDER BY g.hub_held DESC, g.name").all()).results;
  return json({ groups: rows });
});
on('POST', '/api/groups/:slug/handover', async ({ env, params, user, body }) => {
  const { g, m } = await space(env, params.slug, user);
  if (m.role !== 'organizer') throw new HttpError(403, 'Organizers only');
  const token = randomToken(18), days = Math.max(1, Math.min(30, Number(body.days) || 14));
  await env.DB.prepare('INSERT INTO handovers (token_hash, group_id, created_by, hub_stays, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha256(token), g.id, user.id, body.hub_stays ? 1 : 0, iso(now()), iso(addDays(now(), days))).run();
  await audit(env, user.id, 'group:handover_link', { group: g.slug });
  return json({ token, expires_in_days: days }, 201);
});
async function handover(env, token) {
  const h = await env.DB.prepare("SELECT h.*, g.slug, g.name, g.purpose FROM handovers h JOIN groups g ON g.id = h.group_id WHERE h.token_hash = ? AND g.status = 'active'").bind(await sha256(token)).first();
  if (!h || h.used_by || h.expires_at < iso(now())) throw new HttpError(410, 'This handover link was already used or has expired. Ask the Hub for a new one.');
  return h;
}
on('GET', '/api/handover/:token', async ({ env, params }) => {
  const h = await handover(env, params.token);
  return json({ group: { slug: h.slug, name: h.name, purpose: h.purpose }, hub_stays: !!h.hub_stays });
});
on('POST', '/api/handover/:token/accept', async ({ env, params, user }) => {
  need(user);
  const h = await handover(env, params.token);
  if (h.created_by === user.id) throw new HttpError(400, 'Send this link to the group\'s leader. They open it with their own account.');
  await env.DB.prepare("INSERT INTO memberships (group_id, user_id, role, state, created_at) VALUES (?, ?, 'organizer', 'active', ?) ON CONFLICT(group_id, user_id) DO UPDATE SET role = 'organizer', state = 'active'").bind(h.group_id, user.id, iso(now())).run();
  if (h.hub_stays) await env.DB.prepare("UPDATE memberships SET role = 'moderator' WHERE group_id = ? AND user_id = ?").bind(h.group_id, h.created_by).run();
  else await env.DB.prepare('DELETE FROM memberships WHERE group_id = ? AND user_id = ?').bind(h.group_id, h.created_by).run();
  await env.DB.prepare('UPDATE groups SET hub_held = 0 WHERE id = ?').bind(h.group_id).run();
  await env.DB.prepare('UPDATE handovers SET used_by = ?, used_at = ? WHERE token_hash = ?').bind(user.id, iso(now()), h.token_hash).run();
  await audit(env, user.id, 'group:handover_accept', { group: h.slug, from: h.created_by });
  return json({ group: { slug: h.slug, name: h.name } });
});

// ---------- Pages adapter (Sarge, Dec 16, 2026) ----------
// Same dispatch as the Worker entry, for Pages Functions. Handlers return the session cookie in x-set-cookie;
// here it becomes a real Set-Cookie header. The D1 binding is COMMUNITY (falls back to DB).
export function countyOf(req, env0) {
  const c = String(env0.COUNTY || '').toLowerCase();
  if (TOWNS_BY[c]) return c;
  const h = new URL(req.url).hostname;
  return /(^|\.)tioga[.-]/.test(h) ? 'tioga' : /(^|\.)jefferson[.-]/.test(h) ? 'jefferson' : 'broome';
}
const HUBNAME = { broome: 'Broome Resources Hub', tioga: 'Tioga Resources Hub', jefferson: 'Jefferson Resources Hub' };
export async function handleCommunity(req, env0) {
  const county = countyOf(req, env0);
  TOWNS = TOWNS_BY[county];
  const env = { ...env0, DB: env0.COMMUNITY || env0.DB, COUNTY: county };
  if (!env.DB) return json({ error: 'Groups are not switched on yet' }, 503);
  const url = new URL(req.url);
  const path = url.pathname;
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && origin !== url.origin) return json({ error: 'Not allowed from another site' }, 403);
  }
  try {
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = path.match(r.re);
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
