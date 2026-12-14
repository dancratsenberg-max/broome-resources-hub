#!/usr/bin/env python3
"""test_canvas_r61.py <packet>: static checks for the universal canvas (visual sign-off is Sally/Maxine's re-walk)."""
import sys, os, re, json
P = sys.argv[1]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
css = open(os.path.join(P, '01_shared', 'assets', 'canvas-r61.css')).read()
ok(css.count('{') == css.count('}'), 'css braces balance')
ok('#012aaa' in css and '18% 12%' in css and '82% 24%' in css and '165deg, #0038bb 0%, #012aaa 52%, #0034bc 100%' in css, 'standard composition')
for m in ('a-plain', 'a-night', 'data-theme="dark"', 'data-theme="high-contrast"', '.high-contrast', '.dark-mode', 'forced-colors: none'):
    ok(m in css, 'mode excluded: ' + m)
ok('@media screen' in css and 'print' not in re.sub(r'/\*.*?\*/', '', css, flags=re.S), 'screen only (print keeps its own clean page)')
ok('a-calm' in css and 'prefers-reduced-motion' in css, 'calm / reduced motion: no fixed backdrop')
ok(not re.search(r'\.(top|pic|hero|brhg-tile|ev|tile)\b', re.sub(r'/\*.*?\*/', '', css, flags=re.S)), 'no component art touched')
def spec(sel):
    s = re.sub(r':not\(([^)]*)\)', lambda m: ' ' + m.group(1) + ' ', sel)
    a = len(re.findall(r'#[\w-]+', s)); b = len(re.findall(r'\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+', s)); c = len(re.findall(r'(^|[\s>+~])(html|body)\b', s)) + len(re.findall(r'::[\w-]+', s))
    return (a, b, c)
mine = spec('html:root:not(.a-plain):not(.a-night) > body:not([data-theme="dark"]):not([data-theme="high-contrast"]):not(.high-contrast):not(.dark-mode)')
for s in json.load(open(os.path.join(P, '03_check', 'competing-body-rules.json'))):
    if 'a-plain' in s: continue
    ok(mine > spec(s), 'beats competing !important rule: ' + s)
B, A = os.path.join(P, '03_check', 'sample-dec14'), os.path.join(P, '02_sample_after')
for dp, _, fs in os.walk(B):
    for f in fs:
        if not f.endswith('.html'): continue
        rel = os.path.relpath(os.path.join(dp, f), B); b = open(os.path.join(dp, f), encoding='utf-8').read(); a = open(os.path.join(A, rel), encoding='utf-8').read()
        tag = '<link rel="stylesheet" href="/assets/canvas-r61.css" data-r61>'
        if '</head>' in b.lower() or '<body' in b.lower():
            ok(a.count(tag) == 1 and a.replace(tag, '') == b, rel + ': one link added, nothing else changed')
            if '</head>' in b: h = a[:a.lower().index('</head>')]; ok(h.rstrip().endswith(tag), rel + ': last thing in <head>')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
