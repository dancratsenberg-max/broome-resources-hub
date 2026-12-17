#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): EPA facility-registry rows on all 3 Hubs (description 'EPA FRS Registry ID ...; EPA programs:
AIRS/AFS'), e.g. a body shop filed under Discount stores, a property under Public parks. Same rule as the permit rows:
- another listing at the same street number + street -> pulled as a duplicate (names the listing it repeats);
- named like a site, not a place to visit (PROPERTY, WELL #, TREATMENT PLANT, CREEKS AND OTHERS, SPILL, LANDFILL) -> pulled;
- otherwise kept, with the meaningless registry text cleared (description_was keeps it).
Plus Broome inspection sub-areas named like '(SKY BOX AREA)' / '(DINING ROOM)' and code-named rows. Idempotent."""
import json, re, collections
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(\d+)[-\d]*\s+(?:(?:north|south|east|west|n|s|e|w)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
SITE = re.compile(r'\bPROPERTY\b|WELL #|TREATMENT PLANT|CREEKS AND|\bSPILL\b|LANDFILL|\bSITE\b|\bMGP\b|REMEDIATION|\bUST\b|TANK FARM', re.I)
EPA = lambda r: 'EPA FRS Registry' in (r.get('description') or '')
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8'))
    idx = collections.defaultdict(list)
    for r in M:
        if not r.get('pulled') and not EPA(r):
            k = akey(r.get('address'))
            if k: idx[k].append(r)
    n = {'dup': 0, 'site': 0, 'cleared': 0, 'junk': 0}
    for r in M:
        if r.get('pulled'): continue
        if c == 'broome' and (re.match(r'^\(', r['name']) or re.match(r'^\d{6,}', r['name'])):
            r['pulled'] = 'Inspection sub-area or code-named row, not a place name. Dec 17 Sarge.'; n['junk'] += 1; continue
        if not EPA(r): continue
        same = idx.get(akey(r.get('address')), [])
        if same: r['pulled'] = f"EPA facility-registry row; {same[0]['id']} ({same[0]['name'][:50]}) is the listing at this address. Dec 17 Sarge."; n['dup'] += 1
        elif SITE.search(r['name']): r['pulled'] = 'EPA facility-registry site (property, well, plant), not a place for residents. Dec 17 Sarge.'; n['site'] += 1
        else: r['description_was'] = r['description']; r['description'] = ''; r['refresh_card'] = True; n['cleared'] += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
# hand: physical therapy practice filed under Parks
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8'))
for r in M:
    if r['id'] == 'P-23584' and r.get('shelves') != ['rehabilitation-and-daily-care--physical-therapy']:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = ['rehabilitation-and-daily-care--physical-therapy']; r['refresh_card'] = True
    if r['id'] == 'P-17627' and not r.get('pulled'): r['pulled'] = 'Campground well treatment plant (permit row), not a place for residents. Dec 17 Sarge.'
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(out)
