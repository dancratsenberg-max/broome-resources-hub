#!/usr/bin/env python3
"""Add Official-record facts from New York licensing files and the NY Medicaid provider list.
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

SRC = []  # (name, rows, fields)
# Appearance enhancement / barber businesses
for r in L('y3u4-jbgh'):
    SRC.append(dict(src='NYS Department of State licensing (appearance enhancement and barber businesses)',
        url='https://data.ny.gov/d/y3u4-jbgh', name=r.get('business_name') or r.get('license_holder_name'),
        alt=r.get('license_holder_name'), street=r.get('business_address_1'), town=r.get('business_city'), zip=r.get('business_zip'),
        text=f"Licensed by the NYS Department of State as {'a barber shop' if 'BARB' in (r.get('license_type') or '').upper() else 'an appearance enhancement business (hair, nails, skin or waxing)'} (license {r.get('license_number')}, expires {mdy(d10(r.get('license_expiration_date')))})"))
# Real estate brokerages: one fact per business office (brokers), not salespeople
seen = set()
for r in L('yg7h-zjbf'):
    if 'BROKER' not in (r.get('license_type') or '').upper(): continue
    key = (r.get('business_name'), r.get('business_address_1'))
    if key in seen: continue
    seen.add(key)
    SRC.append(dict(src='NYS Department of State licensing (real estate)', url='https://data.ny.gov/d/yg7h-zjbf',
        name=r.get('business_name'), street=r.get('business_address_1'), town=r.get('business_city'), zip=r.get('business_zip'),
        text=f"Real estate brokerage office licensed through the NYS Department of State; principal license holder {r.get('license_holder_name')} ({(r.get('license_type') or '').lower()}, license {r.get('license_number')})"))
# WIC vendors
for r in L('4az8-5hx6'):
    SRC.append(dict(src='NYS Department of Health WIC vendor list', url='https://health.data.ny.gov/d/4az8-5hx6',
        name=r.get('facility_name'), street=r.get('street_address'), town=r.get('city'), zip=r.get('zip'),
        text=f"Authorized WIC vendor (NYS Department of Health) — accepts WIC benefits; vendor type: {(r.get('type') or '').lower()}"))
# Mobile home parks
for r in L('d3mj-xg62'):
    SRC.append(dict(src='NYS Department of Health mobile home park inspections', url='https://health.data.ny.gov/d/d3mj-xg62',
        name=r.get('facility'), street=r.get('facility_2'), town=r.get('city'), zip=r.get('zip_code'),
        text=f"Permitted mobile home park (NYS Department of Health): {r.get('number_of_sites')} sites; last inspected {mdy(d10(r.get('last_inspected')))} with {r.get('number_critical_violations', '0')} critical violation(s)"))
# Adult care facilities
for r in L('wssx-idhx'):
    SRC.append(dict(src='NYS Department of Health adult care facility directory', url='https://health.data.ny.gov/d/wssx-idhx',
        name=r.get('facility_name'), street=r.get('address'), town=r.get('city'), zip=r.get('zip'),
        text=f"Licensed adult care facility (NYS Department of Health): {r.get('type')}, {r.get('number_of_beds')} beds, certificate {r.get('certificate_number')}"))
# FMCSA motor carriers (U.S. DOT)
OP = {'A': 'interstate', 'B': 'intrastate (hazardous materials)', 'C': 'intrastate'}
for f in L('fmcsa'):
    if f.get('phy_cnty') not in ('007', '107', '045'): continue
    bits = ['status ' + ('active' if f.get('status_code') == 'A' else 'not active')]
    if f.get('carrier_operation') in OP: bits.append(OP[f['carrier_operation']] + ' operation')
    if f.get('classdef'): bits.append('class: ' + ', '.join(x.strip().lower() for x in f['classdef'].split(';') if x.strip()))
    pu = int(f.get('power_units') or 0); dr = int(f.get('driver_inter_total') or 0) + int(f.get('total_intrastate_drivers') or 0)
    if pu: bits.append(f"{pu} power unit{'s' * (pu != 1)}")
    if dr: bits.append(f"{dr} driver{'s' * (dr != 1)}")
    y = (f.get('add_date') or '')[:4]
    if y.isdigit(): bits.append('registered since ' + y)
    SRC.append(dict(src='FMCSA motor carrier census (U.S. DOT)', url=f"https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string={f['dot_number']}",
        name=f.get('legal_name'), street=f.get('phy_street'), town=f.get('phy_city'), zip=f.get('phy_zip'),
        text=f"Registered with the U.S. DOT (FMCSA) as a motor carrier, USDOT {f['dot_number']}: " + '; '.join(bits)))
# FDIC bank branches
for b in L('fdic'):
    y = (b.get('ESTYMD') or '')[-4:]
    SRC.append(dict(src='FDIC BankFind (bank branch locations)', url=f"https://banks.data.fdic.gov/bankfind-suite/bankfind/details/{b['CERT']}",
        name=b.get('NAME'), alt=f"{b.get('NAME')} {b.get('OFFNAME') or ''}", street=b.get('ADDRESS'), town=b.get('CITY'), zip=b.get('ZIP'),
        text=f"FDIC-insured branch of {b['NAME']} (FDIC certificate {b['CERT']}): {(b.get('OFFNAME') or '').title()} office; {(b.get('SERVTYPE_DESC') or '').lower()}" + (f"; branch opened {y}" if y.isdigit() else '')))
# Medicaid enrolled providers (three counties only)
MED = [r for r in L('keti-qx5t') if (r.get('county') or '').upper() in COUNTIES]
MED_NPI = collections.defaultdict(list)
for r in MED:
    if r.get('npi'): MED_NPI[r['npi']].append(r)
    SRC.append(dict(src='NYS Medicaid enrolled provider listing', url='https://health.data.ny.gov/d/keti-qx5t',
        name=r.get('mmis_name'), street=r.get('service_address'), town=r.get('city'), zip=(r.get('zip_code') or '')[:5], med=r))

def medtext(r):
    sp = (r.get('provider_specialty') or '').lower(); pr = (r.get('profession_or_service') or '').lower()
    return f"Enrolled as a New York Medicaid provider ({pr}{'; ' + sp if sp and sp != pr else ''}), enrolled since {yr(r.get("enrollment_begin_date"))}"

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
    json.dump(M, open(f'masters/{co}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(json.dumps(stats, indent=1))
