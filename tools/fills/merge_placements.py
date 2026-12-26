"""Merge the desk/backlog placement files into the masters (Sarge, Dec 18; Maxine's audit).
sites/<c>/data/placements-<c>.json held graded rows that were only ever added in the browser by
hub-data.js, and the Tioga/Jefferson array form was never read at all. Most of those ids were never
in a master, so they had no place page, no topic page and no search entry. This puts each one in the
master with its shelf; rows already live just gain the shelf. Pulled ids stay pulled.
Usage: python3 tools/fills/merge_placements.py <county>  -> writes staging/entries/<c>-placements-merge-dec18.json"""
import json, re, sys
c = sys.argv[1]
P = json.load(open(f'sites/{c}/data/placements-{c}.json'))
cat = json.load(open(f'sites/{c}/data/catalog.json'))
byname = {k['name']: k['slug'] for k in cat['categories']}
M = {r['id']: r for r in json.load(open(f'masters/{c}.json'))}
rows = []
if isinstance(P, dict):
    for cslug, shelves in P.items():
        for sh, items in shelves.items():
            for x in items:
                rows.append({'id': x['id'], 'name': x.get('n', ''), 'phone': x.get('p', ''), 'website': x.get('w', ''), 'shelf_full': f'{cslug}--{sh}'})
else:
    for p in P:
        p = dict(p)
        if p.get('email', '').startswith('http') or re.match(r'^\(?\+?1?[\s(]*\d{3}', p.get('hours') or ''):
            # columns slid one place to the right in these rows: put them back
            p['who'], p['address'], p['phone'], p['hours'], p['website'], p['email'] = p.get('address', ''), p.get('phone', ''), p.get('hours', ''), p.get('website', ''), p.get('email', ''), ''
        cs = byname.get(p.get('lane'))
        p['shelf_full'] = f"{cs}--{p['shelf']}" if cs else None
        rows.append(p)
E, seen, skipped = [], set(), []
for p in rows:
    i = p['id']
    if not p.get('shelf_full'): skipped.append((i, 'no category')); continue
    if i in M:
        r = M[i]
        if r.get('pulled'): skipped.append((i, 'pulled')); continue
        sh = list(r.get('shelves') or [])
        if p['shelf_full'] not in sh:  # merge into one set entry per id (Gus audit Dec 26: repeated ids emitted duplicate sets)
            prev = next((e for e in E if e.get('id') == i and 'set' in e), None)
            if prev:
                if p['shelf_full'] not in prev['set']['shelves']: prev['set']['shelves'].append(p['shelf_full'])
            else: E.append({'id': i, 'set': {'shelves': sh + [p['shelf_full']]}})
        continue
    if i in seen:   # same id placed on a second shelf
        for e in E:
            if e.get('add', {}).get('id') == i and p['shelf_full'] not in e['add']['shelves']: e['add']['shelves'].append(p['shelf_full'])
        continue
    seen.add(i)
    sub = p['shelf_full'].split('--')[1].replace('-', ' ').capitalize()
    rec = {k: p.get(k, '') for k in ('id', 'name', 'title', 'what', 'who', 'address', 'phone', 'hours', 'website', 'email', 'town')}
    rec.update({'title': p.get('title') or p.get('name'), 'description': p.get('what', ''), 'county': c.title(), 'lane': p.get('lane') or '', 'sub': p.get('sub') or sub,
                'category': p.get('sub') or sub, 'shelves': [p['shelf_full']], 'source': p.get('website', ''), 'schedule': None,
                'added': '2026-12-18', 'entry_note': f"Placed by {p.get('placed', 'the desk')} (placements-{c}.json); merged into the master Dec 18 2026"})
    E.append({'add': rec})
json.dump(E, open(f'staging/entries/{c}-placements-merge-dec18.json', 'w'), indent=1, ensure_ascii=False)
print(c, 'entries', len(E), 'adds', sum(1 for e in E if 'add' in e), 'shelf adds', sum(1 for e in E if 'set' in e), 'skipped', skipped)
