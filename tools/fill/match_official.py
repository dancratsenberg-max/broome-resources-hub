#!/usr/bin/env python3
"""Match master listings to New York State official registries (DOH health facilities, OCFS child care,
OMH mental health programs, DMV licensed facilities, Ag&Markets retail food stores, SLA liquor licenses,
farmers markets, DOH food service permits). A match needs: same county, a close name, AND the same street
number + street name, OR the same phone. Weak matches are not used.
Writes match list JSON. Usage: match_official.py official.json matches.json"""
import json, re, sys, collections, difflib
SUF = r'\b(inc|llc|ltd|corp|corporation|co|company|the|of|and|dba|pc|pllc|lp|llp|associates|assoc)\b'
def nn(s): s = re.sub(r'&', ' and ', (s or '').lower()); s = re.sub(SUF, ' ', s); return re.sub(r'[^a-z0-9]+', ' ', s).strip()
def ph(s): d = re.sub(r'\D', '', s or ''); return d[-10:] if len(d) >= 10 else ''
ABR = {'street': 'st', 'avenue': 'ave', 'road': 'rd', 'drive': 'dr', 'boulevard': 'blvd', 'lane': 'ln', 'place': 'pl', 'court': 'ct', 'highway': 'hwy', 'route': 'rt', 'rte': 'rt', 'state': 'st', 'north': 'n', 'south': 's', 'east': 'e', 'west': 'w', 'parkway': 'pkwy', 'terrace': 'ter'}
def addr(s):
    s = (s or '').lower().split(',')[0]; s = re.sub(r'[^a-z0-9 ]', ' ', s)
    t = [ABR.get(w, w) for w in s.split()]
    num = t[0] if t and t[0].isdigit() else ''
    street = [w for w in t[1:] if w not in ('st', 'ave', 'rd', 'dr', 'n', 's', 'e', 'w', 'blvd', 'ln', 'pl', 'ct', 'hwy', 'pkwy', 'ter', 'suite', 'ste', 'unit')][:2]
    return num, ' '.join(street)
def nsim(a, b):
    a, b = nn(a), nn(b)
    if not a or not b: return 0
    if a == b: return 1
    ta, tb = set(a.split()), set(b.split())
    j = len(ta & tb) / len(ta | tb)
    return max(j, difflib.SequenceMatcher(None, a, b).ratio())
off = json.load(open(sys.argv[1]))
idx = collections.defaultdict(list)
for o in off:
    n, s = addr(o.get('address')); o['_a'] = (n, s); o['_p'] = ph(o.get('phone'))
    idx[o['county']].append(o)
matches = []
for c in ['broome', 'tioga', 'jefferson']:
    M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    inv = collections.defaultdict(set)
    for i, o in enumerate(idx[c]):
        for t in set(nn(o.get('name')).split()) | set(nn(o.get('alt')).split()):
            if len(t) > 2: inv['t:' + t].add(i)
        if o['_p']: inv['p:' + o['_p']].add(i)
    dfc = {k: len(v) for k, v in inv.items()}
    for r in M:
        n, s = addr(r.get('address')); p = ph(r.get('phone')); best = None
        keys = ['t:' + t for t in set(nn(r.get('name')).split()) if len(t) > 2 and dfc.get('t:' + t, 0) < 300] + (['p:' + p] if p else [])
        ci = set()
        for k in keys: ci |= inv.get(k, set())
        cands = [idx[c][i] for i in ci]
        for o in cands:
            sim = max(nsim(r.get('name'), o.get('name')), nsim(r.get('name'), o.get('alt')))
            if sim < 0.6: continue
            how = None
            if n and s and o['_a'][0] == n and o['_a'][1] and (o['_a'][1] == s or o['_a'][1].split()[0] == s.split()[0]): how = 'name+address'
            elif p and o['_p'] == p: how = 'name+phone'
            elif sim >= 0.92 and not n and (o.get('city') or '').lower() == (r.get('town') or '').lower(): how = 'exact name+town (no street on our record)'
            if how and (not best or (sim, how != 'exact name+town (no street on our record)') > (best[0], best[1] != 'exact name+town (no street on our record)')): best = (sim, how, o)
        if best:
            o = best[2]
            matches.append({'id': r['id'], 'county': c, 'sim': round(best[0], 2), 'how': best[1], 'src': o['src'], 'src_url': o['src_url'], 'official': {k: v for k, v in o.items() if not k.startswith('_')}})
json.dump(matches, open(sys.argv[2], 'w'), ensure_ascii=False)
print(json.dumps({'matches': len(matches), 'by_src': collections.Counter(m['src'] for m in matches), 'by_how': collections.Counter(m['how'] for m in matches)}))
