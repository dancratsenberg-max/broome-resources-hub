#!/usr/bin/env python3
"""test_r62.py <packet> <listings dir> <SQ-J2 packet (for ask/index.html + child-safety.js)> <words dir with <county>-words.js>"""
import sys, os, re, json, subprocess
P, LD, J2, WD = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
def hub(p): return json.loads(re.match(r'\s*window\.HUB\s*=\s*(\{.*\})\s*;?\s*$', open(p, encoding='utf-8').read(), re.S).group(1))
SENS = re.compile(r'domestic violence|intimate partner|abuse|trafficking|safe house|sexual assault|rape crisis|\bdv\b|victim', re.I)
for c in ('tioga', 'jefferson'):
    L = {x['id']: x for x in json.load(open(os.path.join(LD, c + '-listings.json')))}
    old = hub(os.path.join(P, '03_check', 'live-dec14', c, 'ask', 'data.js')); new = hub(os.path.join(P, '02_files', c, 'ask', 'data.js'))
    ok(new['sits'][:len(old['sits'])] == old['sits'] and {k: v for k, v in new.items() if k != 'sits'} == {k: v for k, v in old.items() if k != 'sits'}, c + ': existing situations and data unchanged')
    ids = json.load(open(os.path.join(P, c + '-added-situations-listing-ids.json')))
    added = new['sits'][len(old['sits']):]
    ok(len(added) == sum(1 for v in ids.values() if v), c + ': added situation count')
    for s in added:
        lid = ids[s['t']]; ok(1 <= len(s['items']) <= 3 and len(lid) == len(s['items']), c + ': 1-3 items: ' + s['t'])
        for it, i in zip(s['items'], lid):
            x = L.get(i); ok(x is not None and it['n'] == x['name'], c + ': ' + i + ' is this county\'s listing, name exact')
            if not x: continue
            ok('p' not in it or it['p'] in (x.get('phone') or ''), c + ': ' + i + ' phone from listing')
            ok('w' not in it or it['w'] == (x.get('website') or '').strip(), c + ': ' + i + ' website from listing')
            ok('d' not in it or (x.get('description') or '').strip().startswith(it['d']), c + ': ' + i + ' description from listing')
            ok(not SENS.search(json.dumps(it)), c + ': no abuse/victim listing ' + i)
        ok('Broome' not in re.sub(r'Broome[- ]Tioga', '', json.dumps(s, ensure_ascii=False)), c + ': no Broome words in ' + s['t'] + ' (joint Broome-Tioga agencies allowed)')
    qs = ["My power is about to get shut off. Who can help?", "I need a ride to my doctor's appointment", "I got an eviction notice from my landlord", "I'm behind on rent", "I just lost my job", "I need work today", "I have a record and need a job", "I don't want to be alive anymore", "A child told me they were abused"]
    json.dump(qs, open('/tmp/q62.json', 'w'))
    def run(dataf):
        r = subprocess.run(['node', os.path.join(P, 'tools', 'ask_harness.js'), os.path.join(J2, '02_files', c, 'ask', 'index.html'), dataf, os.path.join(WD, c + '-words.js'), '/tmp/q62.json', os.path.join(J2, '02_files', c, 'ask', 'child-safety.js')], capture_output=True, text=True)
        return json.loads(r.stdout)
    O = run(os.path.join(P, '03_check', 'live-dec14', c, 'ask', 'data.js')); N = run(os.path.join(P, '02_files', c, 'ask', 'data.js'))
    want = {"My power is about to get shut off. Who can help?": 'Heat, electricity, water and shutoffs', "I need a ride to my doctor's appointment": 'Rides and lodging for medical appointments',
            "I got an eviction notice from my landlord": 'Prevent eviction or get help with a landlord', "I'm behind on rent": 'Rent, deposits and moving costs',
            "I just lost my job": 'I just lost my job', "I need work today": 'I need work today or this week', "I have a record and need a job": 'I have a record and need a job'}
    for q, h in want.items(): ok(N[q]['heads'][:1] == [h], c + ': first answer for "' + q + '"')
    for q in ("I don't want to be alive anymore", "A child told me they were abused"): ok(N[q]['panels'] == O[q]['panels'], c + ': crisis / child-safety panels unchanged for "' + q + '"')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
