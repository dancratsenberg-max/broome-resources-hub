#!/usr/bin/env python3
"""build_card_links_r65.py <phase20-search-index.json> <listings.json> <out card-links.json>
Small id -> card-page map so My List can put the exact card link in a copied/texted plan.
Built only from the county's own live search index; one entry per listing id. Link rule matches search anchorHref()."""
import sys, json
ix, ls, out = sys.argv[1:4]
I = {}
for r in json.load(open(ix, encoding='utf-8')):
    if isinstance(r.get('href'), str): I.setdefault(r['id'], r['href'])  # first card for the id, as search lists it
ids = [r['id'] for r in json.load(open(ls, encoding='utf-8'))]
pages, pos, m = [], {}, {}
for i in ids:
    h = I.get(i)
    if not h: continue
    if h not in pos: pos[h] = len(pages); pages.append(h)
    m[i] = pos[h]
json.dump({'v': 1, 'p': pages, 'i': m}, open(out, 'w', encoding='utf-8'), separators=(',', ':'))
print(json.dumps({'listings': len(ids), 'linked': len(m), 'pages': len(pages)}))
