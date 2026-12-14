#!/usr/bin/env python3
"""test_r68.py <packet> <SQ-S1 packet> <index dir> <search_harness.js>"""
import sys, os, json, subprocess, filecmp, re
P, S1, IXD, H = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
SAFE = ["alguien en casa me está asustando", "mi esposo me pega", "tengo miedo de mi novio", "someone at home is scaring me", "my boyfriend hits me", "I don't feel safe at home", "my ex threatens me"]
ES = {"comida esta noche para mis hijos": r"meal|food|pantry|kitchen|table|supper|dinner", "necesito comida": r"food|pantry|cupboard|mission", "refugio esta noche": r"shelter|housing|homeless|warming|place to call home",
      "no tengo calefacción": r"heap|energy|heating", "necesito un abogado de inmigración": r"immigra", "pañales": r"diaper|baby"}
EN = ["food pantry", "food", "shelter", "rent help", "heat", "jobs", "lawyer", "immigration", "doctor", "domestic violence", "my son hits the ball", "hits", "home care", "at home help", "casa", "free meals", "dentist", "school supplies", "christmas", "thanksgiving basket", "bus", "taxi", "legal aid", "diapers", "clothes", "abuse", "safe"]
def run(js, c, qs, all_=False):
    json.dump(qs, open('/tmp/q68.json', 'w')); env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', H, js, os.path.join(IXD, c + '-index.json'), '/tmp/q68.json'], capture_output=True, text=True, env=env).stdout)
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'phase20-search.js'); base = os.path.join(S1, '02_files', c, 'phase20-search.js')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r68.py'), base, '/tmp/r68.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r68.js', shallow=False), c + ': packet = make_r68 on SQ-S1 file')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r68.py'), new, '/tmp/r68b.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r68b.js', shallow=False), c + ': idempotent')
    ok(subprocess.run(['node', '--check', new]).returncode == 0, c + ': syntax')
    rows = {}
    for r in json.load(open(os.path.join(IXD, c + '-index.json'))): rows.setdefault(r['id'], r)
    N = run(new, c, SAFE + list(ES))
    for q in SAFE:
        top = [s.split(' | ')[0] for s in N[q][:2]]
        ok(len(top) == 2 and all(re.search(r'domestic violence|abuse|crisis|safe', (rows[i]['title'] + ' ' + rows[i]['shelf']).lower()) for i in top), c + ': safety sentence leads with DV help: ' + q + ' ' + str(N[q][:2]))
    for q, rx in ES.items():
        top = [s.split(' | ')[0] for s in N[q][:1]]
        ok(top and re.search(rx, (rows[top[0]]['title'] + ' ' + rows[top[0]]['shelf']).lower()), c + ': Spanish need leads right: ' + q + ' ' + str(N[q][:1]))
    O = run(base, c, EN, True); N2 = run(new, c, EN, True); O5 = run(base, c, EN); N5 = run(new, c, EN)
    for q in EN: ok(O[q] == N2[q] and O5[q] == N5[q], c + ': ordinary English search unchanged: ' + q)
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
