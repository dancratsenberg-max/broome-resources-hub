#!/usr/bin/env python3
"""retire101.py (Sarge, Dec 28 2026; Maxine's 101 Situations migration handoff, steps 3-4).
Retires the old /door/101-situations page into Find My Situation (/situations/) without losing links.

  python3 tools/retire101.py tioga [--dry]

1. Every link to /door/101-situations.html(#p11-need-N) in the county's site files becomes
   /situations/?q=<that card's title> (the card's own anchor, from situations-<county>.json), or
   /situations/ when there is no anchor. Relative forms (../, ./, bare) included. Images untouched.
2. The old URL stays reachable (200) as a small router page, because #fragments never reach the
   server: the page reads the fragment in the browser and sends the visitor to the matching card.
3. Sitemap entry dropped, offline cache list and the offline fallback page point at /situations/,
   /guided-help redirects point at /situations/, the old "101 Situations" label reads Find My Situation.
"""
import json, os, re, sys, urllib.parse, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
MARK = 'data-retired-101'
LINK = re.compile(r'(?:\.\./|\./)*/?door/101-situations(?:\.html)?(#p11-need-\d+)?(?=["\'\s)<>?]|$)')

def amap(c):
    d = json.load(open(f'sites/{c}/data/situations-{c}.json'))
    return {s['anchor']: s['t'] for s in d['situations'] if s.get('anchor')}

def target(A, frag):
    t = A.get(frag[1:]) if frag else None
    return '/situations/?q=' + urllib.parse.quote(t) if t else '/situations/'

ROUTER = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><link rel="canonical" href="/situations/">
<title>Find My Situation · {name} Resources Hub</title>
<script>(function(){{var M={map};var h=(location.hash||'').slice(1),t=M[h];
location.replace('/situations/'+(t?'?q='+encodeURIComponent(t):''))}})();</script></head>
<body {mark}><main style="font:16px/1.5 system-ui,sans-serif;max-width:40em;margin:2em auto;padding:0 1em">
<h1>Find My Situation</h1><p>This page moved. <a href="/situations/">Open Find My Situation</a> to see every situation and the places that help.</p>
</main></body></html>
"""

def run(c, dry=False):
    A = amap(c)
    rep = {'county': c, 'files': 0, 'links': 0, 'deep_links': 0, 'unmapped_deep': set()}
    old = f'sites/{c}/door/101-situations.html'
    for p in glob.glob(f'sites/{c}/**/*', recursive=True):
        if not os.path.isfile(p) or p == old or not p.endswith(('.html', '.js', '.mjs', '.json', '.xml', '.txt')) or os.path.basename(p) in ('_redirects', 'situations302-saved.json'):
            continue
        try: s = open(p, encoding='utf-8').read()
        except Exception: continue
        if 'door/101-situations' not in s and '101 Situations' not in s: continue
        n = s
        if p.endswith('sitemap.xml'):
            n = re.sub(r'\s*<url><loc>[^<]*door/101-situations[^<]*</loc></url>', '', n)
        def sub(m):
            rep['links'] += 1
            if m.group(1):
                rep['deep_links'] += 1
                if m.group(1)[1:] not in A: rep['unmapped_deep'].add(m.group(1))
            return target(A, m.group(1))
        n = LINK.sub(sub, n)
        n = n.replace('>101 Situations<', '>Find My Situation<').replace("['101 Situations',", "['Find My Situation',") \
             .replace('Needs checklist: 101 Situations', 'Needs checklist: Find My Situation').replace('Search 101 Situations', 'Search Find My Situation')
        if n != s:
            rep['files'] += 1
            if not dry: open(p, 'w', encoding='utf-8').write(n)
    rd = f'sites/{c}/_redirects'
    if os.path.exists(rd):
        s = open(rd).read(); n = s.replace('/door/101-situations.html 302', '/situations/ 302')
        if n != s and not dry: open(rd, 'w').write(n)
    if not dry:
        open(old, 'w', encoding='utf-8').write(ROUTER.format(name=c.capitalize(), map=json.dumps(A, ensure_ascii=False), mark=MARK))
    rep['unmapped_deep'] = sorted(rep['unmapped_deep'])
    json.dump(rep, open(f'reports/retire101_{c}.json', 'w'), indent=1)
    print(json.dumps({k: (len(v) if isinstance(v, list) else v) for k, v in rep.items()}))

if __name__ == '__main__':
    run(sys.argv[1], '--dry' in sys.argv)
