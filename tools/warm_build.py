#!/usr/bin/env python3
"""Warm places, hour by hour (Sarge, Dec 17; Dan: overnight shelters put you out in the morning, so where can you be
warm during the day: meals, libraries, the mall, the bus station, drop-in centers). Writes sites/<c>/data/warm-places.json.
Times come only from each listing's own schedule or hours text (tools/hours_parse.py). No time = "call first".
Domestic-violence shelters and crisis respite are left out on purpose (confidential / clinical)."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from hours_parse import parse
KINDS = [  # key, label, shelf prefixes, name regex (optional extra filter or alternative)
 ('night', 'Overnight shelter', ('emergency-shelter--shelters-tonight', 'emergency-shelter--seasonal-and-overflow-shelters', 'emergency-shelter--emergency-shelter'), None),
 ('warm', 'Warming center', ('emergency-shelter--warming-and-cooling-centers',), None),
 ('meal', 'Free meal', ('community-meals--community-dinners', 'community-meals--faith-community-meals', 'community-meals--soup-kitchens', 'community-meals--senior-congregate-meals'), None),
 ('library', 'Library', ('education-and-learning--libraries-and-library-programs',), r'librar'),
 ('drop', 'Drop-in or community center', ('clubs-and-shared-interests--community-centers', 'addiction-and-recovery--recovery-community-centers'), None),
 ('transit', 'Bus or transit station', (), r'^(?!volunteer)[\w .\'-]*(transportation center|transit center|bus terminal|bus station)\b|greyhound\s*[—-]\s*\w+ station'),
 ('mall', 'Mall or indoor shopping center', (), r'^(the )?[a-z\' ]+ mall$|^oakdale (mall|commons)$|^[a-z\' ]+ shopping (center|plaza)$'),
]
SKIP = re.compile(r'share table|blessing box|fridge|seed library|pantry|domestic|crisis respite|friends of|book sale|story ?time|program\b|summer reading|outreach van|delivery', re.I)
for c in ['broome', 'tioga', 'jefferson']:
    M = [r for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'))) if not r.get('pulled')]
    out = []; seen = set()
    for k, label, shelves, rx in KINDS:
        for r in M:
            sh = r.get('shelves') or []; nm = r.get('name') or ''
            on = any(s in sh for s in shelves)
            if shelves and not on: continue
            if rx and not re.search(rx, nm, re.I): continue
            if SKIP.search(nm) or r['id'] in seen: continue
            if k == 'mall' and re.search(r'auto|dental|antique|storage|store|theatre|food court|in the mall|mini mall', nm, re.I): continue
            sc = r.get('schedule') or parse(r.get('hours'))
            sc = [[x['day'], x.get('start', ''), x.get('end', '')] for x in (sc or []) if isinstance(x, dict) and 'day' in x]
            seen.add(r['id'])
            out.append({'id': r['id'], 'k': k, 'n': nm, 't': r.get('town') or '', 'a': '' if r.get('hide_street') else (r.get('address') or ''),
                        'p': r.get('phone') or '', 'h': str(r.get('hours') or '')[:140], 'd': ([] if (k == 'night' and not re.search(r'\d', str(r.get('address') or ''))) else sc)})  # phone lines are never 'open right now' beds (Tally Dec 25)
    json.dump({'kinds': [[k, l] for k, l, _, _ in KINDS], 'items': out}, open(os.path.join(ROOT, 'sites', c, 'data/warm-places.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    import collections
    print(c, dict(collections.Counter(x['k'] for x in out)), 'with times', sum(1 for x in out if x['d']))
