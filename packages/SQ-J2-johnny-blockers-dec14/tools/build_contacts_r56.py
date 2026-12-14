#!/usr/bin/env python3
"""build_contacts_r56.py <listings.json> <live search-contacts.json> <out search-contacts.json> <changes.csv>
Search result "Website" links come from data/search-contacts.json, which had gone stale against the listings
(e.g. Tioga TI-3780 Mobile Crisis still pointed at the dead tiogacountyny.com page after its listing was corrected).
Rule: where a contact already has a website and the listing's own website is valid and different, use the listing's.
A contact website that is cut off ("...") or on the dead tiogacountyny.com domain is removed when the listing has no valid website.
No website is added where none was shown; phones untouched; listing masters untouched."""
import sys, re, json, csv
lp, cp, op, chp = sys.argv[1:5]
L = {x['id']: x for x in json.load(open(lp))}; C = json.load(open(cp))
DEAD = re.compile(r'//(www\.)?tiogacountyny\.com/', re.I)
def okurl(u): return bool(u) and bool(re.match(r'https?://\S+$', u)) and not re.search(r'\.\.\.|…', u) and not DEAD.search(u)
rows = []; out = {}
for i, v in C.items():
    nv = dict(v); x = L.get(i)
    if x is None and 'website' in v and not okurl(v['website']): rows.append([i, v['website'], '', 'broken link removed (no listing)']); nv.pop('website')
    if x is not None and 'website' in v:
        w = (x.get('website') or '').strip()
        if okurl(w) and v['website'] != w: rows.append([i, v['website'], w, 'updated from listing']); nv['website'] = w
        elif not okurl(v['website']) and not okurl(w): rows.append([i, v['website'], '', 'broken link removed (listing has no valid website)']); nv.pop('website')
    out[i] = nv
json.dump(out, open(op, 'w'), ensure_ascii=False, separators=(',', ':'))
with open(chp, 'w', newline='') as f: w = csv.writer(f); w.writerow(['listing id', 'old website', 'new website', 'change']); w.writerows(rows)
print(json.dumps({'contacts': len(out), 'changes': len(rows)}))
