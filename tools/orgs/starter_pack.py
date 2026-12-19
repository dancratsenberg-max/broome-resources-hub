"""Starter packs for org pages (Sarge, Dec 17; Dan: writers were starting from scratch).
For each organization in staging/orgs/starters/targets-*.json, gather what the Hub already has:
  - every live listing (id, name, address, phone, hours, what) from the masters
  - the watcher farm excerpt for its website (staging/orgs/starters/farm-excerpts-*.txt, pulled from D1 hub-site-watcher)
  - existing "how this place helps" lines from tools/match/helps/
Writes one markdown file per county to staging/orgs/starters/<county>-starters.md.
A writer edits this into a spec; every fact still gets checked on the org's own site before it goes on the page."""
import json, glob, re, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); os.chdir(ROOT)
def dom(u):
    m = re.match(r'(?:https?://)?(?:www\.)?([^/?#\s]+)', (u or '').lower().strip()); return m.group(1) if m else ''
T = {}
for f in sorted(glob.glob('staging/orgs/starters/targets-*.json')): T.update(json.load(open(f)))
FARM = {}
for f in sorted(glob.glob('staging/orgs/starters/farm-excerpts-*.txt')):
    for l in open(f):
        p = [x.strip() for x in l.split(' | ')]
        if len(p) >= 2: FARM[p[0]] = p
HELPS = {}
for f in glob.glob('tools/match/helps/*.json'):
    try:
        for i, h in json.load(open(f)).items(): HELPS.setdefault(i, {}).update(h)
    except Exception: pass
PAGES = {c: {os.path.basename(f)[:-5] for f in glob.glob(f'staging/orgs/{c}/spec/*.json')} for c in ['broome', 'tioga', 'jefferson']}
by = collections.defaultdict(list)
for k, v in T.items():
    c, n = k.split('|', 1); by[c].append((n, v))
for c, orgs in by.items():
    M = {r['id']: r for r in json.load(open(f'masters/{c}.json'))}
    out = [f'# Org page starter packs — {c.title()} (built {__import__("datetime").date.today()})',
           '', 'What the Hub already has for each organization. Start the page from this, check every fact on the org\'s own site, and add any program you find that has no listing.', '']
    for n, v in orgs:
        # Dec 18 fix: the Dec 17 target list matched names as substrings (RISE took every "Enterprises", WIC took
        # "Bostwick"). Keep a listing only if the org name is a whole word in its name, or it sits on a website
        # that a whole-word match uses.
        wre = re.compile(r'(?<![A-Za-z])' + re.escape(n) + r'(?![A-Za-z])', re.I)
        rs = [M[i] for i in v['ids'] if i in M and not M[i].get('pulled')]
        own = {dom(r.get('website')) for r in rs if wre.search(r.get('name') or '')} - {''}
        own -= {'search.211newyork.org', 'health.data.ny.gov', 'broomecountyny.gov', 'tiogacountyny.gov', 'jeffersoncountyny.gov',
                'tiogacountyny.com', 'facebook.com', 'nycourts.gov', 'va.gov', 'oasas.ny.gov', 'hcr.ny.gov'} if len(own) > 1 else set()
        keep = [r['id'] for r in rs if wre.search(r.get('name') or '') or dom(r.get('website')) in own]
        v = dict(v, ids=keep, n=len(keep), domains=sorted({dom(M[i].get('website')) for i in keep} - {''}))
        out += [f'## {n}', f'Listings: {v["n"]} · websites: {", ".join(v["domains"]) or "none"}', '']
        for d in v['domains']:
            p = FARM.get(d)
            if p and len(p) > 2 and p[1] != 'NONE':
                out += [f'**Farm text ({p[1]}, read {p[2]}):** {p[3] if len(p)>3 else ""} {p[4] if len(p)>4 else ""}', '', f'> {p[5] if len(p)>5 else ""}', '']
            elif p: out += [f'**Farm:** no saved text for {d} (needs a fresh fetch).', '']
        out += ['| id | name | address | phone | hours | what |', '|---|---|---|---|---|---|']
        for i in v['ids']:
            r = M.get(i)
            if not r or r.get('pulled'): continue
            cell = lambda x: str(x or '').replace('|', '/').replace('\n', ' ')[:90]
            out.append(f"| {i} | {cell(r.get('name'))} | {cell(r.get('address'))} | {cell(r.get('phone'))} | {cell(r.get('hours'))} | {cell(r.get('what') or r.get('description'))} |")
        hl = [(i, t, s) for i in v['ids'] for t, s in HELPS.get(i, {}).items()]
        if hl: out += ['', 'Existing "how this place helps" lines:'] + [f'- {i} [{t}] {s}' for i, t, s in hl[:12]]
        out.append('')
    open(f'staging/orgs/starters/{c}-starters.md', 'w').write('\n'.join(out))
    print(c, len(orgs), 'orgs')
