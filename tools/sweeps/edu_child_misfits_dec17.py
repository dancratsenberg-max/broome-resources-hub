#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): Broome Education & Child Care folders. IRS nonprofit rows had landed on Youth mentoring and
Adult education by keyword: sports teams and booster/athletic clubs (lacrosse, swim team, football, gymnastics parents).
Those go to Youth sports. A food-service distributor on Schools goes to Wholesale. Watertown / North Country groups on
Broome are pulled. Idempotent."""
import json, re, os
YS = 'sports-and-active-recreation--youth-sports'
SPORT = re.compile(r'lacrosse|aquatic|swim|touchdown|football|soccer|hockey|baseball|softball|basketball|wrestling|gymnastic|athletic club|booster', re.I)
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); n = {'sports': 0, 'other': 0, 'pulled': 0}
for r in M:
    if r.get('pulled'): continue
    sh = r.get('shelves') or []
    if r['id'] in ('P-20697', 'P-20581', 'P-20663'):
        r['pulled'] = 'Watertown / North Country (Jefferson County area) group, not Broome. Dec 17 Sarge.'; n['pulled'] += 1; continue
    if r['id'] == 'P-24956' and sh != ['wholesale-distribution-and-logistics--wholesale-supplies']:
        r.setdefault('moved_from', sh); r['shelves'] = ['wholesale-distribution-and-logistics--wholesale-supplies']; r['refresh_card'] = True; n['other'] += 1; continue
    if any(s in ('child-care-children-and-youth--youth-mentoring', 'education-and-learning--adult-education') for s in sh) and SPORT.search(r['name']) and os.path.exists(f'sites/broome/sub/{YS}.html'):
        r.setdefault('moved_from', sh); r['shelves'] = [YS]; r['refresh_card'] = True; n['sports'] += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(n)

# Dec 17 morning: cards named only by a street address with no business name (pest-control rows that read like home
# addresses, a 'Doctors office.' row at 33 Mitchell Ave). Pulled; buildings that are themselves the place
# ('50 Front Street' apartments, '200 Court Street') stay.
M = json.load(open(p, encoding='utf-8')); k = 0
ADDR = re.compile(r'\d+[A-Za-z]?\s+[A-Za-z .]+\s(Avenue|Ave|Street|St|Road|Rd|Drive|Dr|Place|Pl|Boulevard|Blvd|Lane|Ln|Court|Ct)\.?')
for r in M:
    if r.get('pulled') or not ADDR.fullmatch(r['name'].strip()): continue
    if (r.get('description') or '').startswith(('Pest & wildlife control', 'Doctors office')):
        r['pulled'] = 'Named only by a street address, no business name (may be a home address). Dec 17 Sarge.'; k += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'address_named_pulled': k})
