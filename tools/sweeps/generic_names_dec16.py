#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): food listings named only 'Food Pantry', 'Community Meal/Soup Kitchen' and similar (imported
program rows with no organization name). Idempotent.
- If a named listing at the same street address already covers the same service (its name says pantry / meal / kitchen /
  summer food), the generic row is a duplicate: pulled, pointing at that listing.
- Otherwise the row is renamed after where it is: 'Food pantry at <the named place at that address>', or
  'Food pantry at <street address>' when nothing else is listed there. Old name kept in name_was.
Also pulls two audit-narrative rows that were showing as listings (P-8629, P-9065) and fixes Broome food-shelf misfits."""
import json, re, collections
GEN = re.compile(r'(food pantry|food pantries|pantry|community meal/soup kitchen|soup kitchen|home-delivered meals|summer food program|community meal|meals)', re.I)
SVC = {'pantry': re.compile(r'pantr|food bank|cupboard|chow', re.I), 'meal': re.compile(r'meal|kitchen|dinner|lunch|breakfast|supper|soup', re.I),
       'summer': re.compile(r'summer (food|meal)', re.I), 'delivered': re.compile(r'deliver|meals on wheels', re.I)}
HOSTY = re.compile(r'church|temple|chapel|ministr|parish|synagogue|mission|salvation|legion|center|centre|club|library|school|pantry|apartments|house|hall|ymca|ywca|united way|catholic|methodist|baptist|lutheran|presbyterian|episcopal', re.I)
LABEL = {'pantry': 'Food pantry', 'meal': 'Community meal', 'summer': 'Summer meals', 'delivered': 'Home-delivered meals'}
def svc(n):
    n = n.lower()
    if 'summer' in n: return 'summer'
    if 'deliver' in n: return 'delivered'
    if 'meal' in n or 'kitchen' in n: return 'meal'
    return 'pantry'
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(\d+)\s+(?:(?:north|south|east|west|n|s|e|w)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
def street(a):
    return re.split(r',', a or '')[0].strip()
PULL_EXTRA = {'broome': {'P-8629': 'Audit narrative text, not a listing (Dec 16 Sarge).', 'P-9065': 'Audit narrative text, not a listing (Dec 16 Sarge).',
                         'P-4928': 'National commercial weight-management meal plans, not a local food resource (Dec 16 Sarge).',
                         'P-18810': 'Antwerp is in Jefferson County; listed on the Jefferson Hub (JE-9887). Dec 16 Sarge.'}}
FIX_EXTRA = {'broome': {'P-22316': {'lane': 'Community Information & Media', 'sub': 'Public calendars', 'category': 'Public calendars'},
                        'P-22319': {'lane': 'Community Information & Media', 'sub': 'Public calendars', 'category': 'Public calendars'},
                        'P-261': {'shelves': ['shopping-and-retail--thrift-stores'], 'lane': 'Shopping & Retail', 'sub': 'Thrift stores', 'category': 'Thrift stores'}}}
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8'))
    live = [r for r in M if not r.get('pulled')]
    idx = collections.defaultdict(list)
    for r in live:
        if not GEN.fullmatch((r.get('name') or '').strip()):
            k = akey(r.get('address'))
            if k: idx[k].append(r)
    pulled = renamed = 0
    for r in live:
        n = (r.get('name') or '').strip()
        if not GEN.fullmatch(n): continue
        s = svc(n); hosts = idx.get(akey(r.get('address')), [])
        same = [h for h in hosts if SVC[s].search(h.get('name', ''))]
        if same:
            r['pulled'] = f"Duplicate of {same[0]['id']} ({same[0]['name'][:60]}) at the same address; imported row had no organization name. Dec 16 Sarge."
            pulled += 1; continue
        host = next((h for h in hosts if HOSTY.search(h.get('name', ''))), None)
        where = host['name'].split(' — ')[0].split(' - ')[0].strip() if host else street(r.get('address'))
        if not where: continue
        if r['id'] == 'P-26222': where = None
        r['name_was'] = n; r['name'] = f"{LABEL[s]} at {where}" if where else "Mom's Meals (home-delivered meals, ships to New York)"; r['refresh_card'] = True; renamed += 1
    for i, why in PULL_EXTRA.get(c, {}).items():
        for r in M:
            if r['id'] == i and not r.get('pulled'): r['pulled'] = why; pulled += 1
    for i, ch in FIX_EXTRA.get(c, {}).items():
        for r in M:
            if r['id'] == i and any(r.get(k) != v for k, v in ch.items()):
                if 'shelves' in ch: r.setdefault('moved_from', r.get('shelves'))
                r.update(ch); r['refresh_card'] = True
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    out[c] = {'pulled': pulled, 'renamed': renamed}
print(out)
