#!/usr/bin/env python3
"""Look up health listings in the federal NPI registry (CMS NPPES API, free, no key).
Keep a match only if the name is close AND (same phone OR same ZIP OR same city), in New York.
Usage: npi.py jobs.json out.json"""
import asyncio, aiohttp, json, re, sys, difflib
API = 'https://npiregistry.cms.hhs.gov/api/'
CRED = re.compile(r',?\s*\b(md|do|dds|dmd|np|pa|pa-c|rn|lcsw|lcsw-r|lmhc|lmsw|phd|psyd|dpt|pt|ot|otr|slp|ccc-slp|od|dc|aud|faap|facs|fnp|fnp-bc|cnm|lpn|rph|pharmd|ms|ma|mph|inc|llc|pc|pllc|p\.c\.)\b\.?', re.I)
def nn(s): return re.sub(r'[^a-z0-9 ]', ' ', CRED.sub(' ', (s or '').lower())).split()
def sim(a, b):
    a, b = ' '.join(nn(a)), ' '.join(nn(b))
    return difflib.SequenceMatcher(None, a, b).ratio() if a and b else 0
def person(name):
    raw = name.split(' - ')[0].split('(')[0]
    t = [w for w in nn(raw) if len(w) > 1]
    return (t[0], t[-1]) if 2 <= len(t) <= 4 and re.search(r',\s*(md|do|dds|dmd|np|pa|lcsw|lmhc|phd|psyd|dpt|pt|od|dc|cnm|fnp|lmsw|rn)\b', name, re.I) else None
async def q(s, params):
    params = dict(params, version='2.1', state='NY', limit=20)
    for _ in range(3):
        try:
            async with s.get(API, params=params, timeout=aiohttp.ClientTimeout(total=25)) as r:
                if r.status == 200: return (await r.json()).get('results', [])
        except Exception: pass
        await asyncio.sleep(1.5)
    return []
ORG = re.compile(r'\b(center|clinic|associates|group|services|health|care|medical|dental|family|practice|hospital|pharmacy|therapy|counseling|wellness|rehab|institute|office|llp|partners|cvs|rite|walgreens)\b', re.I)
def best(j, res, strict=False):
    out = None
    for x in res:
        b = x.get('basic', {}); nm = b.get('organization_name') or f"{b.get('first_name','')} {b.get('last_name','')}"
        alts = [nm] + [o.get('organization_name', '') for o in x.get('other_names', [])]
        sc = max(sim(j['name'], a) for a in alts)
        loc = next((a for a in x.get('addresses', []) if a.get('address_purpose') == 'LOCATION'), {})
        ph = re.sub(r'\D', '', loc.get('telephone_number', ''))[-10:]
        same = (j['phone'] and ph == j['phone']) or (j['zip'] and loc.get('postal_code', '')[:5] == j['zip']) or (j['town'] and loc.get('city', '').lower() == j['town'].lower())
        if strict:
            same = (j['phone'] and ph == j['phone']) or (j['zip'] and loc.get('postal_code', '')[:5] == j['zip'])
        if sc >= (0.85 if strict else 0.72) and same and (not out or sc > out['score']):
            tx = [t.get('desc') for t in x.get('taxonomies', []) if t.get('desc')]
            prim = next((t.get('desc') for t in x.get('taxonomies', []) if t.get('primary')), tx[0] if tx else '')
            out = {'npi': x.get('number'), 'kind': x.get('enumeration_type'), 'name': nm, 'score': round(sc, 2), 'primary': prim, 'taxonomies': tx[:4],
                   'address': ', '.join(v for v in [loc.get('address_1'), loc.get('city'), (loc.get('state') or '') + ' ' + (loc.get('postal_code') or '')[:5]] if v), 'phone': loc.get('telephone_number', ''),
                   'status': b.get('status'), 'enumerated': b.get('enumeration_date'), 'updated': b.get('last_updated')}
    return out
async def main():
    jobs = json.load(open(sys.argv[1])); out = {}
    sem = asyncio.Semaphore(6)
    async with aiohttp.ClientSession(headers={'User-Agent': 'ResourceHubChecker/1.0'}) as s:
        async def one(j):
            async with sem:
                p = person(j['name']); res = []
                if not p and j.get('loose'):
                    t = [w for w in nn(j['name'].split('(')[0]) if len(w) > 1]
                    if 2 <= len(t) <= 3 and not ORG.search(j['name']):
                        res = await q(s, {'first_name': t[0], 'last_name': t[-1], 'enumeration_type': 'NPI-1'})
                        if not res: res = await q(s, {'first_name': t[-1], 'last_name': t[0], 'enumeration_type': 'NPI-1'})
                        b = best(j, res, strict=True)
                        if b: out[j['id']] = b
                        if b or res: return
                if p: res = await q(s, {'first_name': p[0], 'last_name': p[1], 'enumeration_type': 'NPI-1'})
                else:
                    base = re.split(r'\s[-–—|:(]\s?', j['name'])[0][:60]
                    res = await q(s, {'organization_name': base + '*' if len(base) > 3 else base, 'enumeration_type': 'NPI-2', **({'city': j['town']} if j['town'] else {})})
                    if not res and j['zip']: res = await q(s, {'organization_name': base + '*', 'enumeration_type': 'NPI-2', 'postal_code': j['zip']})
                b = best(j, res)
                if b: out[j['id']] = b
                await asyncio.sleep(0.15)
        await asyncio.gather(*(one(j) for j in jobs))
    json.dump(out, open(sys.argv[2], 'w')); print(json.dumps({'jobs': len(jobs), 'matched': len(out)}))
asyncio.run(main())
