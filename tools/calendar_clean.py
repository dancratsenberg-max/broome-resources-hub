#!/usr/bin/env python3
"""Community Calendar clean-up and refresh (Sarge, Dec 16, 2026).

Rebuilds the "weekly" half of sites/<county>/data/community-calendar.json from the
county master, so the calendar only shows real free food, meals and basics:
  - a weekly row stays only if its record is in this county's master, not pulled,
    and sits on a help shelf (food assistance, community meals, everyday essentials,
    holiday meals, support meetings)
  - food rows must actually be about food (drops hotlines, recovery centres, etc.)
  - one-time dated items ("Fri Nov 20, 2026", Thanksgiving dinners...) leave the
    weekly list; a future date with a full year becomes a dated event instead
  - scheduled clothing closets, showers, laundry, hygiene, community fridges and
    delivered meals from the master are added as "Clothing & basics" / food rows
Events from the feeds are kept as they are, minus ones that ended before today.
Nothing is guessed: times come only from the master's structured schedule or the
existing row. Run: python3 tools/calendar_clean.py [broome tioga jefferson]"""
import json, re, sys, datetime, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hours_parse import parse as parse_hours, parse_monthly
TODAY = datetime.date.today().isoformat()
HELP = ('food-assistance--', 'community-meals--', 'everyday-essentials--', 'holiday-and-seasonal-help--holiday-meals',
        'holiday-and-seasonal-help--seasonal-food-distributions', 'meetings-and-support-groups--')
BASICS = ('everyday-essentials--clothing-closets', 'everyday-essentials--showers', 'everyday-essentials--free-laundry',
          'everyday-essentials--hygiene-supplies', 'everyday-essentials--shoes', 'everyday-essentials--diapers-and-baby-supplies')
FOODADD = ('food-assistance--food-pantries', 'food-assistance--community-fridges', 'food-assistance--home-delivered-meals',
           'community-meals--community-dinners', 'community-meals--faith-community-meals', 'food-assistance--school-and-summer-meals',
           # Dec 17 Sarge: soup kitchens, senior meal sites and mobile pantries were never added (Jefferson Today looked empty)
           'community-meals--soup-kitchens', 'community-meals--senior-congregate-meals', 'seniors--senior-meals',
           'food-assistance--mobile-food-pantries', 'holiday-and-seasonal-help--seasonal-food-distributions')
FOODWORD = re.compile(r'food|pantr|meal|supper|dinner|breakfast|lunch|kitchen|cupboard|blessing box|chow|fridge|soup|sandwich|feast|bread|manna|table|bowl|grab-n-go|kiosk|nutrition|potluck|loaves', re.I)
NOTFOOD = re.compile(r'hotline|recovery center|addiction center|teachs|warehouse —|juicery|grill|barbecue|food cart|prepared meals', re.I)
ONEOFF = re.compile(r'thanksgiving|christmas|wigilia|holiday (meal|dinner|luncheon)|\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}', re.I)
DATE = re.compile(r'\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}),? (20\d\d)\b', re.I)
MON = {m: i for i, m in enumerate(['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], 1)}

def shelves(r): return r.get('shelves') or []
def on(r, pre): return any(s.startswith(pre) for s in shelves(r))

def page_of(r):
    s = next((s for s in shelves(r) if s.startswith(HELP)), shelves(r)[0] if shelves(r) else '')
    return f'sub/{s}.html' if s else ''

def row_from(r, cat):
    return {'id': r['id'], 'name': r.get('name') or r.get('title'), 'cat': cat, 'town': r.get('town') or '',
            'addr': '' if r.get('hide_street') else (r.get('address') or ''), 'phone': r.get('phone') or '',
            'source': r.get('website') or r.get('source') or '', 'free': True,
            'days': [{'d': x['day'], 'start': x.get('start', ''), 'end': x.get('end', '')} for x in r['schedule']],
            'page': page_of(r)}

def norm(s): return re.sub(r'[^a-z0-9]+', ' ', str(s or '').lower()).strip()

def keeper(w, M):
    """An old row whose record was folded into another: find the one live record with the same name."""
    live = [r for r in M.values() if not r.get('pulled') and on(r, HELP)]
    n = norm(w['name'])
    hit = [r for r in live if norm(r.get('name')) == n]
    if len(hit) != 1:
        core = norm(re.split(r' — | - |\(', w['name'])[0])
        hit = [r for r in live if core and len(core) > 8 and core in norm(r.get('name'))]
    return hit[0] if len(hit) == 1 else None

# Dated holiday meals taken word for word from the master record's own text (each says call ahead).
HOLIDAY = {'broome': [
    ('P-8554', '2026-12-21', '16:00', 'Salvation Army Binghamton — Christmas week free meal (86 Walnut St)'),
    ('P-8554', '2026-12-22', '16:00', 'Salvation Army Binghamton — Christmas week free meal (86 Walnut St)'),
    ('P-8554', '2026-12-23', '16:00', 'Salvation Army Binghamton — Christmas week free meal (86 Walnut St)'),
    ('P-8554', '2026-12-28', '16:00', 'Salvation Army Binghamton — New Year week free meal (86 Walnut St)'),
    ('P-8554', '2026-12-29', '16:00', 'Salvation Army Binghamton — New Year week free meal (86 Walnut St)'),
    ('P-8554', '2026-12-30', '16:00', 'Salvation Army Binghamton — New Year week free meal (86 Walnut St)'),
    ('P-8567', '2026-12-27', '12:00', 'House of Worship — Christmas-week community meal (call ahead; details unconfirmed)'),
]}

def clean(c):
    path = f'sites/{c}/data/community-calendar.json'
    D = json.load(open(path, encoding='utf-8'))
    M = {r['id']: r for r in json.load(open(f'masters/{c}.json', encoding='utf-8'))}
    keep, seen, newev, dropped = [], set(), [], []
    for w in D['weekly']:
        r = M.get(w['id'])
        if not r:
            k = keeper(w, M)
            if k and k['id'] not in seen:
                w = dict(w, id=k['id'], page=page_of(k)); r = k
        why = None
        if w['id'] in seen: why = 'duplicate row'
        elif not r: why = 'not in master'
        elif r.get('pulled'): why = 'pulled from master'
        elif not on(r, HELP): why = 'not on a help shelf'
        elif w['cat'] != 'Support meetings' and (NOTFOOD.search(w['name']) or not FOODWORD.search(w['name'] + ' ' + (r.get('what') or ''))): why = 'not a food place'
        elif ONEOFF.search(w['name']): why = 'one-time event, not weekly'
        if why:
            dropped.append((w['id'], w['name'][:60], why))
            m = DATE.search(w['name'])
            if why.startswith('one-time') and m and r and not r.get('pulled'):
                d = datetime.date(int(m.group(3)), MON[m.group(1).lower()[:3]], int(m.group(2))).isoformat()
                if d >= TODAY:
                    newev.append({'id': 'wk-' + w['id'], 'title': w['name'], 'date': d, 'cat': 'Food & meals', 'start': '', 'end': '',
                                  'loc': ', '.join(x for x in [w.get('addr'), w.get('town')] if x), 'url': w.get('source', '')})
            continue
        if r and on(r, BASICS) and not on(r, ('food-assistance--', 'community-meals--')): w['cat'] = 'Clothing & basics'
        # Dec 17 Sarge: when the crew corrected a place's hours in the master, the master wins over the old row
        if r and 'hours_was' in r and not r.get('schedule'):
            ph = parse_hours(r.get('hours'))
            if ph:
                w = dict(w, days=[{'d': x['day'], 'start': x.get('start', ''), 'end': x.get('end', '')} for x in ph], hoursText=str(r.get('hours'))[:160])
            elif not parse_monthly(r.get('hours')):
                dropped.append((w['id'], w['name'][:60], 'hours corrected in master: no confirmed times')); continue
        if r and not r.get('schedule') and not parse_hours(r.get('hours')) and parse_monthly(r.get('hours')):
            # an old row said "every Tuesday" for a 1st-Tuesday pantry: the place's own text wins (Dec 17 Sarge)
            w = dict(w, days=[], mdays=[{'n': x['n'], 'd': x['day'], 'start': x['start'], 'end': x['end']} for x in parse_monthly(r.get('hours'))], hoursText=str(r.get('hours'))[:160])
        seen.add(w['id']); keep.append(w)
    added = 0
    nohours = []
    for r in M.values():
        if r['id'] in seen or r.get('pulled'): continue
        if not r.get('schedule'):
            ph = parse_hours(r.get('hours'))
            if ph: r = dict(r, schedule=ph, _from_hours=True)
        monthly = [] if r.get('schedule') else parse_monthly(r.get('hours'))
        if monthly:  # Dec 17 Sarge (Dan: rural church pantries run once or twice a month)
            nm = r.get('name') or ''
            if not (ONEOFF.search(nm) or NOTFOOD.search(nm)) and (on(r, BASICS) or (on(r, FOODADD) and FOODWORD.search(nm + ' ' + (r.get('what') or '')))):
                row = row_from(dict(r, schedule=[]), 'Clothing & basics' if on(r, BASICS) and not on(r, ('food-assistance--', 'community-meals--')) else 'Food & meals')
                row['mdays'] = [{'n': x['n'], 'd': x['day'], 'start': x['start'], 'end': x['end']} for x in monthly]
                row['hoursText'] = str(r.get('hours'))[:160]
                keep.append(row); seen.add(r['id']); added += 1
                continue
        if not r.get('schedule'):
            nm = r.get('name') or ''
            if not (ONEOFF.search(nm) or NOTFOOD.search(nm)) and (on(r, BASICS) or (on(r, FOODADD) and FOODWORD.search(nm + ' ' + (r.get('what') or '')))):
                nohours.append({'id': r['id'], 'name': nm, 'cat': 'Clothing & basics' if on(r, BASICS) else 'Food & meals', 'town': r.get('town') or '',
                                'phone': r.get('phone') or '', 'page': page_of(r), 'hours': str(r.get('hours') or '')[:140]})
            continue
        nm = r.get('name') or ''
        if ONEOFF.search(nm) or NOTFOOD.search(nm): continue
        if on(r, BASICS): keep.append(row_from(r, 'Clothing & basics'))
        elif on(r, FOODADD) and FOODWORD.search(nm + ' ' + (r.get('what') or '')): keep.append(row_from(r, 'Food & meals'))
        else: continue
        if r.get('_from_hours'): keep[-1]['hoursText'] = str(r.get('hours'))[:160]
        seen.add(r['id']); added += 1
    for i, d, t, title in HOLIDAY.get(c, []):
        r = M.get(i)
        if r and d >= TODAY:
            newev.append({'id': f'hol-{i}-{d}', 'title': title, 'date': d, 'cat': 'Food & meals', 'start': t, 'end': '',
                          'loc': r.get('address') or r.get('town') or '', 'url': r.get('website') or r.get('source') or ''})
    ev = [e for e in D['events'] if (e.get('end_date') or e.get('date') or '') >= TODAY]
    have = {e['id'] for e in ev}
    ev += [e for e in newev if e['id'] not in have]
    ev.sort(key=lambda e: (e.get('date', ''), e.get('start', '')))
    D['events'], D['weekly'] = ev, keep
    D['nohours'] = sorted(nohours, key=lambda x: (x['cat'], x['town'], x['name']))
    D['built'] = datetime.date.today().strftime('%b %d %Y')
    D['note'] = ('Events come from the county event feeds the Hub already checks. Weekly food, meal and basics times come from '
                 "each place's own listing in the county master. We never guess a date or time; if one is missing it says so.")
    json.dump(D, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return {'county': c, 'weekly': len(keep), 'dropped': len(dropped), 'added_from_master': added,
            'events': len(ev), 'new_dated_events': len(newev), 'no_hours': len(nohours)}, dropped

if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']:
        s, d = clean(c)
        print(json.dumps(s))
        for x in d: print('   drop', *x, sep=' | ')
