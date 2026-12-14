#!/usr/bin/env python3
"""test_parity_check.py - proves parity_check.py flags a change made to one Hub only, and passes when all 3 match."""
import os, sys, json, shutil, subprocess, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
def run(files):
    d = tempfile.mkdtemp(); shutil.copy(os.path.join(HERE, 'parity_check.py'), d)
    json.dump({'shared_files': ['a.js', 'b.js'], 'county_data_files': ['b.js'], 'county_only_pages': ['my-town.html'], 'county_only_patterns': []}, open(os.path.join(d, 'parity_allow.json'), 'w'))
    trees = []
    for c, fs in files.items():
        t = os.path.join(d, c); os.makedirs(t); trees.append(t)
        for k, v in fs.items(): open(os.path.join(t, k), 'w').write(v)
    r = subprocess.run([sys.executable, '-I', os.path.join(d, 'parity_check.py'), 'trees'] + trees, capture_output=True, text=True)
    return r.returncode, json.loads(r.stdout)
base = lambda c: {'a.js': 'var h="%s.resourcehubs.org"; // %s County' % (c, c.title()), 'b.js': 'data ' + c, 'index.html': '<p>Hub</p>'}
rc, o = run({c: base(c) for c in ('broome', 'tioga', 'jefferson')}); ok(rc == 0 and not o['issues'], 'all 3 match -> pass')
f = {c: base(c) for c in ('broome', 'tioga', 'jefferson')}; f['tioga']['a.js'] += ' newFeature();'
rc, o = run(f); ok(rc == 1 and any(i.get('file') == 'a.js' for i in o['issues']), 'shared file changed on Tioga only -> flagged')
f = {c: base(c) for c in ('broome', 'tioga', 'jefferson')}; f['broome']['new-page.html'] = 'x'
rc, o = run(f); ok(rc == 1 and any(i.get('hub') == 'broome' for i in o['issues']), 'page added to Broome only -> flagged')
f = {c: base(c) for c in ('broome', 'tioga', 'jefferson')}; f['jefferson']['my-town.html'] = 'x'
rc, o = run(f); ok(rc == 0, 'agreed county-only page -> not flagged')
f = {c: base(c) for c in ('broome', 'tioga', 'jefferson')}; del f['jefferson']['a.js']
rc, o = run(f); ok(rc == 1 and any('missing' in i.get('problem', '') for i in o['issues']), 'shared file missing on one Hub -> flagged')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F})); sys.exit(1 if F else 0)
