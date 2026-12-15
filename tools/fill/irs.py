#!/usr/bin/env python3
"""Match listings to the IRS Exempt Organizations Business Master File for New York (free public file).
Keep a match only if the name is very close AND (same ZIP or same city). Records EIN, exemption type, activity group.
Usage: irs.py jobs.json out.json"""
import csv, io, json, re, sys, urllib.request, difflib, collections
NTEE = {'A':'Arts, culture and humanities','B':'Education','C':'Environment','D':'Animal-related','E':'Health care','F':'Mental health and crisis intervention','G':'Diseases and medical disciplines','H':'Medical research','I':'Crime and legal-related','J':'Employment','K':'Food, agriculture and nutrition','L':'Housing and shelter','M':'Public safety and disaster preparedness','N':'Recreation and sports','O':'Youth development','P':'Human services','Q':'International affairs','R':'Civil rights and advocacy','S':'Community improvement','T':'Philanthropy and grantmaking','U':'Science and technology','V':'Social science','W':'Public and societal benefit','X':'Religion-related','Y':'Mutual and membership benefit','Z':'Unknown'}
SUB = {'03':'501(c)(3) charity or religious organization','04':'501(c)(4) social welfare organization','05':'501(c)(5) labor or agricultural organization','06':'501(c)(6) business league','07':'501(c)(7) social or recreation club','08':'501(c)(8) fraternal beneficiary society','10':'501(c)(10) fraternal society','13':'501(c)(13) cemetery company','19':'501(c)(19) veterans organization'}
STOP = set('the of and inc incorporated corp co ltd llc association assn church ny new york county'.split())
def nn(s): return ' '.join(w for w in re.sub(r'[^a-z0-9 ]', ' ', (s or '').lower()).split() if w not in STOP)
jobs = json.load(open(sys.argv[1]))
raw = urllib.request.urlopen(urllib.request.Request('https://www.irs.gov/pub/irs-soi/eo_ny.csv', headers={'User-Agent': 'ResourceHubChecker/1.0'}), timeout=300).read().decode('latin-1')
zips = {j['zip'] for j in jobs if j['zip']}; towns = {j['town'].upper() for j in jobs if j['town']}
rows = [r for r in csv.DictReader(io.StringIO(raw)) if r.get('ZIP', '')[:5] in zips or r.get('CITY', '').upper() in towns]
idx = collections.defaultdict(list)
for r in rows:
    for w in set(nn(r['NAME']).split()):
        if len(w) > 2: idx[w].append(r)
out = {}
for j in jobs:
    n = nn(j['name'])
    if not n: continue
    cand = {id(r): r for w in set(n.split()) if len(w) > 2 and len(idx.get(w, [])) < 500 for r in idx.get(w, [])}.values()
    best = None
    for r in cand:
        sc = difflib.SequenceMatcher(None, n, nn(r['NAME'])).ratio()
        same = (j['zip'] and r['ZIP'][:5] == j['zip']) or (j['town'] and r['CITY'].upper() == j['town'].upper())
        if sc >= 0.86 and same and (not best or sc > best[0]): best = (sc, r)
    if best:
        r = best[1]; nt = (r.get('NTEE_CD') or '').strip()
        out[j['id']] = {'ein': r['EIN'], 'name': r['NAME'], 'score': round(best[0], 2), 'subsection': SUB.get(r.get('SUBSECTION', '').zfill(2), f"501(c)({int(r['SUBSECTION'])})" if r.get('SUBSECTION', '').isdigit() else ''),
                        'ntee': nt, 'activity': NTEE.get(nt[:1], '') if nt else '', 'ruling': r.get('RULING', ''), 'city': r.get('CITY', '').title()}
json.dump(out, open(sys.argv[2], 'w')); print(json.dumps({'jobs': len(jobs), 'irs_rows_in_area': len(rows), 'matched': len(out)}))
