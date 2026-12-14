#!/usr/bin/env python3
"""test_relabel_r59.py <before dir> <after dir>: only link text changed, nothing else."""
import sys, os, re, json
B, A = sys.argv[1:3]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
for dp, _, fs in os.walk(B):
    for f in fs:
        if not f.endswith('.html'): continue
        rel = os.path.relpath(os.path.join(dp, f), B); b = open(os.path.join(B, rel), encoding='utf-8').read(); a = open(os.path.join(A, rel), encoding='utf-8').read()
        ok(a.replace('Find My Situation', '101 Situations') == b.replace('Find My Situation', '101 Situations'), rel + ': only the label changed')
        ok(re.findall(r'href="([^"]+)"', a) == re.findall(r'href="([^"]+)"', b), rel + ': every link target unchanged')
        ok(not re.search(r'<a\b[^>]*101-situations\.html[^>]*>(?:(?!</a>).){0,200}?101 Situations', a, re.S), rel + ': no menu link still says 101 Situations')
        ok(a.count('brh-quick-exit') == b.count('brh-quick-exit'), rel + ': Quick Exit unchanged')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:8]})); sys.exit(1 if F else 0)
