#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): crew idea codes leaked into public listing names ('AI5-10 Non-VA teletherapy...',
'A6-C5 — First Ward weekly exercise', 'A1-N3 — Windsor Wednesday Seniors'). Strip the code; keep it in idea_code.
Only hyphenated codes (letters+digit-dash-digits), so real names like 'A1 Grocery' or 'C4 Dining Hall' are untouched."""
import json, re
P = re.compile(r'^([A-Z]{1,2}\d{1,2}-[A-Z]{0,2}\d{1,3})\s*(?:—|–|-|:)?\s+(?=["A-Z(])')
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); n = 0
    for r in M:
        m = P.match(r.get('name', ''))
        if m:
            r['idea_code'] = m.group(1); r['name'] = r['name'][m.end():].strip(); r['refresh_card'] = True; n += 1
            if r.get('title', '').startswith(m.group(1)): r['title'] = r['name']
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
print(out)
