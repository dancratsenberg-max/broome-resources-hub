#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): Tioga's Warming & cooling centers folder was empty. Adds the 8 cooling centers that
Tioga County lists on its official "Beat the Heat! Tioga County Cooling Centers" flyer
(https://tiogacountyny.gov/media/mygp4vwi/beat-the-heat-5.pdf, read Dec 16, 2026; the flyer is undated, so each listing says to call first).
Names, addresses, hours and phones are copied from the flyer. Idempotent (skips ids already present)."""
import json, re
SRC = 'https://tiogacountyny.gov/media/mygp4vwi/beat-the-heat-5.pdf'
ROWS = [
 ('Apalachin Public Library', 'Apalachin', '719 Main Street, Apalachin, NY', '607-625-3333', 'Mon, Tue, Thu 10:00am–7:00pm; Fri–Sat 10:00am–2:00pm', ''),
 ('Cady Library', 'Nichols', '42 East River Rd, Nichols, NY', '607-699-3835', 'Tue, Wed 12:00pm–5:30pm; Thu 12:00pm–7:00pm; Fri 12:00pm–5:30pm; Sat 9:00am–1:00pm', ''),
 ('Candor Public Library', 'Candor', '2 Bank St, Candor, NY', '607-659-7258', 'Mon, Wed, Fri 2:00pm–5:00pm; Tue, Thu 10:00am–12:00pm and 2:00pm–7:00pm; Sat 10:00am–2:00pm', ''),
 ('Coburn Free Library', 'Owego', '275 Main St, Owego, NY', '607-687-3520', 'Mon, Wed, Fri 10:00am–5:00pm; Tue, Thu 2:00pm–7:00pm; Sat 10:00am–1:00pm (no Saturdays in July and August)', ''),
 ('Marvin Park Pool', 'Owego', '50 West Main St, Owego, NY', '607-687-1101', '', 'Pool hours: villageofowego.com/departments/parks_and_recreation.php'),
 ('Spencer Library', 'Spencer', '41 North Main St, Spencer, NY', '607-589-4496', 'Mon 9:00am–2:00pm; Tue–Fri 3:00pm–8:00pm; Sat 10:00am–2:00pm', ''),
 ('Tioga Central School Indoor Pool', 'Tioga Center', '27 Fifth Ave, Tioga Center, NY', '607-687-8001', '', 'Pool hours: tiogacentral.org/Aquatics.aspx'),
 ('Waverly Free Library', 'Waverly', '18 Elizabeth St, Waverly, NY', '607-565-9341', 'Tue 10:00am–7:00pm; Wed, Thu 10:00am–5:00pm; Fri 10:00am–4:00pm; Sat 10:00am–2:00pm', ''),
]
p = 'masters/tioga.json'; M = json.load(open(p, encoding='utf-8'))
have = {r['id'] for r in M}
names = {(r.get('name'), tuple(r.get('shelves') or [])) for r in M}
added = 0
for i, (name, town, addr, ph, hrs, note) in enumerate(ROWS, 1):
    rid = f'TI-COOL-{i:02d}'
    if rid in have: continue
    what = (f'Cooling center: a public air-conditioned place to cool off during hot weather, listed by Tioga County. '
            + (note + '. ' if note else '') + 'Call first: the county flyer is undated, and hours change in summer.')
    M.append({'id': rid, 'name': f'{name} — cooling center', 'category': 'Warming and cooling centers', 'county': 'Tioga',
              'town': town, 'address': addr, 'phone': ph, 'source': SRC, 'description': what, 'hours': hrs, 'schedule': None,
              'lane': 'Emergency Shelter', 'sub': 'Warming and cooling centers', 'delivery': None, 'title': f'{name} — cooling center',
              'what': what, 'who': 'Anyone', 'website': SRC, 'email': '', 'apply': 'Walk in during open hours.', 'cost': 'Free',
              'cross': '', 'cal': '', 'connectorType': '', 'fillsGapFor': '', 'fallbackFor': '',
              'shelves': ['emergency-shelter--warming-and-cooling-centers'], 'date_checked': '2026-12-16',
              'placed_by': 'Sarge Dec 16 (Tioga County cooling center flyer)', 'refresh_card': True})
    added += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'added': added})
