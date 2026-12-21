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
            + toc + body + '<p class="checked">More organizations are being added. Something wrong? '
            '<a href="/situations/tell-us.html">Tell us</a>.</p></article></main></body></html>')
    open(f'{org}/index.html', 'w', encoding='utf-8').write(page)
    return {'county': c, 'listed': len(rows), 'areas': len(areas), 'skipped_held': skipped}


if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else 'all'
    for c in (NAMES if arg == 'all' else [arg]):
        print(json.dumps(build(c)))
