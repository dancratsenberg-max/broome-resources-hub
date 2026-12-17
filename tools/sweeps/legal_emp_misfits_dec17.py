#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Broome Legal Help and Employment folders had businesses that landed there by keyword
('Forms', 'LLC', 'Rescue', 'Release'): a watch repair shop, a chicken restaurant and a crematory on Court forms; a
motorcycle club and a dog club on Civil rights; a cleaning company on Record sealing; social clubs and unions on
Employers. Plus one more audit-text row ('Filed (23)'). Idempotent."""
import json, os
def ok(s): return os.path.exists(f'sites/broome/sub/{s}.html')
MOVE = {'P-8740': 'shopping-and-retail--jewelry', 'P-9159': 'restaurants-and-dining--restaurants', 'P-9168': 'end-of-life-and-remembrance--cremation',
        'P-9698': 'legal-help-and-rights--notaries', 'P-9699': 'legal-help-and-rights--notaries',
        'P-21943': 'clubs-and-shared-interests--social-clubs', 'P-21645': 'clubs-and-shared-interests--social-clubs',
        'P-21885': 'clubs-and-shared-interests--fraternal-organizations', 'P-8653': 'home-property-and-trades--cleaning',
        'P-25199': 'clubs-and-shared-interests--fishing-clubs', 'P-25305': 'clubs-and-shared-interests--cultural-groups',
        'P-21765': 'employment-and-careers--union-training', 'P-21795': 'employment-and-careers--union-training',
        'P-27109': 'healthcare--cardiology'}
PULL = {'P-8719': 'Audit text, not a listing.', 'P-9167': "Unidentified LLC with no details, filed on Court forms by keyword."}
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); n = {'moved': 0, 'pulled': 0, 'skipped': []}
for r in M:
    i = r['id']
    if i in PULL and not r.get('pulled'): r['pulled'] = PULL[i] + ' Dec 17 Sarge.'; n['pulled'] += 1; continue
    if i in MOVE and not r.get('pulled'):
        if not ok(MOVE[i]): n['skipped'].append(i); continue
        if r.get('shelves') != [MOVE[i]]: r.setdefault('moved_from', r.get('shelves')); r['shelves'] = [MOVE[i]]; r['refresh_card'] = True; n['moved'] += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)
