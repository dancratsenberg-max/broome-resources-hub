#!/usr/bin/env python3
"""Holiday help in one place (Sarge, Dec 17; Dan: Holiday help felt empty). Writes sites/<c>/data/holiday-help.json:
groups of listings from the master (holiday meals, gifts/toys, coats/winter clothing, food boxes) plus dated holiday
meals from data/community-calendar.json in the next 45 days. Only what the listings and calendar say; call first."""
import json, os, datetime, re
MON = {m: i for i, m in enumerate(['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], 1)}
def past(txt, today):
    """True when every date the listing names (with a year) is before today: an event that already happened."""
    ds = []
    for m in re.finditer(r'\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}),? (20\d\d)', txt, re.I):
        try: ds.append(datetime.date(int(m.group(3)), MON[m.group(1).lower()[:3]], int(m.group(2))))
        except ValueError: pass
    for m in re.finditer(r'\b(20\d\d)\D{1,12}?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})\b', txt, re.I):
        try: ds.append(datetime.date(int(m.group(1)), MON[m.group(2).lower()[:3]], int(m.group(3))))
        except ValueError: pass
    return bool(ds) and max(ds) < today
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = [('meals', 'Holiday meals', ('holiday-and-seasonal-help--holiday-meals', 'community-meals--holiday-meals')),
     ('gifts', 'Toys, gifts and help for families', ('holiday-and-seasonal-help--holiday-gift-programs', 'holiday-and-seasonal-help--holiday-and-seasonal-help')),
     ('coats', 'Coats and winter clothing', ('holiday-and-seasonal-help--winter-clothing', 'everyday-essentials--clothing-closets')),
     ('boxes', 'Holiday food boxes and distributions', ('holiday-and-seasonal-help--seasonal-food-distributions',))]
today = datetime.date.today(); end = (today + datetime.timedelta(days=45)).isoformat()
for c in ['broome', 'tioga', 'jefferson']:
    M = [r for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'))) if not r.get('pulled')]
    out = {'built': today.isoformat(), 'groups': []}
    for k, label, shelves in G:
        items = []
        for r in M:
            sh = r.get('shelves') or []
            hit = [s for s in shelves if s in sh]
            if not hit: continue
            items.append({'id': r['id'], 'n': r.get('name') or '', 't': r.get('town') or '', 'p': r.get('phone') or '',
                          'w': (r.get('what') or r.get('description') or '')[:180], 'h': (r.get('hours') or '')[:100], 's': hit[0],
                          'past': past(' '.join(str(r.get(k) or '') for k in ('name', 'hours', 'what')), today)})
        items.sort(key=lambda x: (x['past'], x['s'] != shelves[0], x['t'], x['n']))
        out['groups'].append({'k': k, 'label': label, 'shelf': shelves[0], 'items': items[:40]})
    cal = json.load(open(os.path.join(ROOT, 'sites', c, 'data/community-calendar.json')))
    out['dated'] = [e for e in cal.get('events', []) if e.get('cat') == 'Food & meals' and today.isoformat() <= e.get('date', '') <= end]
    json.dump(out, open(os.path.join(ROOT, 'sites', c, 'data/holiday-help.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(c, {g['k']: len(g['items']) for g in out['groups']}, 'dated', len(out['dated']))
