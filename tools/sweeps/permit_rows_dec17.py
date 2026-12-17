#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): 573 Broome rows came from an environmental-permit dataset; every one is described as
'Employers & industry — environmental compliance.', which means nothing to a resident, and many repeat a real listing.
- If another (non-permit) Broome listing sits at the same street number + street, the permit row is pulled as a duplicate.
- Otherwise the permit row stays, but the meaningless description is cleared (description_was keeps it)."""
import json, re, collections
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(\d+)[-\d]*\s+(?:(?:north|south|east|west|n|s|e|w)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
P = 'masters/broome.json'; M = json.load(open(P, encoding='utf-8'))
PERMIT = lambda r: 'environmental compliance' in (r.get('description') or '')
idx = collections.defaultdict(list)
for r in M:
    if not r.get('pulled') and not PERMIT(r):
        k = akey(r.get('address'))
        if k: idx[k].append(r)
n = {'pulled_dup': 0, 'cleared': 0}
for r in M:
    if r.get('pulled') or not PERMIT(r): continue
    same = idx.get(akey(r.get('address')), [])
    if same:
        r['pulled'] = f"Environmental-permit row; {same[0]['id']} ({same[0]['name'][:50]}) is the listing at this address. Dec 17 Sarge."; n['pulled_dup'] += 1
    else:
        r['description_was'] = r['description']; r['description'] = ''; r['refresh_card'] = True; n['cleared'] += 1
json.dump(M, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)
