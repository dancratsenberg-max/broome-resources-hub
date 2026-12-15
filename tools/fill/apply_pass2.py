#!/usr/bin/env python3
"""Pass 2 (Dec 14 night): own pages, dead sites, NYS registry matches. Master wins; nothing the master says is overwritten
except a dead website swapped for the same organization's working address (old one kept in website_was).
Usage: apply_pass2.py fill2.json pages.jsonl matches.json audit_out.csv"""
import csv, json, re, sys
from urllib.parse import urlparse
DATE = '2026-12-14'
REG = {'health_facility': 'NYS Department of Health facility list', 'child_care': 'NYS OCFS child care registry',
       'mental_health': 'NYS Office of Mental Health program directory', 'dmv': 'NYS DMV licensed facilities list',
       'food_store': 'NYS Agriculture & Markets retail food store licenses', 'liquor': 'NYS Liquor Authority active licenses',
       'farmers_market': 'NYS farmers market list', 'food_service': 'NYS Department of Health food service permits'}
fill2 = {x['id']: x for x in json.load(open(sys.argv[1]))}
deadrows = {}
for l in open(sys.argv[2]):
    r = json.loads(l)
    if r['kind'] == 'dead': deadrows[r['id']] = r
matches = {m['id']: m for m in json.load(open(sys.argv[3]))}
def d10(p): d = re.sub(r'\D', '', p or ''); return d[-10:] if len(d) >= 10 else ''
audit = []; st = dict(own_page=0, dead_fixed=0, dead_marked=0, registry=0, filled_phone=0, filled_addr=0, hid_street=0)
def put(r, x, c):
    if x.get('overview'): r['overview'] = x['overview'].strip()
    if x.get('services'): r['services'] = [s for s in x['services'] if s][:8]
    for src, dst in (('who', 'who'), ('how', 'apply'), ('hours', 'hours'), ('address', 'address')):
        if x.get(src) and not r.get(dst): r[dst] = x[src]
    if x.get('phone') and r.get('phone') and d10(x['phone']) and d10(x['phone']) != d10(r['phone']):
        audit.append([c, r['id'], r.get('name'), 'phone', 'own page shows a different number', r['phone'], x['phone'], x['url']])
    if x.get('closed'): audit.append([c, r['id'], r.get('name'), 'status', 'own page says closed', '', 'closed', x['url']])
    r['checked_url'] = x['url']; r['date_checked'] = DATE
for c in ['broome', 'tioga', 'jefferson']:
    C = c.upper(); M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    for r in M:
        x = fill2.get(r['id'])
        if x and x['kind'] == 'parent' and x.get('about_this'):
            r['website_parent'] = r.get('website'); r['website'] = x['url']; put(r, x, C); st['own_page'] += 1
        dr = deadrows.get(r['id'])
        if dr:
            same = x and urlparse(dr['tried'][0]).netloc.replace('www.', '') == urlparse(x['url']).netloc.replace('www.', '')
            if x and not x.get('parked') and (same or x.get('about_this')):
                r['website_was'] = r.get('website'); r['website'] = x['url']; r.pop('website_status', None); st['dead_fixed'] += 1
                if x.get('about_this'): put(r, x, C)
            else:
                r['website_status'] = f'did not load when checked {DATE}'; st['dead_marked'] += 1
        m = matches.get(r['id'])
        if m:
            o = m['official']; st['registry'] += 1
            r['official'] = {'registry': REG[m['src']], 'listed_as': o.get('name'), 'match': m['how'], 'url': m['src_url'], 'date': DATE}
            if m['src'] == 'child_care':
                if o.get('status') not in ('License', 'Registration'):
                    audit.append([C, r['id'], r.get('name'), 'status', f"OCFS registry status: {o.get('status')}", '', o.get('status'), m['src_url']])
                if o.get('type') in ('FDC', 'GFDC') and (r.get('address') or '')[:1].isdigit():
                    r['hide_street'] = True; st['hid_street'] += 1
            elif o.get('address') and not r.get('address'):
                r['address'] = ', '.join(v for v in [o['address'].title(), (o.get('city') or '').title(), 'NY ' + (o.get('zip') or '')] if v).strip(); st['filled_addr'] += 1
            if o.get('phone') and not r.get('phone'): r['phone'] = o['phone']; st['filled_phone'] += 1
            elif d10(o.get('phone')) and d10(r.get('phone')) and d10(o['phone']) != d10(r['phone']):
                audit.append([C, r['id'], r.get('name'), 'phone', 'state registry shows a different number', r['phone'], o['phone'], m['src_url']])
            if m['src'] == 'farmers_market':
                if o.get('hours') and not r.get('hours'): r['hours'] = o['hours']
                if o.get('website') and not r.get('website'): r['website'] = o['website']
            r['date_checked'] = DATE
    json.dump(M, open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
with open(sys.argv[4], 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['label', 'county', 'record_id', 'name', 'field', 'finding', 'master_value', 'source_value', 'source'])
    for a in audit: w.writerow([f'{a[0]} | listings-audit | {a[1]} | unverified | Sally | open'] + a)
st['audit_rows'] = len(audit); print(json.dumps(st))
