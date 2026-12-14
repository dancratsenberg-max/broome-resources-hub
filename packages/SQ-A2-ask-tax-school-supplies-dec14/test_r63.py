#!/usr/bin/env python3
"""test_r63.py <packet> <SQ-J2 packet> <ask data dir: <county>-data.js> <words dir> <listings-free>"""
import sys, os, json, subprocess, filecmp
P, J2, DD, WD = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
TAXQ = ["I need help doing my taxes for free", "free tax prep", "where can I file my taxes", "necesito ayuda con mis impuestos"]
SUPQ = ["my kid needs school supplies", "need a backpack for school"]
OTHER = ["My power is about to get shut off. Who can help?", "I need a ride to my doctor's appointment", "I need a taxi to the doctor", "I can't pay my bills", "I need a coat", "my son needs a tutor", "I want to get my GED", "I got an eviction notice from my landlord", "I just lost my job", "I don't want to be alive anymore", "A child told me they were abused", "my boyfriend hits me and I'm scared", "food pantry", "I need a place to sleep tonight"]
json.dump(TAXQ + SUPQ + OTHER, open('/tmp/q63.json', 'w'))
def run(idx, c):
    r = subprocess.run(['node', os.path.join(P, 'tools', 'ask_harness.js'), idx, os.path.join(DD, c + '-data.js'), os.path.join(WD, c + '-words.js'), '/tmp/q63.json', os.path.join(J2, '02_files', c, 'ask', 'child-safety.js')], capture_output=True, text=True)
    return json.loads(r.stdout)
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'ask', 'index.html'); base = os.path.join(J2, '02_files', c, 'ask', 'index.html')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r63.py'), new, '/tmp/r63again.html'], check=True)
    ok(filecmp.cmp(new, '/tmp/r63again.html', shallow=False), c + ': make_r63 idempotent')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r63.py'), base, '/tmp/r63fresh.html'], check=True)
    ok(filecmp.cmp(new, '/tmp/r63fresh.html', shallow=False), c + ': packet file = make_r63 on SQ-J2 file')
    O = run(base, c); N = run(new, c)
    for q in TAXQ: ok('Free tax preparation and tax credits' in N[q]['heads'][:2], c + ': tax situation in first two for "' + q + '"')
    for q in SUPQ: ok('School supplies and school clothing' in N[q]['heads'][:2], c + ': school supplies situation in first two for "' + q + '"')
    for q in OTHER: ok(O[q] == N[q], c + ': unchanged answer for "' + q + '"')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
