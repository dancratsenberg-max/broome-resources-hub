#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): leftover infrastructure permit rows (storm sewers, bridge BINs, 'ALL STREAMS ...', NYSDOT PIN
projects) on all 3 Hubs, and Lewis County / Northern Oswego County organizations filed under Jefferson County offices.
Idempotent."""
import json, re
INFRA = re.compile(r'^(NYSDOT BIN|BIN \d|PIN \d|ALL STREAMS|PROPOSED |NYSDOT PIN)|BRIDGE BIN|STORM SEWER|GRADE IMPROVEMENT|\bOVERPASS\b', re.I)
OTHERJ = re.compile(r'\bLewis County\b|\bOswego County\b|^LOVING LEWIS', re.I)
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); n = 0
    for r in M:
        if r.get('pulled'): continue
        if INFRA.search(r['name']) and 'restaurant' not in ' '.join(r.get('shelves') or []):
            r['pulled'] = 'Infrastructure permit row (storm sewer, bridge, stream, road project), not a place for residents. Dec 17 Sarge.'; n += 1
        elif c == 'jefferson' and OTHERJ.search(r['name']) and any(s.startswith('government-and-public-services--') for s in r.get('shelves') or []):
            r['pulled'] = 'Lewis or Oswego County organization, not Jefferson County. Dec 17 Sarge.'; n += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
print(out)
