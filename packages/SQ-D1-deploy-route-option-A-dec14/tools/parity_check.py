#!/usr/bin/env python3
"""parity_check.py (Sarge, Dec 13) - run after EVERY deploy (any packet): flags a change that reached one Hub but not the others.
Usage:  python3 -I parity_check.py live                 # compares the three live Hubs
        python3 -I parity_check.py trees <broome> <tioga> <jefferson>   # compares three deploy trees before deploying
Shared files are compared after county names/hosts are normalized. Files that hold county data, and pages on the agreed
county-only list, are allowed to differ (parity_allow.json). Exit 1 = something differs that should not. Read-only."""
import sys, os, re, json, hashlib, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); A = json.load(open(os.path.join(HERE, 'parity_allow.json')))
HOST = {'broome': 'https://resourcehubs.org', 'tioga': 'https://tioga.resourcehubs.org', 'jefferson': 'https://jefferson.resourcehubs.org'}
def normc(s):
    s = re.sub(r'(tioga|jefferson|broome)(\.resourcehubs\.org|-resources-hub)', r'COUNTY\2', s, flags=re.I)
    return re.sub(r'\b(broome|tioga|jefferson)\b', 'county', re.sub(r'\b(Broome|Tioga|Jefferson)\b', 'County', s))
mode = sys.argv[1]
def read(c, p):
    if mode == 'live':
        try: return urllib.request.urlopen(urllib.request.Request(HOST[c] + '/' + p + '?parity=1', headers={'User-Agent': 'Mozilla/5.0 parity-check'}), timeout=40).read().decode('utf-8', 'replace')
        except Exception: return None
    t = dict(zip(('broome', 'tioga', 'jefferson'), sys.argv[2:5]))[c]; f = os.path.join(t, p)
    return open(f, encoding='utf-8', errors='replace').read() if os.path.exists(f) else None
def pages(c):
    if mode == 'live':
        sm = urllib.request.urlopen(urllib.request.Request(HOST[c] + '/sitemap.xml', headers={'User-Agent': 'Mozilla/5.0 parity-check'}), timeout=40).read().decode()
        return {re.sub(r'https://[^/]+/', '', u) for u in re.findall(r'<loc>([^<]+)</loc>', sm)}
    t = dict(zip(('broome', 'tioga', 'jefferson'), sys.argv[2:5]))[c]
    return {os.path.relpath(os.path.join(d, f), t).replace('\\', '/') for d, _, fs in os.walk(t) for f in fs if f.endswith('.html')}
issues, same = [], 0
for p in A['shared_files']:
    v = {c: read(c, p) for c in HOST}
    if any(x is None for x in v.values()): issues.append({'file': p, 'problem': 'missing on ' + ', '.join(c for c, x in v.items() if x is None)}); continue
    if p in A['county_data_files']: continue
    h = {c: hashlib.sha256(normc(x).encode()).hexdigest()[:10] for c, x in v.items()}
    if len(set(h.values())) > 1: issues.append({'file': p, 'problem': 'differs beyond county names', 'versions': h})
    else: same += 1
P = {c: pages(c) for c in HOST}; allow = set(A['county_only_pages'])
def ok_page(p): return p in allow or any(re.match(rx, p) for rx in A['county_only_patterns'])
for c in HOST:
    others = [o for o in HOST if o != c]
    only = sorted(p for p in P[c] if all(p not in P[o] for o in others) and not ok_page(p))
    if only: issues.append({'hub': c, 'problem': 'pages only on this Hub (not on the agreed county-only list)', 'count': len(only), 'first': only[:15]})
print(json.dumps({'mode': mode, 'shared_files_same': same, 'issues': issues}, indent=1)); sys.exit(1 if issues else 0)
