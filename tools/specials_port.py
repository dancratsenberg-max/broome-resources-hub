#!/usr/bin/env python3
"""Port Broome's Peer Advocates special page to Tioga and Jefferson (Sarge, Dec 17; Dan: all three counties the same).
Same page and tools; the people list (PEOPLE) comes from that county's own master, folder by folder.
Run: python3 tools/specials_port.py"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sites/broome/specials/peer-advocates/index.html')
NAME = {'tioga': ('Tioga', 'Owego'), 'jefferson': ('Jefferson', 'Watertown')}
def js(s): return "'" + str(s).replace('\\', '\\\\').replace("'", "\\'").replace('\n', ' ') + "'"
src = open(SRC, encoding='utf-8').read()
i = src.index('const PEOPLE=['); j = src.index('];', i) + 2
groups = re.findall(r"\{s:'([a-z-]+)',l:'([^']+)',g:'([a-z]+)'", src[i:j])
for c, (cn, seat) in NAME.items():
    M = [r for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'))) if not r.get('pulled')]
    out = []
    for s, l, g in groups:
        shelf = 'peer-advocates-care-managers-and-navigators--' + s
        rs = [r for r in M if shelf in (r.get('shelves') or [])]
        rs.sort(key=lambda r: (not r.get('phone'), r.get('town') or '', r.get('name') or ''))
        it = ','.join('[' + ','.join(js(x) for x in (r.get('name') or '', r.get('town') or '', (r.get('phone') or '').split(';')[0].strip(),
                     re.split(r'(?<=[.!?])\s', (r.get('what') or r.get('description') or '').strip())[0][:140])) + ']' for r in rs[:30])
        out.append(f"{{s:'{s}',l:{js(l)},g:'{g}',it:[{it}]}}")
    page = src[:i] + 'const PEOPLE=[\n ' + ',\n '.join(out) + '\n];' + src[j:]
    page = page.replace('broome@resourcehubs.org', c + '@resourcehubs.org').replace('Broome County', cn + ' County').replace('Broome Resources Hub', cn + ' Resources Hub')
    page = page.replace('https://resourcehubs.org/', f'https://{c}.resourcehubs.org/').replace('Binghamton', seat).replace('Broome', cn)
    d = os.path.join(ROOT, 'sites', c, 'specials/peer-advocates'); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page)
    print(c, {s: len([r for r in M if 'peer-advocates-care-managers-and-navigators--' + s in (r.get('shelves') or [])]) for s, _, _ in groups})
