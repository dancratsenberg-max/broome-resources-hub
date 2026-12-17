#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): Broome Everyday Essentials misfits found while reviewing the live site. Idempotent.
Moves: a trucking business off Hygiene supplies; thrift shops (paid) from Clothing closets to Thrift stores;
a Red Cross listing off Clothing closets to Disaster relief. Pull: a Northern NY (Jefferson County) baby pantry that is
already listed on the Jefferson Hub."""
import json
MOVE = {
    'P-22342': ['wholesale-distribution-and-logistics--trucking-and-freight'],
    'P-20050': ['shopping-and-retail--thrift-stores'],
    'P-25827': ['shopping-and-retail--thrift-stores'],
    'P-25945': ['shopping-and-retail--thrift-stores'],
    'P-25693': ['safety-and-crisis-help--disaster-relief'],
}
PULL = {'P-19547': 'Northern New York Baby Pantry serves Jefferson County, not Broome; it is listed on the Jefferson Hub (JE-4605). Dec 16 Sarge.'}
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); n = 0
for r in M:
    if r['id'] in MOVE and r.get('shelves') != MOVE[r['id']]:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = MOVE[r['id']]; r['refresh_card'] = True; n += 1
    if r['id'] in PULL and not r.get('pulled'):
        r['pulled'] = PULL[r['id']]; n += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'changed': n})
