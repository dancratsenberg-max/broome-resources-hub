#!/usr/bin/env python3
"""Attach PATCHED duplicate IDs from a FRANK-WIKI batch to existing seated pages (Sarge, Dec 29 2026).
  python3 tools/frank_patch.py BATCH.md [--write]   -> prints ATTACHED / NO-PAGE per line"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
txt = open(sys.argv[1], encoding='utf-8').read().replace('\\', '')
m = re.search(r'\n## PATCHED\n(.*?)(?=\n## )', txt, re.S)
for line in (m.group(1).split('\n') if m else []):
    if not line.startswith('- '): continue
    ids = re.match(r'-\s*((?:JE|TI|P)-[\w-]+)', line)
    pg = re.search(r'\b(jefferson|tioga|broome)/([a-z0-9-]+) page', line)
    if not ids: continue
    i = ids.group(1)
    if not pg: print(i, 'NO-PAGE (record-only patch)'); continue
    p = f'staging/orgs/{pg.group(1)}/spec/{pg.group(2)}.json'
    if not os.path.exists(p): print(i, 'NO-PAGE', pg.group(2)); continue
    d = json.load(open(p))
    if i not in d['listing_ids']:
        d['listing_ids'].append(i)
        if '--write' in sys.argv: json.dump(d, open(p, 'w'), indent=1, ensure_ascii=False)
    print(i, 'ATTACHED', pg.group(2))
