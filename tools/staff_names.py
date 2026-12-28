"""Find staff/private names in card text (Dec 28). Looks only at descriptive fields, never a card's own name/title,
and only at a role word next to a capitalized First Last (so business names like 'United Country Tom Mullen' are skipped).
Usage: python3 tools/staff_names.py [--csv reports/staff_names.csv]"""
import json, re, sys, csv
ROLE = r"(?:Executive Director|Director|Coordinator|Manager|Supervisor|Administrator|Commissioner|Superintendent|Principal|Pastor|Rev\.|Reverend|Father|Chief|President|CEO|Chair(?:person)?|Case Manager|Advocate|Clerk|Historian|Sheriff|Captain|Officer)"
NAME = r"[A-Z][a-z]+(?:\s[A-Z]\.)?\s[A-Z][a-zA-Z'\-]+"
PAT = re.compile(rf"\b{ROLE}\s*[:\-–—]?\s*({NAME})\b|\b({NAME}),\s*{ROLE}\b")
FIELDS = ('description', 'what', 'who', 'overview', 'apply', 'how', 'hours', 'services', 'cost')
NOT_PERSON = re.compile(r"(?i)county|city|town|village|state|new york|department|office|center|services|program|church|hospital|school|university|college|health|united|street|avenue|road")
SKIP = {'P-1064','TI-S0003','P-21320','JE-2361','JE-0089','JE-3966','JE-7825','JE-7108'}  # reviewed Dec 28: not people, or the owner is the business
rows = []
for c in ('broome', 'tioga', 'jefferson'):
    D = json.load(open(f'masters/{c}.json')); R = D if isinstance(D, list) else D['records']
    for r in R:
        if r.get('pulled') or r.get('merged_into') or r['id'] in SKIP: continue
        for k in FIELDS:
            v = r.get(k)
            if not isinstance(v, str): continue
            for m in PAT.finditer(v):
                nm = m.group(1) or m.group(2)
                if NOT_PERSON.search(nm): continue
                last = nm.split()[-1].lower()
                if last in (r.get('name') or '').lower() or last in (r.get('title') or '').lower(): continue  # the person is the business (sole proprietor), not staff
                rows.append([c, r['id'], r.get('name', '')[:60], k, nm, v[max(0, m.start() - 40):m.end() + 20].replace('\n', ' ')])
if '--csv' in sys.argv:
    with open(sys.argv[sys.argv.index('--csv') + 1], 'w', newline='') as f:
        csv.writer(f).writerows([['county', 'id', 'card', 'field', 'name', 'context']] + rows)
import collections
print('hits', len(rows), dict(collections.Counter(r[0] for r in rows)), 'cards', len({(r[0], r[1]) for r in rows}))
for r in rows[:25]: print(r[0], r[1], r[3], '|', r[4], '|', r[5][:110])
