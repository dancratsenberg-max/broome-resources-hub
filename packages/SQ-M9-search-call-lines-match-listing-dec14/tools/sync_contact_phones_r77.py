#!/usr/bin/env python3
"""sync_contact_phones_r77.py <search-contacts.json (SQ-J2)> <listings.json> <out> <report.csv>
Search's Call line (search-contacts.json) must show the same phone as the listing (Maxine "One Correction Everywhere").
Where the contact phone shares no number with the listing phone, the listing's phone is used. Websites untouched.
Never adds a phone the listing doesn't have. Idempotent."""
import sys, json, re, csv
cp, lp, out, rep = sys.argv[1:5]
C = json.load(open(cp, encoding='utf-8')); L = {r['id']: r for r in json.load(open(lp, encoding='utf-8'))}
nums = lambda s: set(m[-10:] for m in re.findall(r'\d{10,11}', re.sub(r'[^\d;,/]', '', re.sub(r'[\s().-]', '', s or ''))))
rows = []
for i, v in C.items():
    x = L.get(i)
    if not x or not isinstance(v, dict): continue
    lph = (x.get('phone') or '').strip(); cph = (v.get('phone') or '').strip()
    if not lph or not cph: continue
    ln, cn = nums(lph), nums(cph)
    if ln and not (ln & cn):
        rows.append([i, x.get('name', ''), cph, lph]); v['phone'] = lph
json.dump(C, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
with open(rep, 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['id', 'name', 'old contact phone', 'listing phone (now used)']); w.writerows(rows)
print(json.dumps({'changed': len(rows)}))
