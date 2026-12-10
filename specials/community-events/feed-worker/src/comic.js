// "Down the Block": the Pulse's daily comic strip (Dan, Dec 9). Original cast, family-friendly,
// local, no alcohol theme. Made every morning at ~5:40 AM New York time, before the 6 AM edition.
//
// How a strip gets made:
//   1. Workers AI (a free-plan text model) writes a 3-panel script as JSON, given today's
//      season, weather alert and one event coming up. Cost: a few hundred neurons a day, well
//      inside the free 10,000 a day, so $0.
//   2. The script is checked: right shape, short lines, our cast only, nothing on the never list.
//      If it fails twice, a strip from the hand-written bank runs instead. The page never goes blank.
//   3. The Worker draws it as an SVG from fixed character drawings, so the cast looks the same
//      every day and the words are always readable (AI pictures garble text and drift faces).
// Public: GET /api/comic (today's script) and GET /comic.svg?date=YYYY-MM-DD
// Desk:   POST /api/desk/comic/pull  (swap today's strip for a bank strip)
import { nyParts } from './parse.js';

export const CAST = {
  rosa: { name: 'Rosa', about: 'retired school-bus driver, 60s, knows everyone, dry humor', hair: '#d9d9d9', shirt: '#007eca', skin: '#c58c63' },
  dev: { name: 'Dev', about: 'teen who works the library front desk, earnest, into phones and facts', hair: '#2b1d14', shirt: '#f1d6a2', skin: '#8d5a3b' },
  walt: { name: 'Walt', about: 'snowplow driver and amateur weather forecaster, always wrong about the weather', hair: '#7a4b22', shirt: '#b8452e', skin: '#e0b48f' },
};
const MOODS = ['happy', 'neutral', 'surprised', 'thinking', 'grumpy'];
// Never in the strip: drinking (Dan: not on the Hub), plus anything that punches down or
// turns real local tragedy into a joke.
const NEVER = /\b(beer|wine|booze|drunk|drink(s|ing)?|bar|liquor|whiskey|vodka|hangover|shots?|cocktail|weed|stoned|gun|shoot|kill|dead|die|death|crash|fire|police|arrest|crime|drug|overdose|suicide|sex|hell|damn|crap|stupid|idiot|fat|ugly|trump|biden|democrat|republican|election|church|god|pray|homeless|welfare|food stamps)\b/i;

export const BANK = [
  { title: 'Forecast', panels: [
    { who: 'walt', mood: 'happy', say: 'My knee says no snow this week.' },
    { who: 'rosa', mood: 'neutral', say: 'Your knee said that last Tuesday.' },
    { who: 'walt', mood: 'thinking', say: 'Last Tuesday it was guessing.' } ] },
  { title: 'Quiet, please', panels: [
    { who: 'dev', mood: 'happy', say: 'The library has free museum passes now!' },
    { who: 'rosa', mood: 'surprised', say: 'Free? Do they have one for the carousel?' },
    { who: 'dev', mood: 'neutral', say: 'Rosa, the carousels are already free.' } ] },
  { title: 'Route 17', panels: [
    { who: 'rosa', mood: 'thinking', say: 'Thirty years I drove a bus on these hills.' },
    { who: 'dev', mood: 'surprised', say: 'Did you ever get stuck?' },
    { who: 'rosa', mood: 'happy', say: 'Only behind Walt\'s plow.' } ] },
  { title: 'Snow day', panels: [
    { who: 'dev', mood: 'happy', say: 'School\'s on a delay! I can sleep in!' },
    { who: 'walt', mood: 'grumpy', say: 'I\'ve been up since three.' },
    { who: 'dev', mood: 'neutral', say: 'So you\'ll want the quiet room, then.' } ] },
  { title: 'Spiedie season', panels: [
    { who: 'walt', mood: 'happy', say: 'I\'m starting my spiedie marinade for summer.' },
    { who: 'rosa', mood: 'surprised', say: 'Walt, it\'s December.' },
    { who: 'walt', mood: 'thinking', say: 'Good marinade takes time.' } ] },
  { title: 'Lost and found', panels: [
    { who: 'rosa', mood: 'grumpy', say: 'Has anyone seen my other glove?' },
    { who: 'dev', mood: 'thinking', say: 'The library has a lost and found box.' },
    { who: 'rosa', mood: 'happy', say: 'Then I\'ll lose the other one there too.' } ] },
  { title: 'Bird watch', panels: [
    { who: 'dev', mood: 'surprised', say: 'A bald eagle on the Susquehanna!' },
    { who: 'walt', mood: 'happy', say: 'Told you it\'d be a nice day.' },
    { who: 'rosa', mood: 'neutral', say: 'He forecast snow, Dev.' } ] },
];

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
export function checkScript(s) {
  if (!s || !Array.isArray(s.panels) || s.panels.length !== 3) return 'needs exactly 3 panels';
  for (const p of s.panels) {
    if (!CAST[p.who]) return 'unknown character ' + p.who;
    if (!MOODS.includes(p.mood)) p.mood = 'neutral';
    p.say = clean(p.say);
    if (!p.say || p.say.length > 90) return 'a line is empty or too long';
    if (NEVER.test(p.say)) return 'never-list word';
  }
  s.title = clean(s.title).slice(0, 40) || 'Down the Block';
  if (NEVER.test(s.title)) return 'never-list word in title';
  return '';
}

function prompt(hooks) {
  const cast = Object.entries(CAST).map(([k, c]) => `${k} = ${c.name}, ${c.about}`).join('\n');
  return `Write today's 3-panel comic strip "Down the Block" for a family newspaper in ${hooks.county} County, New York.
Cast (use only these, by key):\n${cast}
Today: ${hooks.date}, ${hooks.season}.${hooks.weather ? ' Weather: ' + hooks.weather + '.' : ''}${hooks.event ? ' Coming up locally: ' + hooks.event + '.' : ''}
Rules: gentle everyday humor a grandparent and a 10-year-old both enjoy. Panel 3 is the punchline.
Each line under 80 characters. No alcohol, no politics, no religion, no crime, no news tragedies, no mocking anyone's money, body or job.
Reply with JSON only: {"title":"...","panels":[{"who":"rosa|dev|walt","mood":"happy|neutral|surprised|thinking|grumpy","say":"..."}, x3]}`;
}
const SEASON = m => (m === 12 || m <= 2) ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall';

export async function makeComic(env, ms = Date.now(), county = 'broome') {
  const { date } = nyParts(ms);
  const day = Math.floor(Date.parse(date + 'T12:00:00Z') / 864e5);
  let script = null, made_by = 'bank', why = '';
  if (env.AI) {
    const w = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('weather:' + county).first().catch(() => null);
    const alerts = w ? JSON.parse(w.value) : [];
    const ev = await env.DB.prepare(`SELECT title FROM events WHERE status = 'approved' AND county = ? AND date >= ? ORDER BY date LIMIT 1`).bind(county, date).first().catch(() => null);
    const hooks = { county: county[0].toUpperCase() + county.slice(1), date, season: SEASON(+date.slice(5, 7)), weather: alerts[0]?.event || '', event: ev?.title || '' };
    for (let tries = 0; tries < 2 && !script; tries++) {
      try {
        const out = await env.AI.run(env.COMIC_MODEL || '@cf/zai-org/glm-4.7-flash', { messages: [{ role: 'user', content: prompt(hooks) }], max_tokens: 400, temperature: 0.9 });
        const text = String(out?.response ?? out?.choices?.[0]?.message?.content ?? '');
        const s = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
        why = checkScript(s);
        if (!why) { script = s; made_by = 'ai'; }
      } catch (e) { why = String(e && e.message || e).slice(0, 120); }
    }
  }
  if (!script) script = structuredClone(BANK[day % BANK.length]);
  const rec = { date, title: script.title, panels: script.panels, made_by, note: made_by === 'bank' && why ? 'AI script refused: ' + why : '' };
  await env.DB.prepare(`INSERT INTO pulse_state (key, value, at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at`)
    .bind('comic:' + date, JSON.stringify(rec), new Date(ms).toISOString()).run();
  return rec;
}

// ---------- drawing ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function wrap(text, n = 22) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line.trim()); line = w; } else line += ' ' + w; }
  if (line.trim()) out.push(line.trim());
  return out.slice(0, 5);
}
function face(c, mood, cx, cy) {
  const eyes = mood === 'surprised' ? `<circle cx="${cx - 12}" cy="${cy - 6}" r="5" fill="#102746"/><circle cx="${cx + 12}" cy="${cy - 6}" r="5" fill="#102746"/>`
    : `<circle cx="${cx - 12}" cy="${cy - 6}" r="3.5" fill="#102746"/><circle cx="${cx + 12}" cy="${cy - 6}" r="3.5" fill="#102746"/>`;
  const brows = mood === 'grumpy' ? `<path d="M${cx - 20} ${cy - 18} l14 5 M${cx + 20} ${cy - 18} l-14 5" stroke="#102746" stroke-width="3"/>`
    : mood === 'thinking' ? `<path d="M${cx - 19} ${cy - 16} h12 M${cx + 7} ${cy - 20} h12" stroke="#102746" stroke-width="3"/>` : '';
  const mouth = { happy: `<path d="M${cx - 12} ${cy + 10} q12 12 24 0" stroke="#102746" stroke-width="3" fill="none"/>`,
    surprised: `<ellipse cx="${cx}" cy="${cy + 14}" rx="6" ry="8" fill="#102746"/>`,
    grumpy: `<path d="M${cx - 12} ${cy + 16} q12 -10 24 0" stroke="#102746" stroke-width="3" fill="none"/>`,
    thinking: `<path d="M${cx - 8} ${cy + 13} h14" stroke="#102746" stroke-width="3"/>`,
    neutral: `<path d="M${cx - 10} ${cy + 12} h20" stroke="#102746" stroke-width="3"/>` }[mood];
  return eyes + brows + mouth;
}
function person(key, mood, x) {
  const c = CAST[key], cx = x + 200, cy = 250;
  const hair = key === 'rosa' ? `<path d="M${cx - 44} ${cy - 10} q4 -56 44 -56 q40 0 44 56 q-10 -30 -44 -30 q-34 0 -44 30z" fill="${c.hair}"/><circle cx="${cx + 30}" cy="${cy - 46}" r="14" fill="${c.hair}"/>`
    : key === 'dev' ? `<path d="M${cx - 42} ${cy - 14} q0 -44 42 -44 q42 0 42 44 l-10 -16 l-10 10 l-10 -14 l-12 12 l-12 -12 l-10 14 l-10 -10z" fill="${c.hair}"/>`
    : `<rect x="${cx - 46}" y="${cy - 62}" width="92" height="22" rx="10" fill="#f1a33a"/><rect x="${cx - 56}" y="${cy - 44}" width="112" height="8" rx="4" fill="#f1a33a"/>`;
  return `<rect x="${cx - 14}" y="${cy + 36}" width="28" height="24" fill="${c.skin}"/><rect x="${cx - 70}" y="${cy + 52}" width="140" height="${432 - cy - 52}" rx="56" fill="${c.shirt}"/><rect x="${cx - 70}" y="400" width="140" height="32" fill="${c.shirt}"/>
<circle cx="${cx}" cy="${cy}" r="46" fill="${c.skin}"/>${hair}${face(c, mood, cx, cy)}
<rect x="${cx - 36}" y="392" width="72" height="26" rx="13" fill="#102746"/><text x="${cx}" y="411" text-anchor="middle" font-size="16" font-weight="700" fill="#fff3dc">${c.name}</text>`;
}
export function drawComic(rec) {
  const panels = rec.panels.map((p, i) => {
    const x = i * 400, lines = wrap(p.say), h = 26 + lines.length * 24;
    return `<g><rect x="${x + 8}" y="8" width="384" height="424" rx="18" fill="#fff3dc" stroke="#102746" stroke-width="4"/>
<rect x="${x + 8}" y="330" width="384" height="102" fill="#e9dcc0"/>
${person(p.who, p.mood, x)}
<rect x="${x + 28}" y="24" width="344" height="${h}" rx="18" fill="#fff" stroke="#102746" stroke-width="3"/>
<path d="M${x + 190} ${24 + h - 2} l14 26 l8 -26z" fill="#fff" stroke="#102746" stroke-width="3" stroke-linejoin="round"/>
<rect x="${x + 186}" y="${24 + h - 4}" width="30" height="6" fill="#fff"/>
${lines.map((l, j) => `<text x="${x + 200}" y="${54 + j * 24}" text-anchor="middle" font-size="20" fill="#102746">${esc(l)}</text>`).join('')}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 470" role="img" aria-label="${esc(rec.title + ': ' + rec.panels.map(p => CAST[p.who].name + ' says ' + p.say).join(' '))}" font-family="Georgia, 'Times New Roman', serif">
<rect width="1200" height="470" fill="#102746"/>${panels}
<text x="16" y="458" font-size="14" fill="#f1d6a2">Down the Block · ${esc(rec.title)} · ${esc(rec.date)}</text></svg>`;
}

export async function comicToday(env, ms = Date.now()) {
  const { date } = nyParts(ms);
  const row = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('comic:' + date).first();
  return row ? JSON.parse(row.value) : null;
}
export async function comicRoutes(req, env, url, headers) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '') ? url.searchParams.get('date') : nyParts(Date.now()).date;
  const row = await env.DB.prepare(`SELECT value FROM pulse_state WHERE key = ?`).bind('comic:' + date).first();
  // Nothing made yet today (Worker just switched on): show a bank strip rather than a hole.
  const rec = row ? JSON.parse(row.value) : { date, made_by: 'bank', ...structuredClone(BANK[Math.floor(Date.parse(date + 'T12:00:00Z') / 864e5) % BANK.length]) };
  if (url.pathname === '/comic.svg') return new Response(drawComic(rec), { headers: { 'content-type': 'image/svg+xml; charset=utf-8', ...headers } });
  return new Response(JSON.stringify({ ...rec, image: '/comic.svg?date=' + date }), { headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}
export async function comicPull(env, ms = Date.now()) {
  const { date } = nyParts(ms);
  const day = Math.floor(Date.parse(date + 'T12:00:00Z') / 864e5);
  const rec = { date, ...structuredClone(BANK[(day + 3) % BANK.length]), made_by: 'bank', note: 'Pulled by the desk' };
  await env.DB.prepare(`INSERT INTO pulse_state (key, value, at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at`)
    .bind('comic:' + date, JSON.stringify(rec), new Date(ms).toISOString()).run();
  return rec;
}
