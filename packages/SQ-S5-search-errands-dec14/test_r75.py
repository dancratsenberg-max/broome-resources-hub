#!/usr/bin/env python3
"""test_r75.py <packet> <SQ-S4 folder> <index dir> <search_harness.js>"""
import sys, os, json, subprocess, filecmp, re
P, S4, IXD, H = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
cfg = json.load(open(os.path.join(P, 'tools', 'errands75-config.json')))
EXP = json.load(open(os.path.join(P, 'tools', 'errand-phrases.json')))
def run(js, c, qs, all_=False):
    json.dump(qs, open('/tmp/q75.json', 'w')); env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', H, js, os.path.join(IXD, c + '-index.json'), '/tmp/q75.json'], capture_output=True, text=True, env=env).stdout)
EN = ["food pantry", "food", "shelter", "rent help", "heat", "jobs", "lawyer", "immigration", "doctor", "domestic violence", "landlord", "free meals", "dentist", "bus", "taxi",
      "christmas", "grief support", "burial help", "someone at home is scaring me", "necesito comida", "benefits", "work", "I need work", "I need food tonight", "my benfits got cut off",
      "school supplies", "insurance", "car insurance", "child care", "diaper", "vote", "I want to die", "I don't want to be alive anymore", "my son hits me"]
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'phase20-search.js'); base = os.path.join(S4, 'search', '02_files', c, 'phase20-search.js')
    args = [os.path.join(P, 'tools', 'errands75-config.json'), os.path.join(P, 'tools', 'rules75.js')]
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r75.py'), c] + args + [base, '/tmp/r75.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r75.js', shallow=False), c + ': packet = make_r75 on SQ-S4 search file')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r75.py'), c] + args + [new, '/tmp/r75b.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r75b.js', shallow=False), c + ': idempotent')
    ok(subprocess.run(['node', '--check', new]).returncode == 0, c + ': syntax')
    ix = {}
    for r in json.load(open(os.path.join(IXD, c + '-index.json'))): ix.setdefault(r['id'], r)
    for key, v in cfg[c].items():
        if isinstance(v, list):
            for i in v: ok(i in ix and ix[i].get('canSave') in (True, 'True'), c + ': pinned ' + key + ' exists ' + i)
    N = run(new, c, list(EXP))
    for q, rx in EXP.items():
        if c in rx.get('skip', []): continue
        top = [s.split(' | ')[0] for s in N[q][:3]]
        ok(top and re.search(rx['want'], (ix[top[0]]['title'] + ' ' + ix[top[0]]['shelf']).lower()), c + ': ' + q + ' -> ' + str(N[q][:1]))
        ok(not any(re.search(r'boat|ice cream|salon|cuts\b|lawn care|campground|internet|credit counseling|moms? club|little shop|rest rentals|vital sign', s, re.I) for s in N[q][:3]), c + ': no junk on top: ' + q + ' ' + str(N[q][:3]))
    O = run(base, c, EN, True); N2 = run(new, c, EN, True); O5 = run(base, c, EN); N5 = run(new, c, EN)
    for q in EN: ok(O[q] == N2[q] and O5[q] == N5[q], c + ': unchanged: ' + q)
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
