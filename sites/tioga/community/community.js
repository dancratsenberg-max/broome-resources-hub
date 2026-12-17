// Shared helpers for the Hub's community pages (account, groups, review).
// Plain JavaScript, no libraries. Talks to the live groups server at /api/ (Sarge, Dec 16, 2026).
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(method, path, body) {
  const res = await fetch((window.BRH_API || '/api') + path, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let data = {}; try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status });
  return data;
}
let ME = null;
async function whoami() { try { ME = (await api('GET', '/auth/me')).user; } catch { ME = null; } paintAccount(); return ME; }
function paintAccount() {
  const el = $('#acct'); if (!el) return;
  el.innerHTML = ME ? `<a class="brhg-pill" href="account.html">${esc(ME.username)}</a> <button class="brhg-pill" id="lo">Sign out</button>` : `<a class="brhg-pill" href="account.html">Sign in</a>`;
  const lo = $('#lo'); if (lo) lo.onclick = async () => { await api('POST', '/auth/logout'); location.reload(); };
}
function say(el, msg, ok) { el.innerHTML = `<p class="${ok ? 'okmsg' : 'errmsg'}" role="${ok ? 'status' : 'alert'}">${esc(msg)}</p>`; }
const formData = f => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
const when = s => new Date(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
document.addEventListener('DOMContentLoaded', () => { const q = $('#qx'); if (q) q.onclick = () => { try { document.body.style.display = 'none'; document.title = 'Weather'; } catch (_) {} location.replace('https://weather.com/'); }; });
