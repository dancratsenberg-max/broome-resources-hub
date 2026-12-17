#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): misfits on Tioga and Jefferson help shelves. Idempotent."""
import json
RENAME = {'tioga': {'TI-1707': 'SNAP / food benefits help — Tioga Center', 'TI-1708': 'SNAP / food benefits help — Waverly',
                    'TI-1709': 'SNAP / food benefits help — Newark Valley', 'TI-1710': 'SNAP / food benefits help — Owego'},
          'jefferson': {'JE-9718': "Mom's Meals (home-delivered meals, ships to New York)"}}
PULL = {'jefferson': {'JE-8068': 'State food-service record for a prison kitchen, not a public food resource.',
                      'JE-8102': 'State food-service record for a school athletic-field concession stand, not a public food resource.',
                      'JE-5904': "Members-only employee benefit fund (VEBA), not a public resource.",
                      'JE-6059': 'Members-only union welfare fund, not a public resource.',
                      'JE-10922': 'Members-only union benefit funds, not a public resource.'}}
MOVE = {'jefferson': {'JE-5933': ['sports-and-active-recreation--youth-sports'], 'JE-6062': ['sports-and-active-recreation--youth-sports']}}
out = {}
for c in ['tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); n = 0
    for r in M:
        i = r['id']
        if i in RENAME.get(c, {}) and r.get('name') != RENAME[c][i]:
            r.setdefault('name_was', r.get('name')); r['name'] = RENAME[c][i]; r['refresh_card'] = True; n += 1
        if i in PULL.get(c, {}) and not r.get('pulled'): r['pulled'] = PULL[c][i] + ' Dec 17 Sarge.'; n += 1
        if i in MOVE.get(c, {}) and r.get('shelves') != MOVE[c][i]:
            r.setdefault('moved_from', r.get('shelves')); r['shelves'] = MOVE[c][i]; r['refresh_card'] = True; n += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
print(out)

# Broome hospitals shelf: environmental-compliance permit rows showing as hospitals.
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); k = 0
for r in M:
    if r['id'] == 'P-18158' and not r.get('pulled'): r['pulled'] = 'Environmental-permit row; UHS Wilson is listed as P-17107. Dec 17 Sarge.'; k += 1
    if r['id'] == 'P-27844' and not r.get('pulled'): r['pulled'] = 'Environmental-permit row; UHS Hospitals is listed as P-17093 / P-17107. Dec 17 Sarge.'; k += 1
    if r['id'] == 'P-17941' and 'environmental' in (r.get('description') or ''):
        r['description'] = 'New York State Office of Mental Health psychiatric center in Binghamton.'; r['name'] = 'NYS Binghamton Psychiatric Center'; r['refresh_card'] = True; k += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'broome_hospitals': k})
