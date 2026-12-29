#!/usr/bin/env python3
"""Second pass over newly seated FRANK pages (Sarge, Dec 29 2026): strip crew wording the seat tool misses.
  python3 tools/frank_tidy.py spec1.json spec2.json ...   (pass the new, untracked specs)"""
import json, re, sys
PAREN = r'\s*\((?:per [^)]*|conflict(?:ing)?|[^)]*hours\)|service center)\)'
for f in sys.argv[1:]:
    d = json.load(open(f)); ch = False
    L = d['lead'].replace('[s1]', '')
    L2 = ' '.join(x for x in re.split(r'(?<=[.])\s+', L) if not re.search(r'(?i)two cards|proven duplicate|sister companies at one site|(?:jefferson|tioga|broome)/|governs', x)).strip() or d['name'] + '.'
    if L2 != L: d['lead'] = L2.rstrip() + ('' if L2.rstrip().endswith('.') else '.') + '[s1]'; ch = True
    cf = False
    for r in d['infobox']:
        v = re.sub(PAREN, '', r[1]).replace('no phone carried', 'no phone published').replace('no phone confirmed', 'no phone published')
        if v != r[1]: cf = cf or bool(re.search(r'conflict|per ', r[1])); r[1] = v; ch = True
    for l in d.get('locations', []):
        for k in ('hours', 'phone'):
            if isinstance(l.get(k), str): l[k] = re.sub(PAREN, '', l[k]).replace('no phone carried', 'no phone published').replace('no phone confirmed', 'no phone published')
    if cf and not d.get('call_ahead'): d['call_ahead'] = ['Hours come from a directory listing or sources differ, so call before you go.']
    if ch: json.dump(d, open(f, 'w'), indent=1, ensure_ascii=False); print('tidied', f.split('/')[-1])
