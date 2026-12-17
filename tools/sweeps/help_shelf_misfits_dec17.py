#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): misfits on Broome help shelves (Housing, Safety, Money). Idempotent.
Jefferson-County / out-of-county organizations pulled from Broome; three Jefferson ones the Jefferson Hub lacked are
copied there first (JE-FROMB-n). Wrong-shelf rows moved."""
import json
PULL = {'P-20519': 'South Jefferson Rescue Squad (Jefferson County); on the Jefferson Hub (JE-6259).',
        'P-20562': 'Black River Ambulance Squad (Jefferson County); on the Jefferson Hub (JE-5801).',
        'P-20574': 'Cape Vincent Housing Corp (Jefferson County); on the Jefferson Hub (JE-5928).',
        'P-20537': 'North Country Air Evac (Northern NY); copied to the Jefferson Hub.',
        'P-20699': 'Cape-Lyme Housing Corp (Jefferson County); copied to the Jefferson Hub.',
        'P-20758': 'Black River Housing Council (Jefferson County); copied to the Jefferson Hub.',
        'P-1300': 'Sidney EMS is in Delaware County, not Broome.'}
COPY = ['P-20537', 'P-20699', 'P-20758']
MOVE = {'P-25867': ['safety-and-crisis-help--emergency-medical-services'],   # Yellow Dot: card in the car for first responders
        'P-25872': ['safety-and-crisis-help--crisis-lines'],
        'P-25878': ['money-bills-and-benefits--utility-and-heating-help'],
        'P-25812': ['government-and-public-services--town-and-village-offices'],
        'P-25899': ['government-and-public-services--town-and-village-offices'],
        'P-1906': ['home-property-and-trades--storage'], 'P-24892': ['home-property-and-trades--storage']}
B = json.load(open('masters/broome.json', encoding='utf-8')); J = json.load(open('masters/jefferson.json', encoding='utf-8'))
have = {r.get('copied_from') for r in J}; nxt = 1 + max([int(r['id'].split('-')[-1]) for r in J if r['id'].startswith('JE-FROMB-')] or [0])
n = 0
for r in B:
    if r['id'] in COPY and r['id'] not in have:
        c = {k: v for k, v in r.items() if k not in ('pulled', 'moved_from')}
        c.update({'id': f'JE-FROMB-{nxt}', 'county': 'Jefferson', 'copied_from': r['id']}); nxt += 1; J.append(c); n += 1
    if r['id'] in PULL and not r.get('pulled'): r['pulled'] = PULL[r['id']] + ' Dec 17 Sarge.'; n += 1
    if r['id'] in MOVE and r.get('shelves') != MOVE[r['id']]:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = MOVE[r['id']]; r['refresh_card'] = True; n += 1
json.dump(B, open('masters/broome.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(J, open('masters/jefferson.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'changed': n})
