#!/usr/bin/env python3
"""Organization pages index (Otis, Dec 20). Fixes the wiring defect where sites/<county>/org/index.html
listed one organization (Broome, Tioga) or did not exist (Jefferson) while 61-170 live pages sat unlinked.

Lists ONLY pages that are already live (sites/<county>/org/<slug>.html) AND whose spec is not held.
It never builds or publishes an org page and never touches held/refused specs, so nothing held goes live.
Grouped by the spec's "area"; head/styles/top bar copied from a live org page of the same county.
Run: python3 tools/orgs/build_org_index.py <county|all>"""
import glob, html as H, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
e = lambda s: H.escape(str(s or ''), quote=True)


def build(c):
    org = os.path.join(ROOT, 'sites', c, 'org')
    pages = sorted(os.path.basename(f)[:-5] for f in glob.glob(f'{org}/*.html') if not f.endswith('/index.html'))
    specs = {}
    for f in glob.glob(os.path.join(ROOT, 'staging/orgs', c, 'spec', '*.json')):
        specs[os.path.basename(f)[:-5]] = json.load(open(f, encoding='utf-8'))
    rows, skipped = [], []
    for s in pages:
        sp = specs.get(s, {})
        if sp.get('hold'):
            skipped.append(s); continue
        t = open(f'{org}/{s}.html', encoding='utf-8').read()
        name = sp.get('name') or H.unescape(re.sub(r'<[^>]+>', '', (re.search(r'<h1>(.*?)</h1>', t, re.S) or [None, s])[1]))
        area = sp.get('area') or 'Help and services'
        aka = sp.get('aka')
        aka = '; '.join(aka) if isinstance(aka, list) else (aka or '')
        rows.append((area, name, s, aka))
    tmpl = open(f'{org}/{pages[0]}.html', encoding='utf-8').read()
    head = tmpl[:tmpl.find('<title>')] + f'<title>Organization pages · {NAMES[c]} Resources Hub</title>' \
        + f'<meta name="description" content="Wikipedia-style pages for {NAMES[c]} County organizations: what they do, programs, locations and how to get help.">' \
        + tmpl[tmpl.find('<link rel="preconnect"'):tmpl.find('</head>')]
    bar = re.search(r'<nav class="hubbar".*?</nav>', tmpl, re.S).group(0)
    areas = {}
    for area, name, slug, aka in sorted(rows, key=lambda r: (r[0].lower(), r[1].lower())):
        areas.setdefault(area, []).append((name, slug, aka))
    aid = lambda a: 'a-' + re.sub(r'[^a-z0-9]+', '-', a.lower()).strip('-')
    toc = '<nav class="toc" aria-label="Contents"><b>Contents</b>' + ''.join(
        f'<a href="#{aid(a)}">{e(a)} ({len(v)})</a>' for a, v in areas.items()) + '</nav>'
    body = ''.join(
        f'<h2 id="{aid(a)}">{e(a)}</h2><ul>' + ''.join(
            f'<li><a href="{e(s)}.html">{e(n)}</a>' + (f' <span class="aka">— also known as {e(k)}</span>' if k else '') + '</li>'
            for n, s, k in v) + '</ul>' for a, v in areas.items())
    page = (head + '</head><body>' + bar + '<p class="crumbline">Organizations</p><main class="org"><article>'
            '<h1>Organization pages</h1><p class="lead">Full pages for local organizations: what they do, every program, '
            f'locations, hours, how to get help, and where each fact came from. {len(rows)} organizations so far.</p>'
            + toc + body + '<p class="checked">More organizations are being added. We check this information, but places change and we make mistakes. <strong>Call ahead before you go.</strong> See something wrong? '
            f'<a href="mailto:{c}@resourcehubs.org">Tell us</a>.</p></article></main></body></html>')
    open(f'{org}/index.html', 'w', encoding='utf-8').write(page)
    n_search = connect_search(c, rows, specs)
    n_map = connect_sitemap(c, [s for _, _, s, _ in rows])
    return {'county': c, 'listed': len(rows), 'areas': len(areas), 'skipped_held': skipped,
            'search_entries': n_search, 'sitemap_urls': n_map}


def connect_search(c, rows, specs):
    """Org pages as entries in the site search index (ids ORG-<slug>); old ORG- entries replaced, nothing else touched."""
    p = os.path.join(ROOT, 'sites', c, 'phase20-search-index.json')
    raw = open(p, encoding='utf-8').read(); X = json.loads(raw)
    X = [x for x in X if not str(x.get('id', '')).startswith('ORG-')]
    X.append({'id': 'ORG-index', 'title': 'Organization pages (all)', 'shelf': 'Organization pages',
              'href': 'org/index.html', 'img': '', 'text': 'Full pages for local organizations: programs, locations, how to get help.', 'canSave': False})
    for area, name, slug, aka in rows:
        lead = re.sub(r'\[s\d+\]|\*\*|<[^>]+>', '', specs.get(slug, {}).get('lead', ''))
        X.append({'id': f'ORG-{slug}', 'title': name, 'shelf': f'Organization pages / {area}', 'href': f'org/{slug}.html',
                  'img': '', 'text': ' '.join(t for t in (aka, lead) if t)[:600], 'canSave': False})
    open(p, 'w', encoding='utf-8').write(json.dumps(X, ensure_ascii=False, separators=(',', ':')) + ('\n' if raw.endswith('\n') else ''))
    return len(rows) + 1


def connect_sitemap(c, slugs):
    """Add /org/ and every live org page to sitemap.xml (old /org/ entries replaced)."""
    p = os.path.join(ROOT, 'sites', c, 'sitemap.xml')
    t = open(p, encoding='utf-8').read()
    base = re.search(r'<loc>(https://[^/<]+)/?</loc>', t).group(1)
    t = re.sub(r'\s*<url><loc>' + re.escape(base) + r'/org/[^<]*</loc></url>', '', t)
    add = ''.join(f'\n  <url><loc>{base}/org/{s}.html</loc></url>' for s in [''] + slugs).replace('/org/.html', '/org/')
    t = re.sub(r'\s*<url><loc>[^<]*/situations/guide/[^<]*</loc></url>', '', t)
    gd = os.path.join(ROOT, 'sites', c, 'situations', 'guide')
    if os.path.isdir(gd):  # Dec 28: situation guides were missing from every sitemap
        add += ''.join(f'\n  <url><loc>{base}/situations/guide/{f}</loc></url>' for f in sorted(os.listdir(gd)) if f.endswith('.html'))
    t = t.replace('\n</urlset>', add + '\n</urlset>')
    # Dec 28 (Gus audit): Pages 308-redirects .html to the clean path, and the bare apex
    # 301s to broome. List only final URLs, on the county's own host, once each.
    host = f'https://{c}.resourcehubs.org'
    def fix(m):
        u = re.sub(r'^https://(?:[a-z]+\.)?resourcehubs\.org', host, m.group(1))
        u = re.sub(r'/index\.html$', '/', u)
        u = re.sub(r'\.html$', '', u)
        return u
    seen, out = set(), []
    for m in re.finditer(r'<url><loc>([^<]+)</loc>(<lastmod>[^<]*</lastmod>)?</url>', t):  # Dec 30: keep dated entries (answers, health topics)
        u = fix(m)
        if u not in seen:
            seen.add(u); out.append(f'  <url><loc>{u}</loc>{m.group(2) or ""}</url>')
    t = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(out) + '\n</urlset>\n'
    open(p, 'w', encoding='utf-8').write(t)
    open(os.path.join(ROOT, 'sites', c, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nSitemap: {host}/sitemap.xml\n')
    return len(out)


if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else 'all'
    for c in (NAMES if arg == 'all' else [arg]):
        print(json.dumps(build(c)))
