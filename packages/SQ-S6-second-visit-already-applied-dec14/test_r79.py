#!/usr/bin/env python3
"""test_r79.py <packet> <SQ-S5 folder> <SQ-S4 folder> <index dir> <search_harness.js> <ask_harness.js> <words dir> <J2 folder>"""
import sys, os, json, re, subprocess, filecmp
P, S5, S4, IXD, SH, AH, WD, J2 = sys.argv[1:9]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
cfg = json.load(open(os.path.join(P, 'tools', 'applied79-config.json')))
SIT = "I already applied: check my case, a missed interview, or a paper they asked for"
NEWQ = ["I already applied for HEAP", "I missed my HEAP interview", "they asked me for one more paper for my SNAP", "how do I check my application status",
        "I already applied for SNAP and haven't heard back", "I need to renew my medicaid"]
KEEP = ["I need heating assistance", "I need work", "my benfits got cut off", "I need food tonight", "I applied for a job and haven't heard back", "food pantry", "shelter",
        "someone at home is scaring me", "I want to die", "I don't want to be alive anymore", "I lost my EBT card", "how do I apply for SNAP", "I just lost my job", "where do I vote",
        "I need a place to sleep tonight with my kids", "they are going to shut my power off tonight", "heap", "snap", "medicaid", "christmas", "burial help", "doctor", "jobs"]
def srun(js, c, qs, all_=False):
    json.dump(qs, open('/tmp/q79.json', 'w')); env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', SH, js, os.path.join(IXD, c + '-index.json'), '/tmp/q79.json'], capture_output=True, text=True, env=env).stdout)
def arun(page, data, c, qs):
    json.dump(qs, open('/tmp/a79.json', 'w'))
    return json.loads(subprocess.run(['node', AH, page, data, os.path.join(WD, c + '-words.js'), '/tmp/a79.json', os.path.join(J2, '02_files', c, 'ask', 'child-safety.js')], capture_output=True, text=True).stdout)
def hub(p): return json.loads(re.match(r'\s*window\.HUB\s*=\s*(\{.*\})\s*;?\s*$', open(p, encoding='utf-8').read(), re.S).group(1))
for c in ('broome', 'tioga', 'jefferson'):
    ns = os.path.join(P, '02_files', c, 'search', 'phase20-search.js'); bs = os.path.join(S5, '02_files', c, 'phase20-search.js')
    npg = os.path.join(P, '02_files', c, 'ask', 'index.html'); bpg = os.path.join(S4, 'ask', '02_files', c, 'ask', 'index.html')
    nd = os.path.join(P, '02_files', c, 'ask', 'data.js'); bd = os.path.join(S4, 'ask', '02_files', c, 'ask', 'data.js')
    mk = os.path.join(P, 'tools', 'make_r79.py'); cf = os.path.join(P, 'tools', 'applied79-config.json')
    subprocess.run(['python3', '-I', mk, 'search', c, cf, bs, '/tmp/s79.js'], check=True); ok(filecmp.cmp(ns, '/tmp/s79.js', shallow=False), c + ': search = make_r79 on SQ-S5')
    subprocess.run(['python3', '-I', mk, 'page', bpg, '/tmp/p79.html'], check=True); ok(filecmp.cmp(npg, '/tmp/p79.html', shallow=False), c + ': ask page = make_r79 on SQ-S4')
    subprocess.run(['python3', '-I', mk, 'search', c, cf, ns, '/tmp/s79b.js'], check=True); ok(filecmp.cmp(ns, '/tmp/s79b.js', shallow=False), c + ': idempotent')
    ok(subprocess.run(['node', '--check', ns]).returncode == 0, c + ': syntax')
    O = hub(bd); N = hub(nd); ok(N['sits'][:-1] == O['sits'] and N['sits'][-1]['t'] == SIT, c + ': Ask data = SQ-S4 + one situation')
    L = {r['id']: r for r in json.load(open(os.path.join(P, '03_check', 'listings', c + '-listings.json'), encoding='utf-8'))}
    for it in N['sits'][-1]['items']:
        x = L[it['id']]; ok(it['n'] == x['name'] and ('p' not in it or it['p'] in (x.get('phone') or '')) and ('w' not in it or it['w'] == (x.get('website') or '').strip()), c + ': ' + it['id'] + ' copied from listing')
    ok('apply again' not in json.dumps(N['sits'][-1]).lower(), c + ': never says apply again')
    S = srun(ns, c, NEWQ)
    for q in NEWQ:
        want = cfg[c]['heap'][0] if 'heap' in q.lower() else cfg[c]['dss'][0]
        ok(S[q] and S[q][0].startswith(want + ' |'), c + ': search ' + q + ' -> ' + str(S[q][:1]))
    A = arun(npg, nd, c, NEWQ)
    for q in NEWQ: ok(SIT in A[q]['heads'][:2], c + ': ask ' + q + ' -> ' + str(A[q]['heads'][:2]))
    O1 = srun(bs, c, KEEP, True); N1 = srun(ns, c, KEEP, True); O5 = srun(bs, c, KEEP); N5 = srun(ns, c, KEEP)
    for q in KEEP: ok(O1[q] == N1[q] and O5[q] == N5[q], c + ': search unchanged: ' + q)
    OA = arun(bpg, bd, c, KEEP); NA = arun(npg, nd, c, KEEP)
    for q in KEEP: ok(OA[q] == NA[q], c + ': ask unchanged: ' + q)
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
