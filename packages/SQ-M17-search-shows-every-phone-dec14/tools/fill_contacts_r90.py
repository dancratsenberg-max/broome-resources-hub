#!/usr/bin/env python3
"""fill_contacts_r90.py <SQ-M9 search-contacts.json> <listings.json> <search index.json> <out.json> [report.csv]
Search shows a Call / website line from data/search-contacts.json. 2,767 searchable listings with a phone in the Hub's own
listings had no phone there (Maxine MX-067: Urban Mission JE-8824). This adds them from the listing record:
- phone = the FIRST real 10-digit number in the listing's phone text, written (NNN) NNN-NNNN, so Search's Call link works;
  numbers with an impossible area code / exchange are skipped (they're on the desk list).
- website = the listing's own http(s) website, only if the contact entry has none.
Existing contact entries are never changed. Only ids that are in the search index. Idempotent."""
import sys, json, re, csv
scp, lp, ixp, out = sys.argv[1:5]; rep = sys.argv[5] if len(sys.argv) > 5 else None
sc = json.load(open(scp)); L = json.load(open(lp)); L = L if isinstance(L, list) else L.get('listings', [])
LD = {x['id']: x for x in L}; ix = [r['id'] for r in json.load(open(ixp))]
TEL = re.compile(r'(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*([2-9]\d{2})[\s.-]*(\d{4})(?!\d)')
added = []
for i in ix:
    x = LD.get(i)
    if not x: continue
    cur = sc.get(i) or {}; new = dict(cur); why = []
    if not cur.get('phone') and x.get('phone'):
        m = TEL.search(str(x['phone']))
        if m: new['phone'] = '(%s) %s-%s' % m.groups(); why.append('phone')
    w = x.get('website') or ''
    if not cur.get('website') and isinstance(w, str) and re.match(r'^https?://[^/\s]', w): new['website'] = w; why.append('website')
    if why: sc[i] = new; added.append((i, '+'.join(why), new.get('phone', ''), str(x.get('phone', ''))[:60]))
json.dump(sc, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
if rep:
    with open(rep, 'w', newline='') as fh: w = csv.writer(fh); w.writerow(['id', 'added', 'phone now shown', 'listing phone text']); w.writerows(added)
print('%s: %d contact entries filled (%d phones)' % (out, len(added), sum(1 for a in added if 'phone' in a[1])))
