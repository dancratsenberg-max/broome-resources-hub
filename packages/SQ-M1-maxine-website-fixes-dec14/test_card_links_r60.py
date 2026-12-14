#!/usr/bin/env python3
"""test_card_links_r60.py <before> <after> <dir with <county>-listings.json>"""
import sys, os, re, json, html
B, A, LD = sys.argv[1:4]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
for c in ('broome', 'tioga', 'jefferson'):
    L = {x['id']: x for x in json.load(open(os.path.join(LD, c + '-listings.json')))}
    for dp, _, fs in os.walk(os.path.join(B, c)):
        for f in fs:
            rel = os.path.relpath(os.path.join(dp, f), os.path.join(B, c)); b = open(os.path.join(dp, f), encoding='utf-8').read(); a = open(os.path.join(A, c, rel), encoding='utf-8').read()
            strip = lambda s: re.sub(r'<a href="https?://[^"]+">https?://[^<]+</a>', '<a/>', s)
            ok(strip(a) == strip(b), c + ' ' + rel + ': only card website links changed')
            if a != b:
                for i, body in re.findall(r'<details class="lrow" id="r-([^"]+)"[^>]*>(.*?)</details>', a, re.S):
                    bb = re.search(r'<details class="lrow" id="r-%s"[^>]*>(.*?)</details>' % re.escape(i), b, re.S).group(1)
                    if body != bb:
                        ok(any(html.unescape(u) == (L[i].get('website') or '').strip() for u in re.findall(r'<a href="(https?://[^"]+)">', body)), c + ' ' + i + ': new link is the listing website')
    t = os.path.join(A, 'tioga', 'sub', 'safety-and-crisis-help--mobile-crisis.html')
    if c == 'tioga' and os.path.exists(t):
        s = open(t, encoding='utf-8').read(); ok('tiogacountyny.com/departments/health/mental_hygiene.php' not in s, 'tioga: Mobile Crisis card no longer links the dead page')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:8]})); sys.exit(1 if F else 0)
