#!/usr/bin/env python3
"""test_r84.py <packet> <SQ-S7 packet> <index dir> <search_harness.js>"""
import sys, os, json, re, subprocess
P, S7, IXD, SH = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
with open(os.path.join(P, 'tools', 'out84-config.json')) as fh: cfg = json.load(fh)
with open(os.path.join(P, 'tools', 'phrases84.json')) as fh: ph = json.load(fh)
def srun(js, c, qs, all_=False):
    with open('/tmp/q84.json', 'w') as fh: json.dump(qs, fh)
    env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', SH, js, os.path.join(IXD, c + '-index.json'), '/tmp/q84.json'], capture_output=True, text=True, env=env).stdout)
rows = {}
for c in ('broome', 'tioga', 'jefferson'):
    with open(os.path.join(IXD, c + '-index.json')) as fh: rows[c] = {r['id']: r for r in json.load(fh)}
OUTOK = re.compile(r'\b(?:nyseg|national grid|niagara mohawk|electric\s*(?:&|and)\s*gas|outage|emergency (?:services|management)|office of emergency|ready (?:broome|tioga|jefferson))\b', re.I)
STOK = re.compile(r'\b(?:librar(?:y|ies)|story ?times?|storytime)\b', re.I); STBAD = re.compile(r'\b(?:pantry|blessing box|caf[eé]|tavern|tutor time|construction|antiques)\b', re.I)
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'search', 'phase20-search.js'); old = os.path.join(S7, '02_files', c, 'search', 'phase20-search.js')
    with open(new, encoding='utf-8') as fh: s = fh.read()
    with open(old, encoding='utf-8') as fh: o = fh.read()
    ok(s.count('function brhOut84(') == 1 and '\x08' not in s and len(s) - len(o) < 2500, c + ': one small rule')
    ok(subprocess.run(['node', '--check', new], capture_output=True).returncode == 0, c + ': syntax')
    for k in ('out', 'life', 'story'): ok(all(p in rows[c] for p in cfg[c][k]), c + ': ' + k + ' pins are real listings')
    R = srun(new, c, ph['out'] + ph['life'] + ph['story'])
    for q in ph['out']:
        ids = [x.split(' | ')[0] for x in R[q]]; ok(ids[:len(cfg[c]['out'])] == cfg[c]['out'], c + ': ' + q + ' pins first ' + str(ids[:3]))
        for i in ids[:6]: ok(i in cfg[c]['out'] or OUTOK.search(rows[c][i]['title']), c + ': ' + q + ' off-topic ' + rows[c][i]['title'][:50])
    for q in ph['life']:
        ids = [x.split(' | ')[0] for x in R[q]]; want = cfg[c]['life'] + [x for x in cfg[c]['out'] if x not in cfg[c]['life']]
        ok(ids[:len(want)] == want, c + ': ' + q + ' life-support first ' + str(ids[:3]))
    for q in ph['story']:
        ids = [x.split(' | ')[0] for x in R[q]]; ok(ids[:len(cfg[c]['story'])] == cfg[c]['story'] and len(ids) >= 3, c + ': ' + q + ' story pins first')
        for i in ids[:6]: t = rows[c][i]['title']; ok((i in cfg[c]['story'] or STOK.search(t)) and not STBAD.search(t), c + ': ' + q + ' off-topic ' + t[:50])
    A = srun(old, c, ph['keep'], True); B = srun(new, c, ph['keep'], True)
    for q in ph['keep']: ok(A[q] == B[q], c + ': unchanged: ' + q)
    for src in (new, old):
        subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r84.py'), src, c, os.path.join(P, 'tools', 'out84-config.json'), os.path.join(P, 'tools', 'out84.js'), '/tmp/r84i.js'], check=True)
        with open('/tmp/r84i.js', encoding='utf-8') as fh: ok(fh.read() == s, c + ': builder reproduces/idempotent from ' + os.path.basename(os.path.dirname(os.path.dirname(os.path.dirname(src)))))
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:30]})); sys.exit(1 if F else 0)
