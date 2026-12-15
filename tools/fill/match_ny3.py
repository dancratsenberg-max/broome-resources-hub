#!/usr/bin/env python3
"""Round 3 NY registries: Ag&Markets retail food stores, SLA licenses, DMV facilities, DOH temporary residences and food service inspections, cemetery corporations, fire departments.
Matches: close name + same street number and street word, or near-identical name + same town,
or (Medicaid) the same NPI number already on the listing. Candidates are indexed by street number
and by name word so the match stays fast.
Usage: match_ny2.py DIR   (DIR holds the <dataset-id>.json files)"""
import json, sys, re, collections
exec(open('tools/fill/match_official.py').read().split("off = json.load")[0])
DIR = sys.argv[1]; D = '2026-12-15'
COUNTIES = {'BROOME': 'broome', 'TIOGA': 'tioga', 'JEFFERSON': 'jefferson'}
def L(i): return json.load(open(f'{DIR}/{i}.json'))
def d10(s): return (s or '')[:10]
def yr(s): return (s or '')[:4]
def mdy(s):
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)', s or '')
    return f'{int(m.group(2))}/{int(m.group(3))}/{m.group(1)}' if m else s

SRC = []
CO3 = {'BROOME','TIOGA','JEFFERSON'}
def T(s): return (s or '').title()
for r in L('9a8c-vfzj'):
    if (r.get('county') or '').upper() not in CO3: continue
    SRC.append(dict(src='NYS Agriculture & Markets retail food store licenses', url='https://data.ny.gov/d/9a8c-vfzj',
        name=r.get('dba_name') or r.get('entity_name'), alt=r.get('entity_name'), street=f"{r.get('street_number') or ''} {(r.get('street_name') or '').replace('#','')}", town=r.get('city'), zip=r.get('zip_code'),
        text=f"Licensed by NYS Agriculture & Markets as a retail food store (license {r.get('license_number')}; operator {T(r.get('entity_name'))})"))
for r in L('9s3h-dpkz'):
    if (r.get('premisescounty') or '').upper() not in CO3: continue
    SRC.append(dict(src='NYS Liquor Authority active licenses', url='https://data.ny.gov/d/9s3h-dpkz',
        name=r.get('legalname'), street=r.get('actualaddressofpremises'), town=r.get('city'), zip=r.get('zipcode'),
        text=f"Holds an active NYS Liquor Authority license: {(r.get('description') or '').lower()} (license {r.get('licensepermitid')}, expires {mdy(d10(r.get('expirationdate')))})"))
DMVT = {'RS': 'registered motor vehicle repair shop', 'ISP': 'NYS motor vehicle inspection station', 'DLN': 'registered new-vehicle dealer', 'DLU': 'registered used-vehicle dealer'}
for r in L('nhjr-rpi2'):
    if (r.get('facility_county') or '') not in ('BROO','TIOG','JEFF') or r.get('business_type') not in DMVT: continue
    SRC.append(dict(src='NYS DMV licensed facilities', url='https://data.ny.gov/d/nhjr-rpi2',
        name=r.get('facility_name'), street=r.get('facility_street'), town=r.get('facility_city'), zip=r.get('facility_zip_code'),
        text=f"Registered with NYS DMV as a {DMVT[r['business_type']]} (facility {r.get('facility')}, original registration {r.get('origional_issuance_date')})"))
for r in L('jcb4-hcyb'):
    SRC.append(dict(src='NYS Department of Health temporary residence inspections', url='https://health.data.ny.gov/d/jcb4-hcyb',
        name=r.get('facility'), street=r.get('facility_address'), town=r.get('city'), zip=r.get('zip_code'),
        text=f"Permitted temporary residence (hotel, motel or campground) inspected by {r.get('local_health_department')}; last inspected {mdy(d10(r.get('last_inspected')))} with {r.get('number_critical_violations','0')} critical violation(s)"))
for r in L('cnih-y5dw'):
    SRC.append(dict(src='NYS Department of Health food service inspections', url='https://health.data.ny.gov/d/cnih-y5dw',
        name=r.get('operation_name') or r.get('facility'), alt=r.get('facility'), street=r.get('facility_address'), town=r.get('city'), zip=r.get('zip_code'),
        text=f"Holds a food service permit from {r.get('local_health_department')}; last inspected {mdy(d10(r.get('date')))} with {r.get('total_critical_violations','0')} critical violation(s) (permit expires {mdy(d10(r.get('permit_expiration_date')))})"))
# name-only registries (no street address): cemeteries and fire departments, matched by near-identical name in the same county
NAMEONLY = []
for r in L('5wzh-jq4n'):
    if (r.get('county') or '').upper() in CO3:
        NAMEONLY.append(dict(src='NYS Division of Cemeteries — public cemetery corporations', url='https://data.ny.gov/d/5wzh-jq4n', co=r['county'].lower(), name=r.get('cemetery_name'),
            text=f"Registered public cemetery corporation with the NYS Division of Cemeteries (ID {r.get('cemid')}, status {(r.get('status') or '').lower()}" + (f", active since {yr(r.get('activesince'))}" if r.get('activesince') else '') + ")"))
for r in L('qfsu-zcpv'):
    if (r.get('countyname') or '').upper() in CO3:
        ph = re.sub(r'\D','',r.get('phone_number') or '')
        NAMEONLY.append(dict(src='NYS Fire Department Directory (Office of Fire Prevention and Control)', url='https://data.ny.gov/d/qfsu-zcpv', co=r['countyname'].lower(), name=r.get('fire_department_name'), town=r.get('city'),
            text=f"Listed in the NYS Fire Department Directory (FDID {r.get('fdid_code')})" + (f"; directory phone {ph[:3]}-{ph[3:6]}-{ph[6:]}" if len(ph)==10 else '')))
MED_NPI = {}
by_num = collections.defaultdict(list); by_word = collections.defaultdict(list)
for s in SRC:
    n, st = addr(s.get('street'))
    if n: by_num[n].append(s)
    for w in set(re.sub(r'[^a-z0-9 ]', ' ', (s.get('name') or '').lower()).split()):
        if len(w) > 3: by_word[w].append(s)

def add(r, s, text):
    o = r.get('official')
    if not o:
        o = {'registry': s['src'], 'listed_as': s.get('name'), 'match': 'name + street address', 'url': s['url'], 'date': D, 'facts': []}
        r['official'] = o
    o.setdefault('facts', [])
    text = text.rstrip('.') + f" (listed as “{s.get('name')}”)."
    if any((x if isinstance(x, str) else x.get('text', '')).split(' (listed as')[0] == text.split(' (listed as')[0] for x in o['facts']): return False
    o['facts'].append({'text': text, 'source': s['src'], 'url': s['url'], 'date': D}); return True

stats = collections.Counter()
for co in ['broome', 'tioga', 'jefferson']:
    M = json.load(open(f'masters/{co}.json', encoding='utf-8'))
    for r in M:
        if r.get('pulled'): continue
        done_src = set()
        # Medicaid by NPI already on the listing
        npis = set(re.findall(r'NPI (\d{10})', json.dumps(r.get('official') or {})))
        for npi in npis:
            for m in MED_NPI.get(npi, [])[:1]:
                s = dict(src='NYS Medicaid enrolled provider listing', url='https://health.data.ny.gov/d/keti-qx5t', name=m.get('mmis_name'))
                if add(r, s, medtext(m)): stats[co + ':medicaid(npi)'] += 1
                done_src.add(s['src'])
        n, st = addr(r.get('address'))
        cands = {id(s): s for s in by_num.get(n, [])} if n else {}
        for w in set(re.sub(r'[^a-z0-9 ]', ' ', (r.get('name') or '').lower()).split()):
            if len(w) > 3 and len(by_word.get(w, [])) < 400:
                for s in by_word[w]: cands[id(s)] = s
        best = {}
        for s in cands.values():
            if s['src'] in done_src: continue
            sim = max(nsim(r.get('name'), s.get('name')), nsim(r.get('name'), s.get('alt')) if s.get('alt') else 0)
            if sim < 0.75: continue
            sn, ss = addr(s.get('street'))
            ok = (n and sn == n and ss and st and ss.split()[0] == st.split()[0]) or (sim >= 0.95 and (s.get('town') or '').lower() == (r.get('town') or '').lower())
            if ok and (s['src'] not in best or sim > best[s['src']][0]): best[s['src']] = (sim, s)
        for src, (sim, s) in best.items():
            text = medtext(s['med']) if s.get('med') else s['text']
            if add(r, s, text): stats[co + ':' + src] += 1
    for r in M:
        if r.get('pulled'): continue
        for s in NAMEONLY:
            if s['co'] != co: continue
            if nsim(r.get('name'), s.get('name')) >= 0.92 and (not s.get('town') or not r.get('town') or True):
                if add(r, s, s['text']): stats[co + ':' + s['src']] += 1
    json.dump(M, open(f'masters/{co}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(json.dumps(stats, indent=1))
