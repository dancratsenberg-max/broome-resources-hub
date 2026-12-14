#!/usr/bin/env python3
"""test_r82.py <packet> <SQ-S6 packet> <index dir> <search_harness.js>"""
import sys, os, json, re, subprocess
P, S6, IXD, SH = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
cfg = json.load(open(os.path.join(P, 'tools', 'ride82-config.json'))); ph = json.load(open(os.path.join(P, 'tools', 'phrases82.json')))
def srun(js, c, qs, all_=False):
    json.dump(qs, open('/tmp/q82.json', 'w')); env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', SH, js, os.path.join(IXD, c + '-index.json'), '/tmp/q82.json'], capture_output=True, text=True, env=env).stdout)
rows = {c: {r['id']: r for r in json.load(open(os.path.join(IXD, c + '-index.json')))} for c in ('broome', 'tioga', 'jefferson')}
BAD = re.compile(r'\b(?:trucking|freight|school|garage|charter|snowmobile|car wash|limousine|party bus|medical rides|medicaid|oncology|airport|racing|diaper|d[eé]cor|fire|emergency medical services)\b', re.I)
GOOD = re.compile(r'\b(?:transit|bus|buses|citibus|c-?tran|paratransit|transportation|shuttle|getthere|mini-bus|volunteer drivers?|public buses)\b', re.I)
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'search', 'phase20-search.js'); old = os.path.join(S6, '02_files', c, 'search', 'phase20-search.js')
    s = open(new, encoding='utf-8').read(); o = open(old, encoding='utf-8').read()
    ok(s.count('function brhRide82(') == 1 and '\x08' not in s, c + ': one rule, clean escapes')
    ok(subprocess.run(['node', '--check', new], capture_output=True).returncode == 0, c + ': syntax')
    ok(len(s) - len(o) < 2500, c + ': small change')
    pins = [p for p in cfg[c]['pins'] if p in rows[c]]; ok(len(pins) == len(cfg[c]['pins']), c + ': every pin is a real listing')
    R = srun(new, c, ph['trip'])
    for q in ph['trip']:
        ids = [x.split(' | ')[0] for x in R[q]]
        ok(ids[:len(pins)] == pins, c + ': ' + q + ' -> pins first: ' + str(ids[:4]))
        for i in ids[:6]:
            r = rows[c][i]; tx = r['title'] + ' ' + r['shelf']
            ok(i in pins or (not BAD.search(tx) and GOOD.search(tx)), c + ': ' + q + ' -> off-topic ' + i + ' ' + r['title'][:50])
    A = srun(old, c, ph['keep'], True); B = srun(new, c, ph['keep'], True)
    for q in ph['keep']:
        if q == 'ride to court': continue
        ok(A[q] == B[q], c + ': unchanged: ' + q)
    tmp = '/tmp/r82_idem.js'
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r82.py'), new, c, os.path.join(P, 'tools', 'ride82-config.json'), os.path.join(P, 'tools', 'ride82.js'), tmp], check=True)
    ok(open(tmp, encoding='utf-8').read() == s, c + ': builder idempotent')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r82.py'), old, c, os.path.join(P, 'tools', 'ride82-config.json'), os.path.join(P, 'tools', 'ride82.js'), tmp], check=True)
    ok(open(tmp, encoding='utf-8').read() == s, c + ': builder reproduces shipped file from SQ-S6')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:30]})); sys.exit(1 if F else 0)
