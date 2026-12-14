#!/usr/bin/env python3
"""test_r74.py <packet> <SQ-A2 folder> <SQ-A1 folder> <J2 folder> <words dir> <ask_harness.js> <broome live ask/data.js>"""
import sys, os, json, re, subprocess, filecmp
P, A2, A1, J2, WD, H, BDATA = sys.argv[1:8]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
def hub(p): return json.loads(re.match(r'\s*window\.HUB\s*=\s*(\{.*\})\s*;?\s*$', open(p, encoding='utf-8').read(), re.S).group(1))
SIT = "My benefits were cut off, reduced or denied"
REG = json.load(open(os.path.join(P, 'tools', 'ask74-regression.json')))
NEWS = ["someone at home is scaring me", "I don't feel safe at home", "my husband threatens me", "alguien en casa me está asustando"]
NEWB = ["my benfits got cut off", "my SNAP got cut off", "my medicaid was denied"]
ids = json.load(open(os.path.join(P, 'tools', 'benefits74-ids.json')))
def run(idx, data, c):
    json.dump(REG + NEWS + NEWB, open('/tmp/q74.json', 'w'))
    r = subprocess.run(['node', H, idx, data, os.path.join(WD, c + '-words.js'), '/tmp/q74.json', os.path.join(J2, '02_files', c, 'ask', 'child-safety.js')], capture_output=True, text=True)
    return json.loads(r.stdout)
for c in ('broome', 'tioga', 'jefferson'):
    page = os.path.join(P, '02_files', c, 'ask', 'index.html'); data = os.path.join(P, '02_files', c, 'ask', 'data.js')
    old_data = BDATA if c == 'broome' else os.path.join(A1, '02_files', c, 'ask', 'data.js')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r74.py'), 'page', os.path.join(A2, '02_files', c, 'ask', 'index.html'), '/tmp/p74.html'], check=True)
    ok(filecmp.cmp(page, '/tmp/p74.html', shallow=False), c + ': page = make_r74 on SQ-A2 page')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r74.py'), 'page', page, '/tmp/p74b.html'], check=True)
    ok(filecmp.cmp(page, '/tmp/p74b.html', shallow=False), c + ': page idempotent')
    O = hub(old_data); N = hub(data)
    ok(N['sits'][:-1] == O['sits'] and {k: v for k, v in N.items() if k != 'sits'} == {k: v for k, v in O.items() if k != 'sits'}, c + ': existing Ask data unchanged')
    s = N['sits'][-1]; ok(s['t'] == SIT and len(s['items']) == len(ids[c]), c + ': new situation appended')
    L = {r['id']: r for r in json.load(open(os.path.join(P, '03_check', 'listings', c + '-listings.json'), encoding='utf-8'))}
    for it, i in zip(s['items'], ids[c]):
        x = L[i]; ok(it['n'] == x['name'] and it.get('id') == i, c + ': ' + i + ' name exact')
        ok('p' not in it or it['p'] in (x.get('phone') or ''), c + ': ' + i + ' phone from listing')
        ok('w' not in it or it['w'] == (x.get('website') or '').strip(), c + ': ' + i + ' website from listing')
        ok('d' not in it or (x.get('description') or '').strip().startswith(it['d']), c + ': ' + i + ' description from listing')
    ok('Broome' not in json.dumps(s) or c == 'broome', c + ': no Broome borrowing')
    Ob = run(os.path.join(A2, '02_files', c, 'ask', 'index.html'), old_data, c); Nb = run(page, data, c)
    for q in REG: ok(Ob[q] == Nb[q], c + ': unchanged: ' + q)
    for q in NEWS: ok('Your safety comes first' in Nb[q]['panels'] and any(re.search('safe', h, re.I) for h in Nb[q]['heads'][:2]), c + ': safety panel for: ' + q)
    for q in NEWB: ok(SIT in Nb[q]['heads'][:2], c + ': benefits situation for: ' + q)
    for q in REG:
        if re.search(r"don't want to be alive", q): ok(Nb[q]['panels'] == Ob[q]['panels'], c + ': crisis panel unchanged')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
