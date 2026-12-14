#!/usr/bin/env python3
"""test_r89.py <packet> <SQ-S8 packet> <index dir> <search_harness.js>"""
import sys, os, json, re, subprocess
P, S8, IXD, SH = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
with open(os.path.join(P, 'tools', 'more89-config.json')) as fh: cfg = json.load(fh)
with open(os.path.join(P, 'tools', 'phrases89.json')) as fh: ph = json.load(fh)
def srun(js, c, qs, all_=False):
    with open('/tmp/q89.json', 'w') as fh: json.dump(qs, fh)
    env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', SH, js, os.path.join(IXD, c + '-index.json'), '/tmp/q89.json'], capture_output=True, text=True, env=env).stdout)
FAM = re.compile(r'\b(?:al-anon|alateen|nar-anon|alcohol|substance|addiction|recovery|chemical dependency)\b', re.I)
CRT = re.compile(r'\b(?:courts?|court help|courthelp|justice|law library)\b', re.I); CBAD = re.compile(r'\b(?:apts?|apartments|trailer|antiques|subway|burger|basket ?ball|food court|motor court|mobile home)\b', re.I)
LIB = re.compile(r'\blibrar', re.I); LBAD = re.compile(r'\b(?:law|supreme court|school|university|college|tech help|technology classes|pantry)\b', re.I)
BUS = re.compile(r'\b(?:transit|bus|buses|citibus|c-?tran|paratransit|transportation|shuttle|getthere|mini-bus|volunteer drivers?)\b', re.I)
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'search', 'phase20-search.js'); old = os.path.join(S8, '02_files', c, 'search', 'phase20-search.js')
    with open(new, encoding='utf-8') as fh: s = fh.read()
    with open(old, encoding='utf-8') as fh: o = fh.read()
    ok(s.count('function brhMore89(') == 1 and '\x08' not in s and len(s) - len(o) < 3000, c + ': one small rule')
    ok(subprocess.run(['node', '--check', new], capture_output=True).returncode == 0, c + ': syntax')
    with open(os.path.join(IXD, c + '-index.json')) as fh: rows = {r['id']: r for r in json.load(fh)}
    R = srun(new, c, ph['fam'] + ph['court'] + ph['lib'] + ph['hub'])
    for q in ph['fam']:
        ids = [x.split(' | ')[0] for x in R[q]]; ok(len(ids) >= 3, c + ': ' + q + ' has results')
        for i in ids[:5]: ok(FAM.search(rows[i]['title'] + ' ' + rows[i]['shelf']) and 'family member program' not in rows[i]['title'].lower(), c + ': ' + q + ' off-topic ' + rows[i]['title'][:50])
    for q in ph['court']:
        ids = [x.split(' | ')[0] for x in R[q]]; ok(ids[:len(cfg[c]['court'])] == cfg[c]['court'], c + ': ' + q + ' court pins first')
        for i in ids[:5]: t = rows[i]['title']; ok(CRT.search(t) and not CBAD.search(t), c + ': ' + q + ' off-topic ' + t[:50])
    for q in ph['lib']:
        ids = [x.split(' | ')[0] for x in R[q]]; pins = cfg[c].get('lib', []); ok(ids[:len(pins)] == pins and len(ids) >= 3, c + ': ' + q + ' libraries')
        for i in ids[:5]: t = rows[i]['title']; ok(LIB.search(t) and not LBAD.search(t), c + ': ' + q + ' off-topic ' + t[:50])
    for q in ph['hub']:
        ids = [x.split(' | ')[0] for x in R[q]]
        for i in ids[:3]: ok(BUS.search(rows[i]['title'] + ' ' + rows[i]['shelf']), c + ': ' + q + ' not transit ' + rows[i]['title'][:50])
    A = srun(old, c, ph['keep'], True); B = srun(new, c, ph['keep'], True)
    for q in ph['keep']: ok(A[q] == B[q], c + ': unchanged: ' + q)
    for src in (new, old):
        subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r89.py'), src, c, os.path.join(P, 'tools', 'more89-config.json'), os.path.join(P, 'tools', 'more89.js'), '/tmp/r89i.js'], check=True)
        with open('/tmp/r89i.js', encoding='utf-8') as fh: ok(fh.read() == s, c + ': builder reproduces/idempotent')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:30]})); sys.exit(1 if F else 0)
