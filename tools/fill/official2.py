#!/usr/bin/env python3
"""Pull public official registries for Broome, Tioga and Jefferson counties (data only).
Each source is written to OUTDIR/<name>.json; a failure in one source never stops the others.
Sources: FMCSA motor carrier census (USDOT), FDIC bank branch locations, NCES public school directory,
and New York open-data licensing files found through the Socrata catalog (appearance enhancement,
real estate, and other DOS licensing).
Usage: official2.py OUTDIR"""
import csv, io, json, os, sys, time, urllib.parse, urllib.request

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'ResourceHubChecker/1.0 (+https://broome.resourcehubs.org)'}
ZIP3 = ('136', '137', '138')
COUNTIES = {'BROOME', 'TIOGA', 'JEFFERSON'}
FIPS = {'36007': 'broome', '36107': 'tioga', '36045': 'jefferson'}
report = {}

def get(url, timeout=300):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
        except Exception as e:
            err = e; time.sleep(5 * (i + 1))
    raise err

def save(name, rows, note=''):
    json.dump(rows, open(f'{OUT}/{name}.json', 'w'))
    report[name] = {'rows': len(rows), 'note': note}

def run(name, fn):
    try: fn()
    except Exception as e: report[name] = {'error': repr(e)[:400]}

def zip_ok(z): return str(z or '')[:3] in ZIP3

# 1. FMCSA company census (motor carriers), New York, ZIPs 136-138
def fmcsa():
    rows, off = [], 0
    while True:
        q = urllib.parse.urlencode({'$where': "phy_state='NY' AND (starts_with(phy_zip,'136') OR starts_with(phy_zip,'137') OR starts_with(phy_zip,'138'))", '$limit': 50000, '$offset': off, '$order': ':id'})
        part = json.loads(get(f'https://data.transportation.gov/resource/az4n-8mr2.json?{q}'))
        rows += [r for r in part if zip_ok(r.get('phy_zip'))]
        if len(part) < 50000: break
        off += 50000
    save('fmcsa', rows, 'data.transportation.gov az4n-8mr2')
ONLY = sys.argv[2:] or ['fmcsa', 'fdic', 'nces', 'nyopen']
if 'fmcsa' in ONLY: run('fmcsa', fmcsa)

# 2. FDIC bank branch locations
def fdic():
    rows = []
    for c in ['Broome', 'Tioga', 'Jefferson']:
        q = urllib.parse.urlencode({'filters': f'STALP:NY AND COUNTY:"{c}"', 'limit': 1000,
                                    'fields': 'NAME,OFFNAME,ADDRESS,CITY,ZIP,COUNTY,SERVTYPE_DESC,ESTYMD,CERT,UNINUM,MAINOFF'})
        d = json.loads(get(f'https://api.fdic.gov/banks/locations?{q}'))
        rows += [x['data'] for x in d.get('data', [])]
    save('fdic', rows, 'api.fdic.gov/banks/locations')
if 'fdic' in ONLY: run('fdic', fdic)

# 3. NCES public school directory (via the Urban Institute Education Data API, which republishes NCES CCD)
def nces():
    rows = []
    for yr in (2023, 2022, 2021):
        url = f'https://educationdata.urban.org/api/v1/schools/ccd/directory/{yr}/?fips=36'
        while url:
            d = json.loads(get(url)); url = d.get('next')
            rows += [r for r in d.get('results', []) if str(r.get('county_code', ''))[:5] in FIPS]
        if rows: save('nces', rows, f'NCES CCD {yr}'); return
    save('nces', rows, 'none')
if 'nces' in ONLY: run('nces', nces)

# 4. data.ny.gov licensing files, found through the Socrata catalog
def nyopen():
    found = {}
    QS = os.environ.get('NYQ', '').split('|') if os.environ.get('NYQ') else ['appearance enhancement', 'real estate brokers', 'licensed businesses department of state',
              'barber', 'home inspectors', 'security guard companies', 'adult care facilities', 'nursing homes',
              'pharmacies', 'child care regulated programs', 'libraries public', 'farmers markets', 'veterinary']
    for q in QS:
        try:
            d = json.loads(get('https://api.us.socrata.com/api/catalog/v1?' + urllib.parse.urlencode(
                {'domains': 'data.ny.gov,health.data.ny.gov', 'q': q, 'only': 'datasets', 'limit': 6})))
        except Exception as e:
            report.setdefault('catalog_errors', []).append(f'{q}: {e!r}'[:200]); continue
        for r in d.get('results', []):
            res = r['resource']; dom = r['metadata']['domain']
            found[res['id']] = {'id': res['id'], 'domain': dom, 'name': res['name'], 'query': q,
                                'columns': res.get('columns_field_name', []), 'updated': res.get('data_updated_at')}
    json.dump(list(found.values()), open(f'{OUT}/catalog.json', 'w'))
    report['catalog'] = {'datasets': len(found)}
    for ds in found.values():
        cols = [c.lower() for c in ds['columns']]
        zc = next((c for c in ds['columns'] if 'zip' in c.lower()), None)
        cc = next((c for c in ds['columns'] if c.lower() in ('county', 'business_county', 'county_name', 'facility_county', 'program_county')), None)
        if not (zc or cc): continue
        rows, off = [], 0
        conds = []
        if cc: conds.append(f"upper({cc}) in ('BROOME','TIOGA','JEFFERSON','BROOME COUNTY','TIOGA COUNTY','JEFFERSON COUNTY')")
        if zc: conds.append(f"starts_with({zc},'136') OR starts_with({zc},'137') OR starts_with({zc},'138')")
        where = ' OR '.join(f'({c})' for c in conds)
        try:
            while off < 2_000_000:
                q = urllib.parse.urlencode({'$where': where, '$limit': 50000, '$offset': off, '$order': ':id'})
                part = json.loads(get(f"https://{ds['domain']}/resource/{ds['id']}.json?{q}"))
                for r in part:
                    if (cc and str(r.get(cc, '')).upper().replace(' COUNTY', '') in COUNTIES) or (zc and zip_ok(r.get(zc))):
                        rows.append(r)
                if len(part) < 50000: break
                off += 50000
            save(f"ny_{ds['id']}", rows, f"{ds['domain']} {ds['name']}")
        except Exception as e:
            report[f"ny_{ds['id']}"] = {'error': repr(e)[:300], 'name': ds['name']}
if 'nyopen' in ONLY or 'nyopen2' in ONLY: run('nyopen', nyopen)

json.dump(report, open(f'{OUT}/report.json', 'w'), indent=1)
print(json.dumps(report, indent=1))
