#!/usr/bin/env python3
"""'Narrow it down' data for every subfolder page (Sarge, Dec 17; Dan: refine each subfolder by what fits it).
Writes sites/<c>/data/refine/<sub-slug>.json = {f:[[key,label]...], p:{id:[facet keys], ...}, d:{id:[[day,start,end]...]}}
Facets: (1) the subject chips in tools/refine/facets.json for that kind of folder, (2) need chips from
data/match-index.json (free, seniors, veterans, Spanish/interpreter, wheelchair...), (3) days open from the
place's own schedule, or its hours text read by tools/hours_parse.py. A chip shows only if 2+ places match and not all."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from hours_parse import parse as parse_hours
F = json.load(open(os.path.join(ROOT, 'tools/refine/facets.json')))
GROUPS = [(re.compile(g['subs'], re.I), [(c[0], re.compile(c[1], re.I)) for c in g['chips']], g['name']) for g in F['groups']]
OVER = {'youth': 'kid|youth|teen', 'family': 'famil|kid', 'senior': 'senior', 'vet': 'veteran', 'free': 'free', 'lang': 'spanish', 'medicaid': 'medicaid', 'disab': 'wheelchair|accessible'}
HELPY = {'Health care', 'Food help', 'Housing'}
NEED = [('free', 'Free'), ('senior', 'Seniors'), ('vet', 'Veterans'), ('youth', 'Kids / youth'), ('family', 'Families'), ('disab', 'Disability help'),
        ('lang', 'Spanish / interpreter'), ('medicaid', 'Takes Medicaid / insurance help'), ('recov', 'Recovery'), ('mh', 'Mental health'), ('lgbtq', 'LGBTQ+'), ('ride', 'Rides')]
def slugify(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']:
    M = [r for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'))) if not r.get('pulled')]
    mi = json.load(open(os.path.join(ROOT, 'sites', c, 'data/match-index.json')))
    T = mi['tags']; bits = {it[0]: it[6] for it in mi['items']}
    subdir = os.path.join(ROOT, 'sites', c, 'sub')
    subs = {f[:-5] for f in os.listdir(subdir) if f.endswith('.html')}
    by = {}
    for r in M:
        for s in r.get('shelves') or []:
            if s in subs: by.setdefault(s, []).append(r)
    out = os.path.join(ROOT, 'sites', c, 'data/refine'); os.makedirs(out, exist_ok=True)
    n_sub = n_chip = 0
    for s in subs - set(by):  # Dec 17 Sarge: an empty folder still gets a file, so tools can tell 'nothing here' from 'data missing'
        json.dump({'f': [], 'p': {}, 'd': {}}, open(os.path.join(out, s + '.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    for s, rs in by.items():
        facets, p, d = [], {}, {}
        gm = [g for g in GROUPS if g[0].search(s)]
        chips = [ch for g in gm for ch in g[1]]
        helpy = not gm or any(g[2] in HELPY for g in gm)
        seen = set(); chips = [ch for ch in chips if not (ch[0] in seen or seen.add(ch[0]))]
        txt = {r['id']: ' '.join(str(r.get(k) or '') for k in ('name', 'what', 'who', 'description', 'overview', 'services', 'cost', 'apply', 'hours', 'delivery')) for r in rs}
        cand = []
        for lab, rx in chips:
            hit = [r['id'] for r in rs if rx.search(txt[r['id']])]
            cand.append(('c:' + slugify(lab), lab, hit))
        need_labels = {lab for _, lab, _ in cand}
        for t, lab in NEED:
            if lab in need_labels or t not in T: continue
            if t in OVER and any(re.search(OVER[t], l, re.I) for l in need_labels): continue
            if t in ('recov', 'mh', 'ride', 'lgbtq') and not helpy: continue
            b = T.index(t); hit = [r['id'] for r in rs if bits.get(r['id'], 0) >> b & 1]
            cand.append(('n:' + t, lab, hit))
        for key, lab, hit in cand:
            if 2 <= len(hit) < len(rs):
                facets.append([key, lab])
                for i in hit: p.setdefault(i, []).append(key)
        for r in rs:
            sc = r.get('schedule') or parse_hours(r.get('hours'))
            if sc: d[r['id']] = [[x['day'], x.get('start', ''), x.get('end', '')] for x in sc if isinstance(x, dict) and 'day' in x]
        json.dump({'f': facets, 'p': p, 'd': d}, open(os.path.join(out, s + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        n_sub += 1; n_chip += len(facets)
    print(c, n_sub, 'folders,', n_chip, 'chips')
