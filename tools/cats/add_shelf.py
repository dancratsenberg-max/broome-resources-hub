#!/usr/bin/env python3
"""Add new shelves (topics) to EXISTING categories on all three Hubs (Sarge, Dec 24, 2026).
Spec: tools/cats/<spec>.json {"shelves":[{"category":"veterans","slug":"veteran-discounts","label":"...","feed":{...}}]}
Feeds work like new_category.py (shelves / ids / kw / kw_not / not_ids). Cards are ADDED to the new shelf; home shelves
and every other placement stay. A shelf with no cards in any county is not built. Idempotent.
Usage: python3 tools/cats/add_shelf.py tools/cats/<spec>.json [--dry] [--names]"""
import json, os, re, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pages import sub_page
SPEC = json.load(open(sys.argv[1], encoding='utf-8')); DRY = '--dry' in sys.argv
CO = ['broome', 'tioga', 'jefferson']
M = {c: json.load(open(f'masters/{c}.json', encoding='utf-8')) for c in CO}
rep = {}
for sh in SPEC['shelves']:
    key = f"{sh['category']}--{sh['slug']}"; f = sh['feed']; picks = {}
    for c in CO:
        ids = []
        for r in M[c]:
            if r.get('pulled'): continue
            s = r.get('shelves') or []; nm = r.get('name', '')
            hit = (any(x in s for x in f.get('shelves', [])) or r['id'] in f.get('ids', []) or
                   (f.get('kw') and re.search(f['kw'], nm, re.I) and not (f.get('kw_not') and re.search(f['kw_not'], nm, re.I))) or
                   (f.get('kw_text') and re.search(f['kw_text'], ' '.join(str(r.get(k) or '') for k in ('name','what','description','cost','who')), re.I) and not (f.get('kw_not') and re.search(f['kw_not'], nm, re.I))))
            if hit and r['id'] not in f.get('not_ids', []): ids.append(r['id'])
        picks[c] = ids
    rep[key] = {c: len(picks[c]) for c in CO}
    if '--names' in sys.argv:
        nmap = {r['id']: r['name'] for c in CO for r in M[c]}
        for c in CO: print(key, c, ' || '.join(nmap[i][:45] for i in picks[c][:10]))
    if DRY or not any(picks.values()): continue
    for c in CO:
        cp = f'sites/{c}/data/catalog.json'; C = json.load(open(cp, encoding='utf-8'))
        cat = next(x for x in C['categories'] if x['slug'] == sh['category'])
        cat['topics'] = [t for t in cat['topics'] if t['slug'] != sh['slug']]
        no = f"{cat['topics'][0].get('no', '0.00').split('.')[0]}.{len(cat['topics']) + 1:02d}" if cat['topics'] else '0.01'
        cat['topics'].append({'slug': sh['slug'], 'label': sh['label'], 'page': f'sub/{key}.html', 'no': no, 'added': '2026-12-24'})
        json.dump(C, open(cp, 'w', encoding='utf-8'), ensure_ascii=False)
        catd = {'slug': sh['category'], 'name': cat['name']}
        html = sub_page(c, catd, {'slug': sh['slug'], 'label': sh['label']}, cat['topics'])
        if cat.get('page', '').startswith('cat/'):
            html = html.replace(f'topics/{sh["category"]}.html', f'cat/{sh["category"]}.html')
        open(f'sites/{c}/sub/{key}.html', 'w', encoding='utf-8').write(html)
        want = set(picks[c])
        for r in M[c]:
            s = r.get('shelves') or []
            if r['id'] in want and key not in s: r['shelves'] = s + [key]
    for c in CO: json.dump(M[c], open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(json.dumps(rep, indent=1))
