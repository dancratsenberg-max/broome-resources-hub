#!/usr/bin/env python3
"""test_r64.py <packet> <SQ-J2 packet> <index dir: <county>-index.json (live search index)>"""
import sys, os, json, subprocess, filecmp, re
P, J2, IXD = sys.argv[1:4]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
SEAS = re.compile(r'\b(?:thanksgiving|christmas|xmas|holiday|holidays|easter|toy drive|toy distribution|toys for tots|back[- ]to[- ]school)\b', re.I)
SEASQ = ["thanksgiving basket", "christmas toys", "holiday food", "toy drive", "christmas", "gift baskets", "toys"]
EVERY = ["food pantry", "food pantries", "pantry", "free food", "food", "groceries", "rent help", "shelter", "coat", "winter coat", "valley food pantry", "park terrace food pantry", "heat", "dentist", "school supplies"]
json.dump(SEASQ + EVERY, open('/tmp/q64.json', 'w'))
def run(js, c, all_=False):
    env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    r = subprocess.run(['node', os.path.join(P, 'tools', 'search_harness.js'), js, os.path.join(IXD, c + '-index.json'), '/tmp/q64.json'], capture_output=True, text=True, env=env)
    return json.loads(r.stdout)
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'phase20-search.js'); base = os.path.join(J2, '02_files', c, 'phase20-search.js')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r64.py'), new, '/tmp/r64a.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r64a.js', shallow=False), c + ': idempotent')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r64.py'), base, '/tmp/r64b.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r64b.js', shallow=False), c + ': packet = make_r64 on SQ-J2 file')
    ok(subprocess.run(['node', '--check', new]).returncode == 0, c + ': syntax')
    O, N = run(base, c), run(new, c); OA, NA = run(base, c, True), run(new, c, True)
    for q in SEASQ: ok(O[q] == N[q], c + ': seasonal search unchanged "' + q + '"')
    for q in SEASQ + EVERY: ok(OA[q] == NA[q], c + ': same listings found, nothing removed "' + q + '"')
    rows = {x['id']: x for x in json.load(open(os.path.join(IXD, c + '-index.json')))}
    for q in ("food pantry", "food pantries", "pantry"):
        top = [s.split(' | ')[0] for s in N[q][:3]]
        ok(not any(SEAS.search(rows[i]['title']) for i in top if i in rows), c + ': no seasonal listing in top 3 for "' + q + '"')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
