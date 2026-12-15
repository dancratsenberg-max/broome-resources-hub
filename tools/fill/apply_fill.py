#!/usr/bin/env python3
"""Apply the org-website deep fill to the masters (master wins; the org's own site is the check).
- Fills overview / services / who / how-to-get-in from the org's own site (only when the page is about this place).
- Fills EMPTY hours and address from the site. Never overwrites a phone.
- Where the site disagrees with the master (hours, address, phone), or says the place closed, or the
  website is dead, the row goes to a labeled list for Sally instead of being changed blind.
Usage: python3 tools/fill/apply_fill.py fill.json webtext.jsonl out_audit.csv"""
import csv, json, re, sys
fill = {x['id']: x for x in json.load(open(sys.argv[1]))}
web = {}
for l in open(sys.argv[2]):
    r = json.loads(l); web[r['url']] = r
def d(p): return re.sub(r'\D', '', str(p or ''))[-10:]
def n(s): return re.sub(r'[^a-z0-9]', '', str(s or '').lower())
def norm(u):
    u = (u or '').strip().split(' ')[0]
    return u if u.startswith('http') else 'https://' + u.lstrip('/') if u else ''
audit = []; st = {'filled': 0, 'hours_filled': 0, 'address_filled': 0}
for c in ['broome', 'tioga', 'jefferson']:
    M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    for r in M:
        w = web.get(norm(r.get('website')))
        if w and not w['pages'] and (str(w['status']) == '404' or str(w['status']).startswith('ERR')):
            audit.append([c.upper(), r['id'], r.get('name'), 'website', 'dead website', r.get('website'), str(w['status']), ''])
        x = fill.get(r['id'])
        if not x or not x.get('about_this'): continue
        if x.get('closed'):
            audit.append([c.upper(), r['id'], r.get('name'), 'status', 'org site says closed', '', 'closed', x.get('url')]); continue
        if x.get('overview'): r['overview'] = x['overview'].strip()
        if x.get('services'): r['services'] = [s for s in x['services'] if s][:8]
        if x.get('who') and not r.get('who'): r['who'] = x['who']
        if x.get('how') and not r.get('apply'): r['apply'] = x['how']
        if x.get('hours'):
            if not r.get('hours'): r['hours'] = x['hours']; st['hours_filled'] += 1
            elif n(x['hours'])[:40] != n(r['hours'])[:40]:
                audit.append([c.upper(), r['id'], r.get('name'), 'hours', 'org site differs', r['hours'], x['hours'], x.get('url')])
        if x.get('address'):
            if not r.get('address'): r['address'] = x['address']; st['address_filled'] += 1
            elif n(x['address'])[:12] != n(r['address'])[:12]:
                audit.append([c.upper(), r['id'], r.get('name'), 'address', 'org site differs', r['address'], x['address'], x.get('url')])
        if x.get('phone') and r.get('phone') and d(x['phone']) and d(x['phone']) not in d(r['phone']) and d(x['phone']) not in re.sub(r'\D', '', r['phone']):
            audit.append([c.upper(), r['id'], r.get('name'), 'phone', 'org site shows a different number', r['phone'], x['phone'], x.get('url')])
        r['checked_url'] = x.get('url'); r['date_checked'] = __import__('datetime').date.today().isoformat(); r['fill_note'] = 'detail read from the org\'s own site'
        st['filled'] += 1
    json.dump(M, open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
with open(sys.argv[3], 'w', newline='', encoding='utf-8') as f:
    wr = csv.writer(f); wr.writerow(['label', 'county', 'record_id', 'name', 'field', 'finding', 'master_value', 'org_site_value', 'org_page'])
    for a in audit: wr.writerow([f'{a[0]} | listings-audit | {a[1]} | unverified | Sally | open'] + a)
st['audit_rows'] = len(audit); print(json.dumps(st))
