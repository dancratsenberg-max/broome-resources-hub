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
TAG = '<script src="/assets/search-pages.js?v=20261230c" defer></script>'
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
        said = {}
        try:   # the site's own resident sentences, already tied to guides: situations-all.json items + situation-guides-<county>.json
            sent = {x[0]: x[1] for x in json.loads((site / 'data' / 'situations-all.json').read_text(encoding='utf-8'))['items']}
            for i, pg in json.loads((site / 'data' / f'situation-guides-{c}.json').read_text(encoding='utf-8')).items():
                if i in sent and sent[i] not in said.setdefault(pg, []): said[pg].append(sent[i])
        except Exception as e: print('  no resident sentences for', c, e)
        for folder, kind in KINDS:
            for p in sorted((site / folder).rglob('*.html')) if (site / folder).is_dir() else []:
                if p.name == 'index.html': continue
                r = one(p, site, kind)
                if r:
                    if said.get(r['h']): r['s'] = said[r['h']]
                    rows.append(r)
        (site / 'data' / 'search-pages.json').write_text(json.dumps(rows, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print('  guides with resident sentences:', sum(1 for r in rows if r.get('s')), 'sentences:', sum(len(r.get('s', [])) for r in rows))
        print(c, len(rows), 'pages:', {k: sum(1 for r in rows if r['k'] == k) for k in dict.fromkeys(k for _, k in KINDS)})
        if install:
            shutil.copyfile(here / 'search-pages.js', site / 'assets' / 'search-pages.js')
            sh = site / 'search.html'; s = sh.read_text(encoding='utf-8')
            if 'search-pages.js' in s and TAG not in s:
                sh.write_text(re.sub(r'<script src="/assets/search-pages\.js[^"]*" defer></script>', TAG, s), encoding='utf-8'); print('  tag version updated in', sh)
            elif 'search-pages.js' not in s:
                if s.count(ANCHOR) != 1: sys.exit(f'ANCHOR x{s.count(ANCHOR)} in {sh}')
                sh.write_text(s.replace(ANCHOR, TAG + ANCHOR), encoding='utf-8'); print('  tag added to', sh)
main()
