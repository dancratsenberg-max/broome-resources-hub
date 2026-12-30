#!/usr/bin/env python3
"""search_pages.py (Sarge, Dec 29 2026): let the search box find the Hub's own pages, not only listings.
Answers, step-by-step guides, health topics, topic pages and mini tools were not reliably findable from the search box. This writes one small list per county,
/data/search-pages.json  [{t: title, h: address, k: kind, x: short text}], read by /assets/search-pages.js on the search page.
Run after every build:  search_pages.py <repo root> [--install]
--install also copies search-pages.js into each county's /assets/ and adds its script tag to search.html (once).
Reads only pages that are in the built site folder. Skips index pages and any page marked noindex."""
import sys, re, json, html, pathlib, shutil
KINDS = [('answers', 'Answer'), ('situations/guide', 'Step-by-step guide'), ('situation', 'Step-by-step guide'), ('guides', 'Guide'),
         ('health-topics', 'Health topic'), ('topics', 'Topic page'), ('mini', 'Tool'), ('apps/mini', 'Tool'), ('apps/tools', 'Tool')]
TAG = '<script src="/assets/search-pages.js?v=20261229a" defer></script>'
ANCHOR = '<script src="/assets/search-plus.js'
def clean(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
def one(path, site, kind):
    s = path.read_text(encoding='utf-8', errors='ignore')
    if re.search(r'<meta[^>]+name="robots"[^>]+noindex', s, re.I): return None
    m = re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S | re.I) or re.search(r'<title>(.*?)</title>', s, re.S | re.I)
    if not m: return None
    t = re.split(r' [·—|-] Resource Hubs?', clean(m.group(1)))[0].split(' · ')[0].strip()
    if not t: return None
    d = re.search(r'<meta name="description" content="([^"]*)"', s, re.I)
    x = clean(d.group(1)) if d else ''
    if not x:
        p = re.search(r'<p[^>]*>(.*?)</p>', s[s.lower().find('<h1'):], re.S | re.I)
        x = clean(p.group(1)) if p else ''
    return {'t': t, 'h': path.relative_to(site).as_posix(), 'k': kind, 'x': x[:160]}
def main():
    root = pathlib.Path(sys.argv[1]); install = '--install' in sys.argv; here = pathlib.Path(__file__).parent
    for c in ('broome', 'tioga', 'jefferson'):
        site = root / 'sites' / c; rows = []
        for folder, kind in KINDS:
            for p in sorted((site / folder).rglob('*.html')) if (site / folder).is_dir() else []:
                if p.name == 'index.html': continue
                r = one(p, site, kind)
                if r: rows.append(r)
        (site / 'data' / 'search-pages.json').write_text(json.dumps(rows, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(c, len(rows), 'pages:', {k: sum(1 for r in rows if r['k'] == k) for k in dict.fromkeys(k for _, k in KINDS)})
        if install:
            shutil.copyfile(here / 'search-pages.js', site / 'assets' / 'search-pages.js')
            sh = site / 'search.html'; s = sh.read_text(encoding='utf-8')
            if 'search-pages.js' not in s:
                if s.count(ANCHOR) != 1: sys.exit(f'ANCHOR x{s.count(ANCHOR)} in {sh}')
                sh.write_text(s.replace(ANCHOR, TAG + ANCHOR), encoding='utf-8'); print('  tag added to', sh)
main()
