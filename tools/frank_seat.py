#!/usr/bin/env python3
"""Seat a FRANK-WIKI batch's PAGES into org specs (Sarge, Dec 29 2026).
  python3 tools/frank_seat.py BATCH.md [--write]
Each '### county/slug' block becomes staging/orgs/<county>/spec/<slug>.json, graded as the keeper graded it.
An existing spec is never overwritten (reported as EXISTS). Rows on the desk-hold screen are refused."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
HOLD = set(open('tools/desk_hold_ids.txt').read().split()) if os.path.exists('tools/desk_hold_ids.txt') else set()
BAD = re.compile(r'(?i)rise-ny\.org|anewhopecenter\.org|vacjc\.com')
MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
def date(s):
    y, m, d = s.split('-'); return f'{MON[int(m)-1]} {int(d)}, {y}'
txt = open(sys.argv[1], encoding='utf-8').read().replace('\\', '')
pages = re.split(r'\n#{3} ', txt.split('## PAGES', 1)[1].split('\n## ', 1)[0])[1:]
out = []
for p in pages:
    head, *lines = p.strip().split('\n')
    c, slug = head.strip().split('/', 1)
    f = {}
    for l in lines:
        m = re.match(r'\s*-\s*([a-z_ ]+?):\s*(.*)', l)
        if m: f[m.group(1).strip()] = m.group(2).strip()
    f['name'] = re.sub(r'\s*\(card:[^)]*\)', '', f['name'])
    ids = [i.strip() for i in f['listing_ids'].split(',')]
    path = f'staging/orgs/{c}/spec/{slug}.json'
    if c not in ('broome', 'tioga', 'jefferson'):
        out.append((slug, 'HELD-OUT-OF-COUNTY ' + c)); continue
    if any(i in HOLD for i in ids) or BAD.search(p):
        out.append((slug, 'HELD-SCREEN')); continue
    if re.search(r'COUNTY FLAG|CLOSURE FLAG|NOT A PUBLIC DOOR|NOT A BUSINESS', p):
        out.append((slug, 'HELD-FLAG')); continue
    if os.path.exists(path):
        out.append((slug, 'EXISTS')); continue
    srcs = []
    for s in re.findall(r'\[s\d\]\s*(\S+),\s*read\s*(\d{4}-\d\d-\d\d)', f['sources']):
        srcs.append({'t': f['name'], 'url': s[0], 'kind': 'owner', 'checked': date(s[1])})
    dirhours = bool(re.search(r'\((?:Yelp|YellowPages|BBB|directory)', f['infobox']))
    f['infobox'] = re.sub(r'\s*\((?:Yelp|YellowPages|BBB|branch page|directory)[^)]*\)', '', f['infobox']).replace('no hours carried', 'no hours published')
    info = f['infobox'].split(' · ')
    box = [['Address', info[0]], ['Phone', info[1]], ['Hours', info[2] if len(info) > 2 else 'no hours published']]
    L = f['lead']
    L = re.sub(r"\s*\((?:the card|see CARD FIXES|card says)[^)]*\)", "", L, flags=re.I)
    L = re.sub(r"\s*[—-]+\s*(?:see CARD FIXES|SHELF FLAG|COUNTY FLAG|CLOSURE FLAG)[^.;]*", "", L, flags=re.I)
    L = re.sub(r",?\s*on (?:its|the|their)[\w' -]{0,40}? own [\w -]{0,30}?(?:page|site|locator|listing)", "", L, flags=re.I)
    CREW = re.compile(r"(?i)\bdoor\b|\bIDs?\b|FLAG|CARD FIXES|the card|Frank|personal name|\(Yelp\)|hours per|carrier record|conflict|not carried|not proven|not merged")
    sents = [x for x in re.split(r'(?<=[.;])\s+', L) if not CREW.search(x)]
    f['lead'] = ' '.join(sents).strip().rstrip(';').rstrip('.').strip() or f['name']
    f['lead'] += '.'
    lead = re.sub(r'\s*The (owner|contact)\'s personal name.*?carried\.', '', f['lead']).strip()
    spec = {'name': f['name'], 'area': f['area'], 'county': c.title(), 'checked': date(f['checked']),
            'grade': f['grade'], 'missing_for_full': f.get('missing for FULL', ''),
            'lead': lead + '[s1]', 'infobox': box, 'listing_ids': ids,
            'locations': [{'name': f['name'], 'address': info[0], 'phone': info[1], 'hours': box[2][1], 'id': ids[0]}],
            'help': [f.get('help', '')], 'call_ahead': (['No street address or hours are published, so call before you go.[s1]'] if f.get('call_ahead', 'no') == 'yes' else (['Hours come from a directory listing, so call before you go.'] if dirhours else [])), 'sources': srcs,
            'sections': [{'id': 'start', 'h': 'Start here', 'items': [f"{f.get('help','Call ahead.')} {info[1]}[s1]."]}]}
    if '--write' in sys.argv:
        json.dump(spec, open(path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    out.append((slug, 'SEATED ' + f['grade']))
for o in out: print(*o)
