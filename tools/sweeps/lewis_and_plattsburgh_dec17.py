#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Jefferson listed Lewis County (Lowville) copies of Jefferson services ('Job Banks', 'Job
Search/Placement' at 5274 Outer Stowe St, Lowville, alongside the Watertown ones) and Lowville-only programs; Tioga and
Jefferson both listed Champlain Valley Educational Services (Plattsburgh). Pulled unless the row names Jefferson.
Idempotent."""
import json, re
out = {}
p = 'masters/jefferson.json'; M = json.load(open(p, encoding='utf-8')); n = 0
for r in M:
    if r.get('pulled'): continue
    txt = r['name'] + ' ' + (r.get('description') or '')
    if 'Lowville' in (r.get('address') or '') and not re.search(r'Jefferson|Watertown|North Country', txt, re.I):
        r['pulled'] = 'Lewis County (Lowville) program, not Jefferson County. Dec 17 Sarge.'; n += 1
    elif r['id'] == 'JE-10147': r['pulled'] = 'Champlain Valley Educational Services is in Plattsburgh (Clinton County). Dec 17 Sarge.'; n += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out['jefferson'] = n
p = 'masters/tioga.json'; M = json.load(open(p, encoding='utf-8')); n = 0
for r in M:
    if r['id'] == 'TI-3803' and not r.get('pulled'): r['pulled'] = 'Champlain Valley Educational Services is in Plattsburgh (Clinton County). Dec 17 Sarge.'; n += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out['tioga'] = n
print(out)
