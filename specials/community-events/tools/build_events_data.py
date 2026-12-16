"""Build events.json for the Community & Live Events special.
Input: live-events.json, parsed from the live /events-calendar.html (Firecrawl scrape, Dec 6, 2026).
Each row: d (start date), e (end date), t, c (live category), s/en (start/end 24h), loc, desc, url.
Output: events.json with resident topics, town, free flag. Run: python3 -I build_events_data.py IN OUT"""
import json, re, sys
src, out = sys.argv[1], sys.argv[2]
ev = json.load(open(src))
def topic(e):
    t, c, loc, d = e['t'].lower(), e['c'], e['loc'].lower(), e['desc'].lower()
    if 'volunteer' in t: return 'volunteer'
    if c == 'Veterans': return 'veterans'
    if c == 'Seniors': return 'seniors'
    if c in ('Food', 'Help'): return 'meals'
    if c == 'Sports' or 'black bears' in t or 'globetrotters' in t: return 'sports'
    if re.search(r'mass|vespers|hanukkah', t): return 'faith'
    if re.search(r'board of trustees|rainmaker|spark 20', t): return 'civic'
    if re.search(r'festival of lights|jungle bells|christmas village|parade|santa run|deck the park|winterfest', t): return 'festive'
    if c == 'History' or 'ghost tours' in t or 'home for the holidays' in t or 'high tea' in t or 'cookie exchange' in t: return 'history'
    if 'library' in loc and c in ('Library', 'Family', 'Community'): return 'library'
    if c == 'Arts': return 'shows'
    return 'family'
def town(loc):
    parts = [p.strip() for p in loc.split(',')]
    if parts and parts[-1].startswith('NY'): parts = parts[:-1]
    t = parts[-1] if parts else ''
    return re.sub(r'^Town of ', '', t)
def free(desc):
    l = desc.lower()
    if re.search(r'tickets required|paid|\$\d', l): return False
    return True if re.search(r'\bfree\b', l) else None
res = []
for i, e in enumerate(ev):
    if e['s'] == '18:59': e['s'] = '19:00'   # data glitch on the live calendar (Black Bears Jan 9)
    res.append(dict(id=f'ev{i+1}', d=e['d'], e=e['e'], t=e['t'], k=topic(e), s=e['s'], en=e['en'],
                    town=town(e['loc']), loc=e['loc'], desc=e['desc'], url=e['url'], free=free(e['desc']), live=e['c']))
json.dump(res, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(len(res), Counter(r['k'] for r in res), Counter(r['town'] for r in res).most_common(12), sum(1 for r in res if r['free']))
