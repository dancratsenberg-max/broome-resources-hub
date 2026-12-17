#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): rows from statewide directory imports (descriptions 'Aging services — Services: ...' or
'Program types: ...') for local programs far from Broome (Albany County Office for Aging, Lake Placid funeral homes,
Brooklyn employment programs, Syracuse respite). Pulled when the address ZIP is outside the Southern Tier / nearby
PA (135-139xx, 148-149xx, 182-188xx) AND nothing marks the program as statewide, national, a hotline or online.
Also a few hand-picked misfits found walking Broome topic pages. Idempotent."""
import json, re
OK = re.compile(r'^(13[5-9]|14[89]|18[2-8])')
WIDE = re.compile(r'statewide|national|hotline|helpline|line\b|online|virtual|toll|1-8|800|888|877|866|855|844|state of|New York State|NYS|federal|U\.?S\.|Eluna', re.I)
HAND_PULL = {'P-10731': 'Allegiant Air corporate entity (New Windsor) — not the airport service.', 'P-26969': 'Saranac Lake wound center, far from Broome.',
             'P-27066': 'California payday-advance service, not counseling.'}
HAND_MOVE = {'P-2761': ['pets-and-animals--daycare'],
             'P-22346': ['travel-and-local-attractions--hotels'], 'P-22354': ['travel-and-local-attractions--hotels'],
             'P-22361': ['travel-and-local-attractions--hotels'], 'P-22365': ['travel-and-local-attractions--hotels']}
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); n = {'far': 0, 'hand': 0}
for r in M:
    if r.get('pulled'): continue
    i = r['id']
    if i in HAND_PULL: r['pulled'] = HAND_PULL[i] + ' Dec 17 Sarge.'; n['hand'] += 1; continue
    if i in HAND_MOVE and r.get('shelves') != HAND_MOVE[i]:
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = HAND_MOVE[i]; r['refresh_card'] = True; n['hand'] += 1
    ds = r.get('description') or ''
    if not re.match(r'(Aging services — Services:|Program types:)', ds): continue
    zs = re.findall(r'\b(?:NY|PA|MA|CA|NJ|IA|CT|VT|FL|TX)[,\s]+(\d{5})\b', r.get('address') or '')
    if zs and not OK.match(zs[-1]) and not WIDE.search(r['name'] + ' ' + ds + ' ' + (r.get('phone') or '')):
        r['pulled'] = f'Local program far from Broome (ZIP {zs[-1]}), from a statewide directory import. Dec 17 Sarge.'; n['far'] += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)

# 'Lodging' rows parked on Transportation > Travel training go to Hotels.
M = json.load(open(p, encoding='utf-8')); k = 0
for r in M:
    if r.get('pulled') or not (r.get('description') or '').startswith('Lodging'): continue
    if any(s.startswith('transportation-and-getting-around--') for s in r.get('shelves') or []):
        r.setdefault('moved_from', r.get('shelves')); r['shelves'] = ['travel-and-local-attractions--hotels']; r['refresh_card'] = True; k += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'lodging_moved': k})
