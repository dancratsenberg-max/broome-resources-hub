#!/usr/bin/env python3
"""Take desk/worker notes off public cards (SQ-G1 follow-through, Dec 14).
Input: a JSON map {id: cleaned_text or "HIDE"}. For each county tree it rewrites the card text
in listings.json, the search index and every static page card (<details id="r-<id>">), and
removes HIDE cards from the site (the master row is untouched; the desk decides).
Usage: python3 tools/clean_card_notes.py <map.json> sites/broome [sites/tioga ...]"""
import html, json, os, re, sys
M = json.load(open(sys.argv[1]))
stats = {}
for root in sys.argv[2:]:
    c = os.path.basename(root.rstrip('/')); s = {'listings': 0, 'hidden': 0, 'index': 0, 'cards': 0, 'cards_removed': 0, 'other_json': 0}
    lp = f'{root}/data/{c}/listings.json'; L = json.load(open(lp, encoding='utf-8')); out = []
    for r in L:
        t = M.get(r['id'])
        if t == 'HIDE': s['hidden'] += 1; continue
        if t: r['description'] = t; r['what'] = t; s['listings'] += 1
        out.append(r)
    json.dump(out, open(lp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    ip = f'{root}/phase20-search-index.json'
    if os.path.exists(ip):
        I = json.load(open(ip, encoding='utf-8')); o = []
        for r in I:
            t = M.get(r.get('id'))
            if t == 'HIDE': continue
            if t: r['text'] = t; s['index'] += 1
            o.append(r)
        json.dump(o, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    hide = {k for k, v in M.items() if v == 'HIDE'}
    for name in ('data/search-contacts.json', f'data/{c}/card-links.json'):
        p = f'{root}/{name}'
        if not os.path.exists(p): continue
        d = json.load(open(p, encoding='utf-8'))
        if isinstance(d, dict):
            n = len(d); d = {k: v for k, v in d.items() if k not in hide}; s['other_json'] += n - len(d)
            json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    ids = '|'.join(re.escape(k) for k in M)
    blk = re.compile(r'<details class="lrow" id="r-(' + ids + r')"[^>]*>.*?</details>', re.S)
    for dp, _, fs in os.walk(root):
        for f in fs:
            if not f.endswith('.html'): continue
            p = os.path.join(dp, f); h = open(p, encoding='utf-8').read()
            if 'id="r-' not in h: continue
            def fix(m):
                i = m.group(1); t = M[i]
                if t == 'HIDE': s['cards_removed'] += 1; return ''
                b = m.group(0); j = b.find('<div class="lrowbody"><p>')
                if j < 0: return b
                k = b.find('</p>', j)
                s['cards'] += 1
                return b[:j] + '<div class="lrowbody"><p>' + html.escape(t) + b[k:]
            h2 = blk.sub(fix, h)
            if h2 != h: open(p, 'w', encoding='utf-8').write(h2)
    stats[c] = s
print(json.dumps(stats))
