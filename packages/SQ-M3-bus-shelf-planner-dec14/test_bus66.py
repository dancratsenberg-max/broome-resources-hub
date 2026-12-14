#!/usr/bin/env python3
"""test_bus66.py <packet> <index dir>"""
import sys, os, re, json, subprocess, filecmp
from html.parser import HTMLParser
P, IXD = sys.argv[1:3]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
SUBP = 'sub/transportation-and-getting-around--public-buses-and-bus-stops.html'
class Bal(HTMLParser):
    VOID = {'br','img','input','meta','link','hr','source','wbr','area','col','embed','track','param','base'}
    def __init__(s): super().__init__(); s.st = []; s.bad = 0
    def handle_starttag(s, t, a):
        if t not in s.VOID: s.st.append(t)
    def handle_endtag(s, t):
        if t in s.VOID: return
        if s.st and s.st[-1] == t: s.st.pop()
        else: s.bad += 1
for c in ('broome', 'tioga', 'jefferson'):
    new = os.path.join(P, '02_files', c, SUBP); old = os.path.join(P, '03_check', 'live-dec14', c, SUBP)
    N = open(new, encoding='utf-8').read(); O = open(old, encoding='utf-8').read()
    m = re.search(r'<style id="bus66-css">.*?</section>', N, re.S); ok(m is not None, c + ': block present')
    if not m: continue
    blk = m.group(0)
    ok(N.count('id="bus66"') == 1, c + ': once')
    ok(N.replace(blk, '') == O, c + ': rest of page byte-identical')
    subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'make_bus66.py'), c, new, '/tmp/b66.html', os.path.join(IXD, c + '-index.json')], check=True, capture_output=True)
    ok(filecmp.cmp(new, '/tmp/b66.html', shallow=False), c + ': idempotent')
    pages = {r['href'].split('#')[0] for r in json.load(open(os.path.join(IXD, c + '-index.json'), encoding='utf-8'))}
    links = re.findall(r'href="([^"]+)"', blk)
    ok(links[0] == '/bus-planner.html', c + ': Bus Planner first')
    for h in links[1:]: ok(h.lstrip('/') in pages, c + ': ride shelf exists in this county: ' + h)
    ok(len(links) >= 3, c + ': planner + at least 2 ride shelves')
    ok('tel:' not in blk and not re.search(r'\d{3}\D{0,2}\d{3}\D\d{4}', blk), c + ': no phone numbers in block')
    ok(not re.search(r'\b(911|988|741741)\b', blk), c + ': no crisis numbers in block')
    ok(c == 'broome' or 'Broome' not in blk, c + ': no Broome wording')
    ok('brh-quick-exit' in N or 'Quick Exit' in N, c + ': Quick Exit still on page')
    b = Bal(); b.feed(blk); ok(b.bad == 0 and not b.st, c + ': block HTML balanced')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
