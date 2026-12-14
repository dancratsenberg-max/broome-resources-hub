#!/usr/bin/env python3
"""test_r69.py <packet> <SQ-S2 packet> <index dir> <search_harness.js>"""
import sys, os, json, subprocess, filecmp, re
P, S2, IXD, H = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
cfg = json.load(open(os.path.join(P, 'tools', 'death69-config.json')))
def run(js, c, qs, all_=False):
    json.dump(qs, open('/tmp/q69.json', 'w')); env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', H, js, os.path.join(IXD, c + '-index.json'), '/tmp/q69.json'], capture_output=True, text=True, env=env).stdout)
EN = ["food pantry", "shelter", "grief support", "grief", "bereavement", "funeral home", "funeral homes", "cemetery", "burial help", "death certificate", "survivors benefits", "hospice", "domestic violence", "survivor", "my dog died", "doctor", "jobs", "rent help", "christmas"]
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'phase20-search.js'); base = os.path.join(S2, '02_files', c, 'phase20-search.js')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r69.py'), c, os.path.join(P, 'tools', 'death69-config.json'), base, '/tmp/r69.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r69.js', shallow=False), c + ': packet = make_r69 on SQ-S2 file')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r69.py'), c, os.path.join(P, 'tools', 'death69-config.json'), new, '/tmp/r69b.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r69b.js', shallow=False), c + ': idempotent')
    ok(subprocess.run(['node', '--check', new]).returncode == 0, c + ': syntax')
    ix = {}
    for r in json.load(open(os.path.join(IXD, c + '-index.json'))): ix.setdefault(r['id'], r)
    k = cfg[c]
    for key in ('burial', 'cert', 'ssa'):
        if k[key]: ok(k[key] in ix and ix[k[key]].get('canSave') in (True, 'True'), c + ': pinned ' + key + ' card exists ' + k[key])
    W = {"I can't afford to bury my mom": [k['burial']], "no money for a funeral": [k['burial']], "can't pay for cremation": [k['burial']],
         "how do I get a death certificate": [k['cert']] if k['cert'] else [], "my kids lost their dad": [k['ssa']] if k['ssa'] else [],
         "my dad died what do I do first": [x for x in (k['cert'], k['burial'], k['ssa']) if x]}
    N = run(new, c, list(W) + ["my child is grieving", "alguien en casa me está asustando", "someone at home is scaring me"])
    for q, want in W.items():
        got = [s.split(' | ')[0] for s in N[q][:len(want)]]
        ok(got == want, c + ': ' + q + ' -> ' + str(got) + ' want ' + str(want))
        ok(not any(re.search(r'daycare|day care|child care|brow|salon|\bmoms?\b club', s, re.I) for s in N[q][:6]), c + ': no daycare/salon/moms club for ' + q)
    top = N["my child is grieving"][:3]
    ok(top and all(re.search(r'griev|grief|bereave|hospice|loss|compassionate', s, re.I) for s in top), c + ': child grief -> grief help ' + str(top))
    for q in ("alguien en casa me está asustando", "someone at home is scaring me"):
        ok(N[q] and re.search(r'domestic violence', N[q][0], re.I), c + ': r68 safety routing kept: ' + q)
    O = run(base, c, EN, True); N2 = run(new, c, EN, True); O5 = run(base, c, EN); N5 = run(new, c, EN)
    for q in EN:
        if q in ("burial help", "death certificate", "survivors benefits"):
            ok(set(N2[q]) <= set(O[q]), c + ': ' + q + ' only reorders/trims, adds nothing')
        else:
            ok(O[q] == N2[q] and O5[q] == N5[q], c + ': unchanged: ' + q)
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
