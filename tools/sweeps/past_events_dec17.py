#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): one-time events whose date has passed, still sitting on regular resource shelves (museums,
gyms, community dinners, libraries...). Their name carries the date ('— Wed Nov 18, 2026' or '(Dec 19, 2026)').
Pulled once the date is before TODAY. Shelves that are calendars/events/holiday are left to the calendar tools.
Idempotent; rerun any day (TODAY = the day it runs)."""
import json, re, datetime, sys
MON = {m: i for i, m in enumerate(['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], 1)}
PAT = re.compile(r'(?:\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,? |\()(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2}),? (20\d\d)', re.I)
TODAY = datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today()
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); n = 0
    for r in M:
        if r.get('pulled'): continue
        if any(('calendar' in s or 'events' in s or 'holiday' in s) for s in (r.get('shelves') or [])): continue
        dates = [datetime.date(int(y), MON[m.lower()[:3]], int(d)) for m, d, y in PAT.findall(r.get('name', ''))]
        if dates and max(dates) < TODAY:
            r['pulled'] = f'One-time event on {max(dates).isoformat()} has passed (Dec 17 Sarge sweep).'; n += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    out[c] = n
print(out)

# Also Dec 17: two Tioga-only organizations that were on Broome and are already on the Tioga Hub.
TIO_ONLY = {'P-21164': 'Tioga County group in Owego; listed on the Tioga Hub (TI-1730). Dec 17 Sarge.',
            'P-21168': 'Tioga County agency in Owego; listed on the Tioga Hub (TI-1734). Dec 17 Sarge.'}
p = 'masters/broome.json'; M = json.load(open(p, encoding='utf-8')); k = 0
for r in M:
    if r['id'] in TIO_ONLY and not r.get('pulled'): r['pulled'] = TIO_ONLY[r['id']]; k += 1
json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({'tioga_only_pulled': k})
