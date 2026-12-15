#!/usr/bin/env python3
"""Polite single retry for sites that timed out, dropped the connection, said too-many-requests or had a server error
in the first pass. Slow: 6 at a time, 2-second pause after each, longer timeout, same honest User-Agent. One try only.
Fetch each organization's own homepage (+ up to 2 about/services/eligibility pages) as plain text.
Used by the place-page deep fill. Polite: one request at a time per host, short timeouts, identifies itself."""
import asyncio, aiohttp, html, json, re, sys
from urllib.parse import urljoin, urlparse
UA = 'Mozilla/5.0 (compatible; ResourceHubChecker/1.0; +https://resourcehubs.org)'
S1 = re.compile(r'<script\b.*?</script>|<style\b.*?</style>|<svg\b.*?</svg>|<noscript\b.*?</noscript>', re.S | re.I)
S2 = re.compile(r'<[^>]{0,3000}>')
KEY = re.compile(r'about|service|program|eligib|hours|contact|who-we|what-we|apply|help', re.I)
def text(h):
    h = S1.sub(' ', h[:300000]); h = S2.sub(' ', h)
    return re.sub(r'\s+', ' ', html.unescape(h)).strip()
async def get(s, u, t=40):
    async with s.get(u, timeout=aiohttp.ClientTimeout(total=t), allow_redirects=True) as r:
        if r.status != 200 or 'html' not in r.headers.get('content-type', ''): return r.status, str(r.url), ''
        b = await r.content.read(400000)
        return r.status, str(r.url), b.decode(r.charset or 'utf-8', 'replace')
async def one(s, sem, u, out):
    async with sem:
        rec = {'url': u, 'pages': [], 'status': None}
        try:
            st, final, h = await get(s, u); rec['status'] = st; rec['final'] = final
            if h:
                rec['pages'].append([final, text(h)[:6000]])
                host = urlparse(final).netloc; links = []
                for m in re.finditer(r'href="([^"#]{1,300})"', h[:300000]):
                    l = urljoin(final, m.group(1))
                    if urlparse(l).netloc == host and KEY.search(l) and l not in links and l.rstrip('/') != final.rstrip('/'): links.append(l)
                for l in links[:2]:
                    try:
                        st2, f2, h2 = await get(s, l, 8)
                        if h2: rec['pages'].append([f2, text(h2)[:4000]])
                    except Exception: pass
        except Exception as e: rec['status'] = 'ERR ' + type(e).__name__
        out.append(rec)
        await asyncio.sleep(2)
async def main(inp, outp):
    sites = sorted({r[3] for r in json.load(open(inp))}); out = []
    sem = asyncio.Semaphore(6)
    async with aiohttp.ClientSession(headers={'User-Agent': UA}, connector=aiohttp.TCPConnector(limit=6, ssl=False)) as s:
        await asyncio.gather(*(one(s, sem, u, out) for u in sites))
    with open(outp, 'w') as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + '\n')
    ok = sum(1 for r in out if r['pages']); print(json.dumps({'sites': len(sites), 'with_text': ok}))
asyncio.run(main(sys.argv[1], sys.argv[2]))
