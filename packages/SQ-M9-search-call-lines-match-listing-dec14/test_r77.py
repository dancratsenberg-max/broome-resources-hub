#!/usr/bin/env python3
"""test_r77.py <packet> <SQ-J2 folder>"""
import sys, os, json, csv, subprocess, filecmp
P, J2 = sys.argv[1:3]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
for c in ('broome', 'tioga', 'jefferson'):
    old = json.load(open(os.path.join(J2, '02_files', c, 'data', 'search-contacts.json'), encoding='utf-8'))
    new = json.load(open(os.path.join(P, '02_files', c, 'data', 'search-contacts.json'), encoding='utf-8'))
    L = {r['id']: r for r in json.load(open(os.path.join(P, '03_check', 'listings', c + '-listings.json'), encoding='utf-8'))}
    ok(set(old) == set(new), c + ': same ids')
    ch = 0
    for i in old:
        o, nw = old[i], new[i]
        ok({k: v for k, v in o.items() if k != 'phone'} == {k: v for k, v in nw.items() if k != 'phone'}, c + ': ' + i + ' only phone may change')
        if o.get('phone') != nw.get('phone'):
            ch += 1; ok(nw.get('phone') == (L[i].get('phone') or '').strip(), c + ': ' + i + ' new phone = listing phone')
    rep = list(csv.reader(open(os.path.join(P, '04_desk', c + '-contact-phone-changes.csv'), encoding='utf-8')))[1:]
    ok(ch == len(rep), c + ': report lists every change')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'sync_contact_phones_r77.py'), os.path.join(P, '02_files', c, 'data', 'search-contacts.json'), os.path.join(P, '03_check', 'listings', c + '-listings.json'), '/tmp/c77.json', '/tmp/c77.csv'], check=True, capture_output=True)
    ok(json.load(open('/tmp/c77.json')) == new, c + ': idempotent')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
