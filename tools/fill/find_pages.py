#!/usr/bin/env python3
"""Find each listing's OWN page.
kind=parent: the listing's website is a parent agency / county / chain homepage. Read that site's sitemap(s) and
  links, score pages by the listing's name and town, fetch the best few, keep their text for a check.
kind=dead: the website didn't load. Try https/http, with and without www, and the bare domain.
Polite: 2 requests at a time per host, short timeouts, identifies itself.
Usage: find_pages.py jobs.json out.jsonl"""
import asyncio, aiohttp, html, json, re, sys, collections, gzip
from urllib.parse import urljoin, urlparse
UA = 'Mozilla/5.0 (compatible; ResourceHubChecker/1.0; +https://resourcehubs.org)'
S1 = re.compile(r'<script\b.*?</script>|<style\b.*?</style>|<svg\b.*?</svg>|<noscript\b.*?</noscript>', re.S | re.I)
S2 = re.compile(r'<[^>]{0,3000}>')
STOP = set('the of and for a an in at on to inc llc co corp center centre services service program programs county ny new york of-the dept department office'.split())
SKIP = re.compile(r'\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?|mp4|mp3|ics)(\?|$)|/wp-(content|json|admin)|/tag/|/feed|/author/|\?replytocom|/page/\d', re.I)
def text(h):
    h = S1.sub(' ', h[:400000]); h = S2.sub(' ', h)
    return re.sub(r'\s+', ' ', html.unescape(h)).strip()
def toks(s): return [t for t in re.findall(r'[a-z0-9]+', (s or '').lower()) if t not in STOP and len(t) > 1]
async def get(s, u, t=12, want='html'):
    async with s.get(u, timeout=aiohttp.ClientTimeout(total=t), allow_redirects=True) as r:
        ct = r.headers.get('content-type', '')
        if r.status != 200: return r.status, str(r.url), ''
        if want == 'html' and 'html' not in ct: return r.status, str(r.url), ''
        b = await r.content.read(3000000 if want == 'xml' else 500000)
        if want == 'xml' and (u.endswith('.gz') or b[:2] == b'\x1f\x8b'):
            try: b = gzip.decompress(b)
            except Exception: pass
        return r.status, str(r.url), b.decode(r.charset or 'utf-8', 'replace')
async def sitemap_urls(s, base, cap=6000):
    host = urlparse(base).netloc; seen, urls, queue = set(), [], []
    try:
        st, f, rb = await get(s, f'{base}/robots.txt', 8, 'xml')
        queue += re.findall(r'(?im)^sitemap:\s*(\S+)', rb or '')
    except Exception: pass
    queue += [f'{base}/sitemap.xml', f'{base}/sitemap_index.xml', f'{base}/wp-sitemap.xml']
    n = 0
    while queue and n < 25 and len(urls) < cap:
        sm = queue.pop(0)
        if sm in seen: continue
        seen.add(sm); n += 1
        try: st, f, x = await get(s, sm, 15, 'xml')
        except Exception: continue
        if not x or '<loc' not in x: continue
        locs = [html.unescape(l.strip()) for l in re.findall(r'<loc>\s*([^<]+?)\s*</loc>', x)]
        if '<sitemapindex' in x: queue += locs[:40]
        else: urls += [l for l in locs if urlparse(l).netloc.replace('www.', '') == host.replace('www.', '')]
    return urls[:cap]
async def links_of(s, u, host):
    out = []
    try:
        st, f, h = await get(s, u, 12)
        for m in re.finditer(r'href="([^"#]{1,300})"[^>]*>(.{0,200}?)</a>', h[:500000], re.S):
            l = urljoin(f, html.unescape(m.group(1)))
            if urlparse(l).netloc.replace('www.', '') == host.replace('www.', '') and not SKIP.search(l):
                out.append((l, text(m.group(2))))
    except Exception: pass
    return out
def score_url(u, label, nt, town, common):
    words = set(toks(urlparse(u).path.replace('-', ' ').replace('_', ' ') + ' ' + label))
    hit = [t for t in nt if t in words and t not in common]
    return len(hit) + (0.5 if town and town in words else 0), hit
async def domain(s, host_sem, dom, jobs, out):
    async with host_sem:
        sem = asyncio.Semaphore(2)
        async def g(u, t=12):
            async with sem: return await get(s, u, t)
        dead = [j for j in jobs if j['kind'] == 'dead']; par = [j for j in jobs if j['kind'] == 'parent']
        live = None
        if dead:
            u0 = dead[0]['url']; p = urlparse(u0 if '//' in u0 else '//' + u0); h = p.netloc or p.path.split('/')[0]
            bare = h.replace('www.', '')
            tries = [f'https://{h}{p.path if p.netloc else ""}', f'https://{bare}', f'https://www.{bare}', f'http://www.{bare}', f'http://{bare}']
            for t in tries:
                try:
                    st, f, hh = await g(t, 15)
                    if hh and len(text(hh)) > 200: live = [f, text(hh)[:6000]]; break
                except Exception: continue
            for j in dead: out.append({'id': j['id'], 'kind': 'dead', 'tried': tries, 'live': live})
        if not par: return
        base = f'{urlparse(par[0]["url"]).scheme or "https"}://{dom}'
        cand = {}
        for u in await sitemap_urls(s, base): cand.setdefault(u, '')
        for l, lab in await links_of(s, par[0]['url'], dom): cand[l] = (cand.get(l, '') + ' ' + lab).strip()
        # second level: links of the obvious hub pages (locations, programs, services, departments)
        hubs = [u for u in cand if re.search(r'location|program|service|department|office|find|director|facilit|clinic|practice|our-', u, re.I)][:12]
        for hu in hubs:
            for l, lab in await links_of(s, hu, dom): cand[l] = (cand.get(l, '') + ' ' + lab).strip()
        df = collections.Counter(t for j in par for t in set(toks(j['name'])))
        common = set(toks(dom.split('.')[-2] if '.' in dom else dom)) | {t for t, c in df.items() if c > max(3, len(par) * 0.5)}
        fetched = {}
        for j in par:
            nt = toks(j['name']); town = (j.get('town') or '').lower().strip()
            sc = sorted(((score_url(u, lab, nt, town, common), u) for u, lab in cand.items()), key=lambda x: -x[0][0])
            top = [(u, s_[0]) for s_, u in sc if s_[0] >= 1][:3]
            res = []
            for u, scv in top:
                if u not in fetched:
                    try:
                        st, f, hh = await g(u)
                        fetched[u] = [f, text(hh)[:6000]] if hh else None
                    except Exception: fetched[u] = None
                if fetched[u]:
                    t = fetched[u][1].lower(); hits = sum(1 for k in nt if k not in common and k in t)
                    addr = re.match(r'\s*(\d+)', j.get('address') or ''); an = bool(addr and addr.group(1) in t)
                    res.append({'url': fetched[u][0], 'url_score': scv, 'text_hits': hits, 'addr_num': an, 'text': fetched[u][1]})
            out.append({'id': j['id'], 'kind': 'parent', 'n_cand': len(cand), 'pages': res})
async def main(inp, outp):
    jobs = json.load(open(inp)); by = collections.defaultdict(list)
    for j in jobs:
        u = j['url'] if '//' in j['url'] else 'https://' + j['url']; j['url'] = u
        by[urlparse(u).netloc.lower()].append(j)
    out = []
    async with aiohttp.ClientSession(headers={'User-Agent': UA}, connector=aiohttp.TCPConnector(limit=80, ssl=False)) as s:
        hs = asyncio.Semaphore(40)
        async def guarded(d, js):
            try: await asyncio.wait_for(domain(s, hs, d, js, out), 600)
            except Exception as e:
                for j in js:
                    if not any(o['id'] == j['id'] for o in out): out.append({'id': j['id'], 'kind': j['kind'], 'error': type(e).__name__})
        await asyncio.gather(*(guarded(d, js) for d, js in by.items()))
    with gzip.open(outp, 'wt') as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + '\n')
    print(json.dumps({'jobs': len(jobs), 'domains': len(by), 'parent_with_page': sum(1 for r in out if r.get('pages')), 'dead_live': sum(1 for r in out if r.get('live'))}))
asyncio.run(main(sys.argv[1], sys.argv[2]))
