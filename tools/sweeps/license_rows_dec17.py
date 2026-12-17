#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): ~430 Broome rows from a state license list, each described only as 'Professional & licensed
services.' (gas stations, convenience stores, bars, golf clubs, Walmart). Same rule as the permit rows:
- same street number + street AND same name start as another listing -> pulled as a duplicate (names the one kept);
- otherwise kept, with the generic line cleared (description_was keeps it).
Also: real-estate LLCs named '... Church Street ...' filed under Faith move to Real estate. Idempotent."""
import json, re, collections, os
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(\d+)[-\d]*\s+(?:(?:north|south|east|west|n|s|e|w|upper|lower)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
def head(n): return re.sub(r'[^a-z0-9]', '', re.sub(r'^the\s+', '', (n or '').lower()))[:4]
LIC = lambda r: (r.get('description') or '').strip() == 'Professional & licensed services.'
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); idx = collections.defaultdict(list)
for r in M:
    if not r.get('pulled') and not LIC(r):
        k = akey(r.get('address'))
        if k: idx[k].append(r)
n = {'dup': 0, 'cleared': 0, 'realestate': 0}
RE_SHELF = 'home-property-and-trades--property-management'
for r in M:
    if r.get('pulled'): continue
    if (r.get('description') or '').startswith('Real estate') and any(s.startswith('faith-and-spirituality') for s in r.get('shelves') or []) and os.path.exists(f'sites/broome/sub/{RE_SHELF}.html'):
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = [RE_SHELF]; r['refresh_card'] = True; n['realestate'] += 1
    if not LIC(r): continue
    same = [x for x in idx.get(akey(r.get('address')), []) if head(x['name']) == head(r['name'])]
    if same: r['pulled'] = f"License-list row; {same[0]['id']} ({same[0]['name'][:50]}) is the listing for this place. Dec 17 Sarge."; n['dup'] += 1
    else: r['description_was'] = r['description']; r['description'] = ''; r['refresh_card'] = True; n['cleared'] += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)
