#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Broome 'Mobile food pantries' folder was left empty after its only card (audit text) was
pulled — yet Broome lists a dozen real mobile pantry stops on the regular Food pantries folder. Those (name 'Mobile
Food Pantry ...', GloryShines' mobile pantry) now also show on Mobile food pantries. Also pulled from Broome: two more
audit-text rows ('clubs (c)(7)', 'Out of county — DOS (1)'), three CAPC mobile pantry stops at Jefferson County
addresses (the Jefferson Hub lists CAPC's stops), and the Fort Drum food truck. Idempotent."""
import json, re
MOB = 'food-assistance--mobile-food-pantries'
PULL = {'P-8684': 'Audit text, not a listing.', 'P-8707': 'Audit text, not a listing.',
        'P-19094': 'CAPC (Jefferson County) mobile pantry stop; on the Jefferson Hub.', 'P-19159': 'CAPC (Jefferson County) mobile pantry stop; on the Jefferson Hub.',
        'P-19463': 'CAPC mobile pantry stop at Fort Drum (Jefferson County); on the Jefferson Hub.', 'P-19479': 'Fort Drum food truck (Jefferson County).'}
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); n = {'added': 0, 'pulled': 0}
for r in M:
    if r['id'] in PULL and not r.get('pulled'): r['pulled'] = PULL[r['id']] + ' Dec 17 Sarge.'; n['pulled'] += 1; continue
    if r.get('pulled'): continue
    if (re.match(r'^(Mobile Food Pantry|Conklin Mobile Food Pantry)', r['name']) or r['id'] in ('P-4178', 'P-236', 'P-094')) and MOB not in (r.get('shelves') or []):
        r['shelves'] = (r.get('shelves') or []) + [MOB]; r['refresh_card'] = True; n['added'] += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)
