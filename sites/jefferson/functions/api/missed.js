// B-6 failed-search logging (Deeds ruling; Sarge Dec 26). Stores only the scrubbed query words and the date.
// No IP, no cookies, no user id. Digits and emails are stripped before storing. No-op if no DB binding.
export async function onRequestPost({ request, env }) {
  try {
    if (!env.DB) return new Response(null, { status: 204 });
    const b = await request.json().catch(() => ({}));
    let q = String(b.q || '').toLowerCase().replace(/\S+@\S+/g, ' ').replace(/[0-9]/g, ' ').replace(/[^a-z' -]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (q.length < 2) return new Response(null, { status: 204 });
    // never store anything that reads like a crisis, safety or emergency search
    if (/\b(kill|suicid|die|dying|dead|hurt|harm|cut|overdos|od|hit|hitting|beat|abuse|rape|assault|stalk|threat|gun|knife|bleed|poison|fire|emergenc|crisis|hopeless|unsafe|afraid|scared|danger|police|911|988)/.test(q)) return new Response(null, { status: 204 });
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS missed_searches (q TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (q, day))').run();
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.prepare('INSERT INTO missed_searches (q, day, n) VALUES (?, ?, 1) ON CONFLICT(q, day) DO UPDATE SET n = n + 1').bind(q, day).run();
  } catch (e) {}
  return new Response(null, { status: 204 });
}
