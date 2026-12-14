/* functions/api/ask.js: Ask the Hub, phase 2 (Dan approved the ~$13/month step, Dec 6 2026).
   OFF until Dan adds a Workers AI binding named AI to the Pages project. Until then GET says {on:false} and the page
   stays phase 1 (matching on the phone only).
   What the model gets: the words typed + up to 30 Hub card titles the phone already matched. No name, place, history, IP.
   What it may return: up to 3 of THOSE card ids and one short line. Ids are checked here; a line with a number, link or
   email is dropped. Crisis words never reach the model (the page shows crisis help first).
   Nothing is logged or stored here. Model: Workers AI Gemma 4 26B A4B (zero data retention per Cloudflare's model page).
   Kill switch: set ASK_AI=off in the project's variables. */
const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const CRISIS = /(suicid|kill (my ?self|myself)|end (it all|my life)|don'?t want to (be alive|live)|want to die|overdos|hurt (my ?self|myself)|self.harm|quiero morir|matarme|suicidarme)/i;
const SYSTEM = `You help people in Jefferson County, New York, find help on the Jefferson Resources Hub website.
You get what a person typed and a list of Hub cards (id: title). Pick up to 3 card ids that fit best, most important first.
Then write ONE short, kind, plain sentence (under 30 words, easy reading) that says what it sounds like they need.
Rules: use only the cards given. Never invent places, phone numbers, links, prices or hours. No medical or legal advice.
If nothing fits, return an empty ids list. Write the sentence in the same language the person used (English or Spanish).
Reply with JSON only: {"ids":["c1"],"line":"..."}`;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const live = env => !!env.AI && String(env.ASK_AI || '').toLowerCase() !== 'off';

export async function onRequestGet({ env }) { return json({ on: live(env) }); }

export async function onRequestPost({ request, env }) {
  if (!live(env)) return json({ on: false }, 404);
  const url = new URL(request.url), origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== url.host) return json({ error: 'origin' }, 403);
  const raw = await request.text();
  if (raw.length > 8000) return json({ error: 'too big' }, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad json' }, 400); }
  const q = String(b.q || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!q) return json({ ids: [], line: '' });
  if (CRISIS.test(q)) return json({ crisis: true, ids: [], line: '', words: [] });
  if (b.mode === 'words') {
    // search-plus.js meaning layer: AI suggests plain search words only; listings are searched locally.
    let out;
    try {
      out = await env.AI.run(MODEL, { messages: [
        { role: 'system', content: 'Turn what a person typed into up to 8 plain search words or short phrases a local resource directory would use (for example: food pantry, utility assistance, auto repair, bus pass). No place names, phone numbers, links, or advice. Reply JSON only: {"words":["food pantry"]}' },
        { role: 'user', content: q }], max_tokens: 300, temperature: 0.2 });
    } catch (e) { return json({ words: [], error: 'model' }, 503); }
    const text = typeof out === 'string' ? out : (out && (out.response ?? out.choices?.[0]?.message?.content)) || '';
    const m = String(typeof text === 'string' ? text : JSON.stringify(text)).match(/\{[\s\S]*\}/g);
    let ans = {}; if (m) { for (const s of m.reverse()) { try { ans = JSON.parse(s); if (ans && 'words' in ans) break; } catch {} } }
    const words = (Array.isArray(ans.words) ? ans.words : [])
      .map(w => String(w || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(w => /^[a-z][a-z ]{1,28}$/.test(w))
      .filter((v, i, a) => a.indexOf(v) === i).slice(0, 8);
    return json({ words });
  }
  const cards = (Array.isArray(b.cards) ? b.cards : []).slice(0, 30)
    .filter(c => c && /^c\d{1,4}$/.test(c.id)).map(c => ({ id: c.id, t: String(c.t || '').slice(0, 160) }));
  if (!cards.length) return json({ ids: [], line: '' });
  const user = `Person typed: "${q.replace(/"/g, "'")}"\nCards:\n` + cards.map(c => `${c.id}: ${c.t}`).join('\n');
  let out;
  try {
    out = await env.AI.run(MODEL, { messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }], max_tokens: 1200, temperature: 0.2 });
  } catch (e) { return json({ ids: [], line: '', error: 'model' }, 503); }
  const text = typeof out === 'string' ? out : (out && (out.response ?? out.choices?.[0]?.message?.content)) || '';
  const m = String(typeof text === 'string' ? text : JSON.stringify(text)).match(/\{[\s\S]*\}/g);
  let ans = {}; if (m) { for (const s of m.reverse()) { try { ans = JSON.parse(s); if (ans && 'ids' in ans) break; } catch {} } }
  const okIds = new Set(cards.map(c => c.id));
  const ids = (Array.isArray(ans.ids) ? ans.ids : []).filter(i => okIds.has(i)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
  let line = String(ans.line || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  if (/\d{3}|https?:|www\.|@|\.(com|org|gov)\b/i.test(line)) line = '';
  return json({ ids, line });
}
