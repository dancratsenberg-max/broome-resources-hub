#!/usr/bin/env python3
"""Feed the shelf-page "What people ask" box (tools/asked_build.py, side-panel Sarge) from the same place the
place pages read: qa / qa_ask on the master cards. One source, two views.   python3 tools/asked_from_masters.py OUT.json
Run after every full build (the build rewrites the shelf pages), then:
  python3 tools/asked_build.py . OUT.json --date "<Mon D, YYYY>" --install"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = []
for c in ('broome', 'tioga', 'jefferson'):
    for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')):
        if r.get('pulled'): continue
        for x in r.get('qa') or []:
            if x.get('words') and x.get('src'):
                rows.append({'verdict': 'OK', 'card': r['id'], 'question': x['q'], 'quote': x['words'], 'url': x['src'], 'marks': ['PAGE']})
        for q in r.get('qa_ask') or []:
            rows.append({'verdict': 'NOT STATED', 'card': r['id'], 'question': q, 'marks': ['PAGE']})
json.dump(rows, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False)
print(len(rows), 'rows from', len({x['card'] for x in rows}), 'cards')
