#!/usr/bin/env python3
"""test_r73.py <packet> <SQ-S3 packet> <index dir> <search_harness.js>"""
import sys, os, json, subprocess, filecmp, re
P, S3, IXD, H = sys.argv[1:5]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
cfg = json.load(open(os.path.join(P, 'tools', 'resident73-config.json')))
def run(js, c, qs, all_=False):
    json.dump(qs, open('/tmp/q73.json', 'w')); env = dict(os.environ); env.pop('ALL', None)
    if all_: env['ALL'] = '1'
    return json.loads(subprocess.run(['node', H, js, os.path.join(IXD, c + '-index.json'), '/tmp/q73.json'], capture_output=True, text=True, env=env).stdout)
EXPECT = {"I need food tonight": r"meal|kitchen|table|supper|dinner", "I need a place to sleep tonight with my kids": None, "they are going to shut my power off tonight": r"heap|energy",
          "I need a ride to the docter": r"medical|medicaid|transport|paratransit|lift|ride", "my benfits got cut off": None, "I need work": None, "my landlord won't turn the heat on": r"tenant|code enforcement"}
EN = ["food pantry", "food", "shelter", "rent help", "heat", "jobs", "lawyer", "immigration", "doctor", "domestic violence", "work boots", "how does my list work", "landlord",
      "power equipment", "free meals", "dentist", "bus", "taxi", "christmas", "grief support", "burial help", "someone at home is scaring me", "necesito comida", "benefits", "work"]
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, 'phase20-search.js'); base = os.path.join(S3, '02_files', c, 'phase20-search.js')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r73.py'), c, os.path.join(P, 'tools', 'resident73-config.json'), base, '/tmp/r73.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r73.js', shallow=False), c + ': packet = make_r73 on SQ-S3 file')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_r73.py'), c, os.path.join(P, 'tools', 'resident73-config.json'), new, '/tmp/r73b.js'], check=True)
    ok(filecmp.cmp(new, '/tmp/r73b.js', shallow=False), c + ': idempotent')
    ok(subprocess.run(['node', '--check', new]).returncode == 0, c + ': syntax')
    ix = {}
    for r in json.load(open(os.path.join(IXD, c + '-index.json'))): ix.setdefault(r['id'], r)
    k = cfg[c]
    for key in ('shelter', 'benefits', 'jobs', 'landlord'):
        for i in k[key]: ok(i in ix and ix[i].get('canSave') in (True, 'True'), c + ': pinned ' + key + ' card exists ' + i)
    N = run(new, c, list(EXPECT))
    pinned = {"I need a place to sleep tonight with my kids": k['shelter'], "my benfits got cut off": k['benefits'], "I need work": k['jobs'], "my landlord won't turn the heat on": k['landlord']}
    for q, rx in EXPECT.items():
        top = [s.split(' | ')[0] for s in N[q][:3]]
        if q in pinned and pinned[q]: ok(top[:len(pinned[q])] == pinned[q], c + ': ' + q + ' -> ' + str(top) + ' want ' + str(pinned[q]))
        if rx: ok(top and re.search(rx, (ix[top[0]]['title'] + ' ' + ix[top[0]]['shelf']).lower()), c + ': ' + q + ' leads right: ' + str(N[q][:1]))
        ok(not any(re.search(r'boat works|ice cream|salon|cuts\b|lawn care|campground|motel(?! placem)|equipment|sharps|vaccines for children|brewed|restaurant|school mental health', s, re.I) for s in N[q][:3]), c + ': no junk on top for ' + q + ' ' + str(N[q][:3]))
    O = run(base, c, EN, True); N2 = run(new, c, EN, True); O5 = run(base, c, EN); N5 = run(new, c, EN)
    for q in EN: ok(O[q] == N2[q] and O5[q] == N5[q], c + ': unchanged: ' + q)
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:12]})); sys.exit(1 if F else 0)
