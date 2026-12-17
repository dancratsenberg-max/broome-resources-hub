// functions/api/hub-send.js  (Sarge, Dec 12; r26 Dec 13: email optional except Start a group / group news) - in-app "Send to the Hub" for Hub forms. Replaces mailto.
// POST: saves the form to the shared D1 "submissions" queue as status 'pending' for a person at the Hub to review.
//       Nothing is emailed and nothing goes public. The sender's email is stored only in the private payload.
// GET : reviewers list pending items (Authorization: Bearer ADMIN_TOKEN; the Broome project has ADMIN_TOKEN).
const KINDS = { group_request: 1, group_news: 1, volunteer_request: 1, neighbor_ask: 1 };
const COUNTIES = { broome: 1, tioga: 1, jefferson: 1 };
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;
const MAX_BODY = 9000, MAX_FIELD = 4000, MAX_FIELDS = 20, PER_HOUR = 5;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function sameSite(req) {
  const o = req.headers.get('origin'); if (!o) return false;
  try { const h = new URL(o).hostname, me = new URL(req.url).hostname; return h === me || h === 'resourcehubs.org' || h.endsWith('.resourcehubs.org'); } catch { return false; }
}
// Dec 16 Sarge (Dan: "people can't actually start a group"): reviewers approve a group request from /hub-inbox/,
// and approved groups are listed publicly (public fields only; the sender's email never leaves the private payload).
const PUBLIC_GROUPS = ['Group name', 'What is it for?', 'Who is it for?', 'Area', 'Organizer (public name)', 'Who can find it', 'Public way to ask to join (email, phone or link)'];
async function isReviewer(request, env) {
  const t = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (t) return !!(env.ADMIN_TOKEN && (await sha(t)) === (await sha(env.ADMIN_TOKEN)));
  // Dec 16 Sarge (Deeds: "needs Review code to mark #3/#5 Done"): a signed-in Hub account with the admin or reviewer
  // role can use the inbox without the review code. Changes from a session must come from a Hub page.
  if (request.method !== 'GET' && !sameSite(request)) return false;
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)brh_session=([^;]+)/);
  if (!m) return false;
  const h = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])))));
  const row = await env.DB.prepare('SELECT u.role, u.disabled, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1').bind(h).first();
  return !!(row && !row.disabled && row.expires_at > new Date().toISOString() && (row.role === 'admin' || row.role === 'reviewer'));
}
async function reviewAction(request, env) {
  if (!(await isReviewer(request, env))) return json({ ok: false, error: 'Reviewers only.' }, 403);
  let d; try { d = await request.json(); } catch { return json({ ok: false, error: 'Bad data.' }, 400); }
  const id = parseInt(d.id, 10), act = String(d.action || '');
  const to = { approve: 'approved', close: 'withdrawn', decline: 'rejected' }[act];
  if (!id || !to) return json({ ok: false, error: 'Unknown action.' }, 400);
  const row = await env.DB.prepare('SELECT id, kind, status FROM submissions WHERE id = ?1').bind(id).first();
  if (!row) return json({ ok: false, error: 'Not found.' }, 404);
  if (to === 'approved' && row.kind !== 'group_request') return json({ ok: false, error: 'Only group requests are published.' }, 400);
  const exp = new Date(Date.now() + (to === 'approved' ? 365 : 30) * 864e5).toISOString();
  await env.DB.prepare('UPDATE submissions SET status = ?1, expires_at = ?2 WHERE id = ?3').bind(to, exp, id).run();
  await env.DB.prepare('INSERT INTO audit_log (at, user_id, action, detail) VALUES (?1, NULL, ?2, ?3)').bind(new Date().toISOString(), 'hub_review', act + ' #' + id).run();
  return json({ ok: true, id, status: to });
}
export async function onRequestPost({ request, env, waitUntil }) {
  if (request.headers.get('authorization') || new URL(request.url).searchParams.get('review') === '1') return reviewAction(request, env);
  if (!sameSite(request)) return json({ ok: false, error: 'Not allowed.' }, 403);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ ok: false, error: 'Send as JSON.' }, 415);
  const raw = await request.text(); if (raw.length > MAX_BODY) return json({ ok: false, error: 'That is too long.' }, 413);
  let d; try { d = JSON.parse(raw); } catch { return json({ ok: false, error: 'Bad form data.' }, 400); }
  if (d.hp) return json({ ok: true });
  const kind = String(d.kind || ''), county = String(d.county || '').toLowerCase();
  if (!KINDS[kind] || !COUNTIES[county]) return json({ ok: false, error: 'Unknown form.' }, 400);
  const email = String(d.email || '').trim();
  const needEmail = kind === 'group_request' && d.form === 'Send to the Hub' || kind === 'group_news';   // Start a group / group news (Dan, Dec 12)
  if ((needEmail || email) && !EMAIL.test(email)) return json({ ok: false, field: 'email', error: 'Please enter a working email address.' }, 400);
  const f = d.fields && typeof d.fields === 'object' && !Array.isArray(d.fields) ? d.fields : {}; const keys = Object.keys(f);
  if (!keys.length || keys.length > MAX_FIELDS) return json({ ok: false, error: 'Missing form fields.' }, 400);
  const clean = {};
  for (const k of keys) { const v = String(f[k] ?? '').trim(); if (k.length > 120 || v.length > MAX_FIELD) return json({ ok: false, error: 'A field is too long.' }, 400); clean[k] = v; }
  for (const k of (Array.isArray(d.required) ? d.required : [])) if (!clean[k] || clean[k] === 'no') return json({ ok: false, error: 'Please fill in: ' + String(k).slice(0, 120) }, 400);
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const now = new Date(), win = Math.floor(now.getTime() / 3600000);
  const key = 'hub-send:' + (await sha(ip + ':' + now.toISOString().slice(0, 10))).slice(0, 32);
  await env.DB.prepare('INSERT INTO rate_limits (key, window_start, hits) VALUES (?1, ?2, 1) ON CONFLICT(key, window_start) DO UPDATE SET hits = hits + 1').bind(key, win).run();
  const rl = await env.DB.prepare('SELECT hits FROM rate_limits WHERE key = ?1 AND window_start = ?2').bind(key, win).first();
  if (rl && rl.hits > PER_HOUR) return json({ ok: false, error: 'Too many sends from here. Please try again in an hour.' }, 429);
  const payload = JSON.stringify({ v: 1, county, form: String(d.form || '').slice(0, 80), page: String(d.page || '').slice(0, 200), email, fields: clean });
  const exp = new Date(now.getTime() + 90 * 864e5).toISOString();
  const r = await env.DB.prepare("INSERT INTO submissions (kind, status, payload, created_at, expires_at, county) VALUES (?1, 'pending', ?2, ?3, ?4, ?5)").bind(kind, payload, now.toISOString(), exp, county).run();
  const id = r.meta && r.meta.last_row_id;
  await env.DB.prepare('INSERT INTO audit_log (at, user_id, action, detail) VALUES (?1, NULL, ?2, ?3)').bind(now.toISOString(), 'hub_send', kind + ' ' + county + ' #' + id).run();
  // Dec 16 Sarge: email the county's Hub inbox (Zapier 'Hub forms to email' workflow). Set NOTIFY_HOOK as an encrypted
  // variable on each Pages project. If it's missing, the form still saves; it just isn't emailed.
  if (env.NOTIFY_HOOK) {
    const title = clean['Group name'] || clean['Your group'] || clean['The update, in one line'] || String(d.form || '').slice(0, 80);
    const text = Object.keys(clean).map(k => k + ': ' + clean[k]).join('\n') + (d.page ? '\n\nSent from: ' + String(d.page).slice(0, 200) : '');
    const send = fetch(env.NOTIFY_HOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ county, kind, id, title, text, reply_email: email }) }).catch(() => {});
    if (typeof waitUntil === 'function') waitUntil(send); else await send;
  }
  return json({ ok: true, id });
}
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  if (u.searchParams.get('groups') === '1') {
    const county = String(u.searchParams.get('county') || '').toLowerCase();
    const rows = await env.DB.prepare("SELECT id, payload, created_at FROM submissions WHERE kind = 'group_request' AND status = 'approved' AND expires_at > ?1 ORDER BY id DESC LIMIT 200").bind(new Date().toISOString()).all();
    const groups = [];
    for (const x of rows.results || []) {
      let p; try { p = JSON.parse(x.payload); } catch { continue; }
      if (county && p.county !== county) continue;
      const f = p.fields || {};
      if (/^Invite only/i.test(f['Who can find it'] || '')) continue;
      const g = { id: x.id, since: x.created_at.slice(0, 10) };
      PUBLIC_GROUPS.forEach(k => { g[k] = String(f[k] || '').slice(0, 600); });
      groups.push(g);
    }
    return new Response(JSON.stringify({ ok: true, groups }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' } });
  }
  if (!(await isReviewer(request, env))) return json({ ok: false, error: 'Reviewers only.' }, 403);
  const rows = await env.DB.prepare("SELECT id, kind, status, payload, created_at FROM submissions WHERE status = 'pending' ORDER BY id DESC LIMIT 200").all();
  return json({ ok: true, items: (rows.results || []).map(x => ({ ...x, payload: JSON.parse(x.payload) })) });
}
