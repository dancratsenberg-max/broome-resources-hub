#!/usr/bin/env python3
"""County parity check (Sarge, Dec 17; Dan: do all three counties at the same time so nothing gets missed).
Lists what one county's site has that another doesn't:
  1. files under assets/, data/ (top level), and top-level pages/folders present in some counties but not others
  2. shared scripts/styles whose content differs once county names are blanked out
  3. scripts/styles a main page loads in one county but not another
Run: python3 tools/parity_check.py   (exit code 1 if anything new shows up that isn't in tools/parity_ok.json)"""
import os, re, sys, json, hashlib, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = ['broome', 'tioga', 'jefferson']
NAMES = re.compile(r'broome|tioga|jefferson|binghamton|owego|watertown|bing|607|315', re.I)
OKP = os.path.join(ROOT, 'tools/parity_ok.json')
OK = json.load(open(OKP)) if os.path.exists(OKP) else {}
def ls(c, sub):
    d = os.path.join(ROOT, 'sites', c, sub)
    return {f for f in os.listdir(d)} if os.path.isdir(d) else set()
out = []
for sub in ['assets', 'data', '', 'situations', 'apps', 'tools', 'door', 'cat', 'topics', 'today', 'ai-guide']:
    S = {c: ls(c, sub) for c in C}
    allf = set().union(*S.values())
    for f in sorted(allf):
        if sub == 'data' and f in C: continue
        if re.search(r'\.(bak|orig)$', f) or re.search(r'broome|tioga|jefferson', f): continue  # county-named files are meant to differ
        have = [c for c in C if f in S[c]]
        if len(have) < 3:
            key = f'{sub}/{f}'.lstrip('/')
            if key not in OK: out.append(('missing', key, 'only in ' + ', '.join(have)))
for f in sorted(ls('broome', 'assets') & ls('tioga', 'assets') & ls('jefferson', 'assets')):
    if not re.search(r'\.(js|css)$', f): continue
    hs = set()
    for c in C:
        try: hs.add(hashlib.md5(NAMES.sub('X', open(os.path.join(ROOT, 'sites', c, 'assets', f), encoding='utf-8', errors='ignore').read()).encode()).hexdigest())
        except Exception: pass
    if len(hs) > 1 and 'assets/' + f not in OK.get('_differs_ok', []): out.append(('differs', 'assets/' + f, 'content differs between counties'))
for page in ['index.html', 'search.html', 'situations/index.html', 'situations/plan.html', 'today/index.html', 'place-view.html', 'my-list/index.html', 'ai-guide/index.html']:
    inc = {}
    for c in C:
        p = os.path.join(ROOT, 'sites', c, page)
        if os.path.exists(p):
            inc[c] = {re.sub(r'\?.*$', '', x) for x in re.findall(r'(?:src|href)="([^"]+\.(?:js|css)[^"]*)"', open(p, encoding='utf-8', errors='ignore').read()) if not x.startswith('http')}
    if len(inc) < 3: out.append(('page', page, 'page exists only in ' + ', '.join(inc))); continue
    allx = set().union(*inc.values())
    for x in sorted(allx):
        have = [c for c in C if x in inc[c]]
        if len(have) < 3 and f'{page}:{x}' not in OK: out.append(('loads', page, x + ' only in ' + ', '.join(have)))
for k, a, b in out: print(f'{k:8} {a:55} {b}')
print(len(out), 'differences')
sys.exit(1 if out else 0)
