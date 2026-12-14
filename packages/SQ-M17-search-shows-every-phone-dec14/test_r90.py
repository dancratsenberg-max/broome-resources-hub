#!/usr/bin/env python3
"""test_r90.py <packet>"""
import sys, os, json, re, subprocess
P = sys.argv[1]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
TEL = re.compile(r'(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*([2-9]\d{2})[\s.-]*(\d{4})(?!\d)')
for c in ('broome', 'tioga', 'jefferson'):
    d = os.path.join(P, '03_check', c); base = json.load(open(os.path.join(d, 'sq-m9-search-contacts.json'))); new = json.load(open(os.path.join(P, '02_files', c, 'data', 'search-contacts.json')))
    L = json.load(open(os.path.join(d, 'listings.json'))); L = L if isinstance(L, list) else L.get('listings', []); LD = {x['id']: x for x in L}
    ix = set(r['id'] for r in json.load(open(os.path.join(d, 'index.json'))))
    ok(all(all(new[k].get(f) == v for f, v in base[k].items()) for k in base), c + ': every existing contact value unchanged')
    added = [k for k in new if k not in base or new[k] != base[k]]
    ok(all(k in ix for k in added), c + ': only searchable listings touched')
    for k in added:
        ph = new[k].get('phone')
        if ph and ph != base.get(k, {}).get('phone'):
            dg = re.sub(r'\D', '', ph); ok(re.fullmatch(r'[+0-9(). -]+', ph) and len(dg) == 10, c + ' ' + k + ': Search will show Call for ' + ph)
            m = TEL.search(str(LD[k].get('phone', ''))); ok(m and dg == ''.join(m.groups()), c + ' ' + k + ': phone is the listing\'s first number')
    miss = [i for i in ix if i in LD and TEL.search(str(LD[i].get('phone') or '')) and not new.get(i, {}).get('phone')]
    ok(not miss, c + ': every searchable listing with a real number now has one in Search (%d missing)' % len(miss))
    out = '/tmp/r90i.json'; subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'fill_contacts_r90.py'), os.path.join(P, '02_files', c, 'data', 'search-contacts.json'), os.path.join(d, 'listings.json'), os.path.join(d, 'index.json'), out], check=True, capture_output=True)
    ok(json.load(open(out)) == new, c + ': idempotent')
j = json.load(open(os.path.join(P, '02_files', 'jefferson', 'data', 'search-contacts.json')))
ok(j.get('JE-8824', {}).get('phone') == '(315) 782-8440', 'Urban Mission JE-8824 now shows 315-782-8440 (Maxine MX-067)')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:20]})); sys.exit(1 if F else 0)
