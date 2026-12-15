#!/usr/bin/env python3
"""Add listings that were found and checked but never reached the site (Dec 14, Dan's call via Deeds).
- Candidate Checks rows verdicted VERIFIED / VERIFIED-WITH-CORRECTIONS (own-site check) not already in a master.
- NY State registry places (health facilities, child care centers, mental health programs, food stores, DMV facilities,
  farmers markets) that matched no listing. Labeled unverified.
New subshelves are made only where 3+ listings need one; the rest go to the closest existing shelf.
Usage: add_found.py sorted_adds.json"""
import json, os, re, sys, glob, collections
DATE = '2026-12-14'
PFX = {'broome': 'P-', 'tioga': 'TI-', 'jefferson': 'JE-'}
NEW = {'healthcare--nutrition-and-dietitians': ('Nutrition & Dietitians', ['healthcare--nutrition-and-dietetics', 'healthcare--nutrition-services', 'healthcare--nutrition-and-dietitians']),
       'healthcare--surgeons-and-anesthesia': ('Surgeons & Anesthesia', ['healthcare--general-surgery', 'healthcare--plastic-surgery', 'healthcare--neurosurgery', 'healthcare--vascular-surgery', 'healthcare--surgical-care', 'healthcare--anesthesiology', 'healthcare--surgeons-and-anesthesia']),
       'healthcare--kidney-care-nephrology': ('Kidney Care (Nephrology)', ['healthcare--nephrology', 'healthcare--kidney-care-nephrology']),
       'healthcare--genetic-counseling': ('Genetic Counseling', ['healthcare--genetic-counseling']),
       'rehabilitation-and-daily-care--athletic-trainers': ('Athletic Trainers', ['rehabilitation-and-daily-care--athletic-training', 'rehabilitation-and-daily-care--athletic-trainers'])}
ALIAS = {a: k for k, (t, al) in NEW.items() for a in al}
A = json.load(open(sys.argv[1]))
def town_of(a):
    t = (a.get('town') or a.get('town_llm') or '').strip()
    if not t:
        m = re.search(r',\s*([A-Za-z .\'-]+),\s*NY', a.get('address') or '')
        t = m.group(1).strip() if m else ''
    return t.title() if t.isupper() else t
def make_shelf(c, slug, title):
    p = f'sites/{c}/sub/{slug}.html'
    if os.path.exists(p): return False
    lane = slug.split('--')[0]
    tpl = sorted(glob.glob(f'sites/{c}/sub/{lane}--*.html'), key=os.path.getsize)[0]
    s = open(tpl, encoding='utf-8').read(); old = os.path.basename(tpl)[:-5]
    oldt = re.search(r'<h1>([^<]+)</h1>', s).group(1)
    i = s.find('<section class="brh5-content"'); j = s.find('</section>', i)
    body = s[i:j]
    body = re.sub(r'<details class="lrow".*?</details>', '', body, flags=re.S)
    if '<div class="empty"' not in body: body += '<div class="empty">New shelf — listings are being added.</div>'
    s = s[:i] + body + s[j:]
    s = s.replace(old, slug).replace(f'>{oldt}<', f'>{title.replace("&", "&amp;")}<').replace(f'<title>{oldt} ·', f'<title>{title} ·').replace(f'content="{oldt}:', f'content="{title}:').replace(f'aria-label="{oldt} resources"', f'aria-label="{title} resources"')
    open(p, 'w', encoding='utf-8').write(s)
    cp = f'sites/{c}/data/catalog.json'; C = json.load(open(cp, encoding='utf-8'))
    for cat in C['categories']:
        if cat['slug'] == lane:
            if not any(t['slug'] == slug.split('--')[1] for t in cat['topics']):
                nums = [t['no'] for t in cat['topics'] if re.fullmatch(r'\d+\.\d+', str(t.get('no', '')))]
                base = cat.get('no') or (nums[0].split('.')[0] if nums else '99')
                nxt = max([int(n.split('.')[1]) for n in nums] or [0]) + 1
                cat['topics'].append({'slug': slug.split('--')[1], 'label': title, 'page': f'sub/{slug}.html', 'no': f'{base}.{nxt:02d}'})
    json.dump(C, open(cp, 'w', encoding='utf-8'), ensure_ascii=False)
    return True
st = collections.Counter(); newsh = collections.Counter()
for c in ['broome', 'tioga', 'jefferson']:
    M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    have = {r['id'] for r in M}
    cat = json.load(open(f'sites/{c}/data/catalog.json', encoding='utf-8'))
    names = {f"{x['slug']}--{t['slug']}": (x['name'], t['label']) for x in cat['categories'] for t in x['topics']}
    n = max(int(re.sub(r'\D', '', i) or 0) for i in have if i.startswith(PFX[c]) and re.fullmatch(PFX[c] + r'\d+', i))
    mine = [a for a in A if a['county'] == c]
    want = collections.Counter(ALIAS.get(a.get('new_shelf') or '', '') for a in mine)
    for a in mine:
        sh = a.get('shelf')
        ns = ALIAS.get(a.get('new_shelf') or '')
        if ns and sum(want[k] for k in [ns]) >= 1 and sum(1 for b in A if ALIAS.get(b.get('new_shelf') or '') == ns) >= 3:
            if make_shelf(c, ns, NEW[ns][0]): newsh[(c, ns)] += 1
            cat = json.load(open(f'sites/{c}/data/catalog.json', encoding='utf-8'))
            names = {f"{x['slug']}--{t['slug']}": (x['name'], t['label']) for x in cat['categories'] for t in x['topics']}
            sh = ns
        if sh not in names: st['no valid shelf (held)'] += 1; continue
        n += 1; rid = f'{PFX[c]}{n}'
        lane, sub = names[sh]
        verified = a['kind'] == 'verified'
        rec = {'id': rid, 'name': a['name'], 'county': c.title(), 'town': town_of(a), 'address': a.get('address') or '', 'phone': a.get('phone') or '',
               'website': a.get('website') or '', 'what': a.get('what') or '', 'description': a.get('what') or '', 'lane': lane, 'sub': sub, 'category': lane,
               'source': a.get('checked_url') or '', 'shelves': [sh], 'checked_url': a.get('checked_url') or '',
               'date_checked': '' if verified else DATE, 'placed_by': f'found-not-shown pass {DATE}',
               'verification': a['label'], 'added': DATE}
        if not verified: rec['official'] = {'registry': a['label'].replace('unverified — listed in ', '').replace(' registry', ''), 'listed_as': a['name'], 'match': 'new from registry (no Hub listing matched)', 'url': a.get('checked_url'), 'date': DATE}
        M.append(rec); st[f'added {c} {"verified" if verified else "registry"}'] += 1
    json.dump(M, open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(json.dumps({**st, 'new_shelves': {f'{k[0]}:{k[1]}': v for k, v in newsh.items()}}, indent=1))
