#!/usr/bin/env python3
"""test_sh49.py <packet> <dir with <county>-listings.json>"""
import sys, os, re, json
P, LD = sys.argv[1:3]; n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
CR = re.compile(r'(?<![\d\-.])(988|911|741\s?741)(?![\d\-.])')
cfg = json.load(open(os.path.join(P, 'tools', 'shelter-intake-config.json')))
PAGES = ['door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html', 'sub/emergency-shelter--shelters-tonight.html']
shapes = set()
for c in ('broome', 'tioga', 'jefferson'):
    L = {x['id']: x for x in json.load(open(os.path.join(LD, c + '-listings.json')))}
    sub_live = open(os.path.join(P, '03_check', 'live-dec14', c, PAGES[1]), encoding='utf-8').read()
    for p in PAGES:
        new = open(os.path.join(P, '02_files', c, p), encoding='utf-8').read(); live = open(os.path.join(P, '03_check', 'live-dec14', c, p), encoding='utf-8').read()
        m = re.search(r'<style id="sh49-css">.*?</style><section class="sh49".*?</section>', new, re.S); ok(m is not None, c + ' ' + p + ': call block present')
        if not m: continue
        blk = m.group(0); ok(new.replace(blk, '') == live, c + ' ' + p + ': nothing else on the page changed')
        ok(new.index('id="sh49"') < (new.index('class="tiles"') if 'class="tiles"' in new else new.index('id="p14"')), c + ' ' + p + ': block is above the folders / listings')
        tels = re.findall(r'<li data-listing="([^"]+)"><b>[^<]+:</b> <a class="sh49-call" href="tel:\+1(\d{10})">Call ([^<]+)</a>', blk)
        ok(len(tels) == len(cfg[c]) and len(tels) >= 2, c + ' ' + p + ': %d tappable numbers' % len(tels))
        for lid, d, shown in tels:
            x = L.get(lid); ok(x is not None, c + ': ' + lid + ' is this county\'s listing')
            if x: ok(d in re.sub(r'\D', '', x.get('phone') or '') and shown in (x.get('phone') or ''), c + ': ' + lid + ' number comes from the listing')
            ok(('id="r-%s"' % lid) in sub_live, c + ': ' + lid + ' row exists on the Shelters tonight page')
        ok(not CR.search(re.sub(r'<style.*?</style>', '', blk, flags=re.S)), c + ' ' + p + ': no crisis numbers in the block')
        ok(len(CR.findall(new)) == len(CR.findall(live)), c + ' ' + p + ': crisis numbers unchanged')
        ok(new.count('brh-quick-exit') == live.count('brh-quick-exit') and 'brh-quick-exit' in new, c + ' ' + p + ': Quick Exit unchanged')
        ok(not re.search(r'guarantee|always open|will get a bed', blk, re.I), c + ' ' + p + ': no availability promise')
        ok('Broome' not in blk if c != 'broome' else True, c + ': no Broome words in the block')
        shapes.add(re.sub(r'<li .*?</li>', '<li/>', re.sub(r'(?<=>)[^<]*(?=<)', '', blk)).replace('<li/>', ''))
ok(len(shapes) == 1, 'parity: same block structure on all 3 Hubs')
print(json.dumps({'checks': n, 'FAIL': len(F), 'fails': F[:10]})); sys.exit(1 if F else 0)
