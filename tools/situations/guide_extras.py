#!/usr/bin/env python3
"""Guide add-ons for Tioga/Jefferson (Sarge, Dec 17): data/guide-lanes.json (which folders feed "Places that fit you";
folder names are the same in every county) and data/guide-fallbacks.json ("If it doesn't work out" / "Don't forget",
from Maxine's workbook). Lines that name a Broome place, or link to a guide this county hasn't published, are dropped.
Run after publish_guides.py: python3 tools/situations/guide_extras.py tioga jefferson"""
import os, re, sys, json
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import localize as L
for c in sys.argv[1:]:
    pub = {f[:-5] for f in os.listdir(os.path.join(ROOT, 'sites', c, 'situations/guide')) if f.endswith('.html') and f != 'index.html'}
    lanes = json.load(open(os.path.join(ROOT, 'sites/broome/data/guide-lanes.json')))
    json.dump({k: v for k, v in lanes.items() if k in pub}, open(os.path.join(ROOT, 'sites', c, 'data/guide-lanes.json'), 'w'), separators=(',', ':'))
    fb = json.load(open(os.path.join(ROOT, 'sites/broome/data/guide-fallbacks.json'))); out = {}; dropped = 0
    def ok(item):
        txt = ' '.join(x for x in item if isinstance(x, str))
        if L.LOCAL.search(txt): return False
        for h in re.findall(r'/situations/guide/([a-z0-9-]+)\.html', txt):
            if h not in pub: return False
        return True
    for k, v in fb.items():
        if k not in pub: continue
        nv = {}
        for part, items in v.items():
            keep = [i for i in items if ok(i)] if isinstance(items, list) else items
            dropped += (len(items) - len(keep)) if isinstance(items, list) else 0
            nv[part] = keep
        out[k] = nv
    json.dump(out, open(os.path.join(ROOT, 'sites', c, 'data/guide-fallbacks.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(c, 'guides', len(pub), '| lanes', sum(1 for k in lanes if k in pub), '| fallbacks', len(out), '| lines dropped', dropped)
