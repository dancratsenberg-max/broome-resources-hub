#!/usr/bin/env python3
"""Build sites/<county>/sub-pages-map.json (lane, sub, count, file) from the county's own /sub/ pages.
Broome already has one; Tioga and Jefferson didn't, so Basics Today and the right-panel tools showed
"Some folder data unavailable" there. Run: python3 tools/sub_pages_map.py tioga jefferson"""
import os, re, sys, json, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for c in sys.argv[1:]:
    d = os.path.join(ROOT, 'sites', c, 'sub'); out = []
    for f in sorted(os.listdir(d)):
        if not f.endswith('.html') or f == 'index.html': continue
        s = open(os.path.join(d, f), encoding='utf-8', errors='ignore').read()
        cr = re.search(r'class="crumbs".*?href="\.\./cat/[^"]+">([^<]+)</a>.*?</span>([^<]+)</div>', s, re.S)
        h1 = re.search(r'<h1[^>]*>([^<]+)', s)
        if not (cr or h1): continue
        lane = html.unescape(cr.group(1)).strip() if cr else ''
        sub = html.unescape((cr.group(2) if cr else h1.group(1))).strip()
        n = len(re.findall(r'class="(?:lrow|[^"]*\b(?:card|cp-row)\b)"', s))
        out.append({'lane': lane, 'sub': sub, 'count': n, 'file': f})
    json.dump(out, open(os.path.join(ROOT, 'sites', c, 'sub-pages-map.json'), 'w'), ensure_ascii=False)
    print(c, len(out), 'folders;', sum(1 for x in out if not x['lane']), 'without a lane;', out[:2])
