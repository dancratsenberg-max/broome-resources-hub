#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): health-department food-inspection rows ('Food service establishment — ...') that repeat a
named restaurant at the same street address with the same name start ('DOMINIC'S PIZZA' vs 'Dominic's Pizza
(Whitney Point)'). The inspection row is pulled and names the listing it repeats. Idempotent."""
import json, re, collections
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(\d+)[-\d]*\s+(?:(?:north|south|east|west|n|s|e|w|upper|lower)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
def head(n): return re.sub(r'[^a-z0-9]', '', (n or '').lower())[:4]
FSE = lambda r: (r.get('description') or '').startswith('Food service establishment')
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); idx = collections.defaultdict(list); n = 0
    for r in M:
        if not r.get('pulled') and not FSE(r):
            k = akey(r.get('address'))
            if k: idx[k].append(r)
    for r in M:
        if r.get('pulled') or not FSE(r): continue
        same = [x for x in idx.get(akey(r.get('address')), []) if head(x['name']) == head(r['name'])]
        if same: r['pulled'] = f"Food-inspection row; {same[0]['id']} ({same[0]['name'][:50]}) is the listing for this place. Dec 17 Sarge."; n += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
print(out)

# Jefferson: KOA campground filed under Associations -> Campgrounds.
p = 'masters/jefferson.json'; M = json.load(open(p, encoding='utf-8'))
for r in M:
    if r['id'] == 'JE-10568' and r.get('shelves') != ['parks-and-outdoor-places--campgrounds']:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = ['parks-and-outdoor-places--campgrounds']; r['refresh_card'] = True
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
