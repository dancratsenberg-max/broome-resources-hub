#!/usr/bin/env python3
"""Listings with no folder to show in (Sarge, Dec 18, 2026; Dan: "a lot of listings not on the sites").

Two holes, both on all three Hubs:
 1. Six categories (Community Organizations, Peer Advocates, Directories, Volunteering, Housing Vouchers, Seniors &
    Veterans Discounts) still run on old desk-built conn/ pages. The builder only places cards on sub/ pages, so a
    conn folder shows only the cards the desk froze into it (Broome Nonprofits: 85 of 409). Each conn folder gets a
    real sub/ page (same cloner as the new categories); the catalog points there; the old conn page forwards to it
    with the #r-ID kept, so old links still land on the listing.
 2. Listings whose sub is just the category name (e.g. agriculture-and-farms--agriculture-and-farms) sit on a shelf
    with no page. Each such category gets an "Other <category>" folder holding them until they are sorted.
Nothing is moved: every listing keeps its shelves; only pages that were missing are made.
Usage: python3 tools/cats/fill_missing_shelves.py"""
import json, os, re, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pages import sub_page, e

FWD = ('<script>/* Dec 18 Sarge: this folder moved to its full page; keep the #listing */'
       'location.replace("../{new}"+location.hash);</script>')
stats = collections.Counter()
for c in ['broome', 'tioga', 'jefferson']:
    cp = f'sites/{c}/data/catalog.json'; C = json.load(open(cp, encoding='utf-8'))
    M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    on = collections.Counter(s for r in M if not r.get('pulled') for s in (r.get('shelves') or []) if s)
    for cat in C['categories']:
        if cat['slug'] == 'stretch-your-dollar': continue          # Dan's own section: not touched
        topics = [{'slug': t['slug'], 'label': t['label']} for t in cat['topics']]
        generic = f"{cat['slug']}--{cat['slug']}"
        if on.get(generic) and not any(t['slug'] == cat['slug'] for t in topics):
            topics.append({'slug': cat['slug'], 'label': f"Other {cat['name']} (not yet sorted)"})
            cat['topics'].append({'slug': cat['slug'], 'label': f"Other {cat['name']} (not yet sorted)",
                                  'page': f'sub/{generic}.html', 'no': '', 'added': '2026-12-18'})
            stats[f'{c} other-folders'] += 1; stats[f'{c} other-listings'] += on[generic]
        conn_cat = cat.get('page', '').startswith('conn/')
        for t in cat['topics']:
            sp = f"sites/{c}/sub/{cat['slug']}--{t['slug']}.html"
            if os.path.exists(sp) and not (t.get('page') or '').startswith('conn/'): continue
            if not os.path.exists(sp):
                open(sp, 'w', encoding='utf-8').write(sub_page(c, {'slug': cat['slug'], 'name': cat['name']}, t, topics))
                stats[f'{c} pages made'] += 1
            if not t.get('page'): t['page'] = f"sub/{cat['slug']}--{t['slug']}.html"
            if (t.get('page') or '').startswith('conn/'):
                old = f"sites/{c}/{t['page']}"
                if os.path.exists(old):
                    s = open(old, encoding='utf-8').read()
                    if 'this folder moved to its full page' not in s:
                        s = s.replace('<head>', '<head>\n' + FWD.format(new=f"sub/{cat['slug']}--{t['slug']}.html"), 1)
                        open(old, 'w', encoding='utf-8').write(s); stats[f'{c} conn forwarded'] += 1
                t['page'] = f"sub/{cat['slug']}--{t['slug']}.html"
        if conn_cat and os.path.exists(f"sites/{c}/topics/{cat['slug']}.html"):
            cat['page'] = f"topics/{cat['slug']}.html"
    json.dump(C, open(cp, 'w', encoding='utf-8'), ensure_ascii=False)
print(json.dumps(stats, indent=1))
