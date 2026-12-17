#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Broome housing shelves. 'Rental applications' had picked up anything with 'rental' in it
(tent rentals, truck rental, canoe rental, a music store, an event center, a spay/neuter clinic). Affordable housing had
a Pittsfield MA program, Jefferson County housing funds and permit/food-inspection duplicates. Idempotent."""
import json, os
def ok(s): return os.path.exists(f'sites/broome/sub/{s}.html')
MOVE = {'P-2856': 'event-venues-and-services--party-rentals', 'P-7368': 'home-property-and-trades--truck-rental',
        'P-21475': 'event-venues-and-services--event-halls', 'P-1859': 'outdoor-adventure--kayaking',
        'P-4535': 'pets-and-animals--veterinary-clinics', 'P-4477': 'shopping-and-retail--books-and-music-stores',
        'P-21940': 'home-property-and-trades--general-contractors'}
PULL = {'P-26241': 'Pittsfield, MA program, not Broome.', 'P-17200': 'Food-inspection row for Carlisle Hills (listed as P-2977).',
        'P-17832': 'Environmental-permit row; Homestead Village is listed as P-7974.', 'P-17833': 'Environmental-permit row; Homestead Village is listed as P-7974.',
        'P-20514': 'South Jefferson Housing DFC is in Jefferson County.', 'P-20593': 'Clayton Housing DFC is in Jefferson County.'}
B = json.load(open('masters/broome.json', encoding='utf-8')); n = 0
for r in B:
    i = r['id']
    if i in PULL and not r.get('pulled'): r['pulled'] = PULL[i] + ' Dec 17 Sarge.'; n += 1
    if i in MOVE and ok(MOVE[i]) and r.get('shelves') != [MOVE[i]]:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = [MOVE[i]]; r['refresh_card'] = True; n += 1
json.dump(B, open('masters/broome.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'changed': n, 'missing_shelves': [s for s in MOVE.values() if not ok(s)]})
