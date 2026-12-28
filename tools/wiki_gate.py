#!/usr/bin/env python3
"""Wiki depth gate (Sarge, Dec 28 2026; Dan's Dec 18 standard + crew standard "FULL / STARTER / UNRESOLVED").
Grades every org/wiki page spec against what a resident needs, so thin pages can't count as done.

  python3 tools/wiki_gate.py                 grade all three counties -> reports/wiki_gate_<county>.csv + summary
  python3 tools/wiki_gate.py --spec DIR      grade one folder of specs (a worker batch before it loads)

Checks (each one a named gap when it fails):
  action    a clickable outside link in the page body (lead/sections/programs/help/what_to_bring), not only in sources
  steps     a how-to-start / step section (start, how, do, get, ready, apply, steps)
  bring     what to bring / expect (what_to_bring field or a bring/ready/expect section)
  fallback  "what if this doesn't work?" (a stuck/else/fallback/if-not section, or an "if ... doesn't" line)
  situations at least one link to a /situations/ guide
  named     every listing_id's place is named in the body (group pages must give each member its own line)
  cited     every body line carries a [sN] source mark that points at a real source
  sources   at least one source with a URL
Grade: FULL when every check passes; STARTER when the page has real cited content but gaps; UNRESOLVED when it has
no sources or no body. Word count is never a test. Safety fences (crisis numbers, crew names) stay in publish_orgs.py."""
import csv, glob, json, os, re, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
LINK = re.compile(r'\]\((https?://[^)\s]+)\)|(?<![\(\w])https?://[^\s)\]"]+')
SIT = re.compile(r'/situations/')
CITE = re.compile(r'\[s(\d+)\]')
STEP_IDS = {'start', 'how', 'do', 'get', 'ready', 'apply', 'steps', 'first'}
BRING_IDS = {'bring', 'ready', 'expect', 'know'}
FALL_IDS = {'stuck', 'else', 'fallback', 'ifnot', 'backup', 'appeal', 'alternatives', 'more'}
FALL_TXT = re.compile(r"(?i)\bif (?:no ?one|nobody|they (?:say no|don't|won't|deny|turn)|you(?:'re| are) (?:denied|turned|refused|waitlisted|told no)|it (?:doesn't|does not) work|that (?:doesn't|does not) work)|\bappeal\b|\bfair hearing\b|\bwaitlist")
STOP = {'the', 'of', 'and', 'inc', 'llc', 'pllc', 'co', 'corp', 'company', 'center', 'services', 'service', 'ny', 'new', 'york',
        'county', 'broome', 'tioga', 'jefferson', 'a', 'at', 'in', 'for', 'dba', 'church', 'binghamton', 'watertown', 'owego'}

def words(n):
    return [w for w in re.findall(r"[a-z0-9']+", (n or '').lower()) if w not in STOP and len(w) > 2]

def body_items(s):
    out = [s.get('lead', '')]
    for sec in s.get('sections') or []:
        out += [x for x in sec.get('items', []) if isinstance(x, str)]
    for p in s.get('programs') or []:
        if isinstance(p, dict):
            out += [str(v) for v in p.values() if isinstance(v, str)]
    for k in ('help', 'what_to_bring', 'call_ahead'):
        v = s.get(k)
        if isinstance(v, list):
            out += [x if isinstance(x, str) else json.dumps(x) for x in v]
        elif isinstance(v, str):
            out.append(v)
    return [x for x in out if x]

def grade(s, masters):
    items = body_items(s)
    body = '\n'.join(items)
    sec_ids = {sec.get('id', '') for sec in s.get('sections') or []}
    srcs = [x for x in s.get('sources') or [] if isinstance(x, dict) and x.get('url')]
    gaps = []
    if not LINK.search(body):
        gaps.append('action')
    if not (sec_ids & STEP_IDS):
        gaps.append('steps')
    if not (s.get('what_to_bring') or sec_ids & BRING_IDS):
        gaps.append('bring')
    if not (sec_ids & FALL_IDS or FALL_TXT.search(body)):
        gaps.append('fallback')
    sit_txt = body + json.dumps(s.get('situations') or [])
    if not SIT.search(sit_txt):
        gaps.append('situations')
    low = body.lower()
    ids = list(dict.fromkeys((s.get('listing_ids') or []) + (s.get('own_ids') or [])))
    unnamed = []
    for i in ids:
        w = words(masters.get(i, {}).get('name'))
        if w and not any(x in low for x in w[:3]):
            unnamed.append(i)
    if unnamed:
        gaps.append(f'named({len(unnamed)}/{len(ids)})')
    skip = set(s.get('help') or []) | {x for sec in s.get('sections') or [] if sec.get('id') in ('situations', 'see', 'related') for x in sec.get('items', [])}
    if isinstance(s.get('call_ahead'), str): skip.add(s['call_ahead'])
    lines = [x for x in items[1:] if len(x) > 25 and x not in skip]   # trigger phrases, situation links and the call-ahead line need no [sN]
    uncited = [x for x in lines if not CITE.search(x)]
    bad = {int(n) for n in CITE.findall(body) if int(n) > len(s.get('sources') or [])}
    if uncited or bad:
        gaps.append(f'cited({len(uncited)} uncited{", bad refs" if bad else ""})')
    if not srcs:
        gaps.append('sources')
    if not srcs or len(items) <= 1:
        g = 'UNRESOLVED'
    elif gaps:
        g = 'STARTER'
    else:
        g = 'FULL'
    return g, gaps, unnamed, len(ids)

def masters_for(c):
    D = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    return {r['id']: r for r in (D if isinstance(D, list) else D['records'])}

def run(c, specdir, out=None):
    M = masters_for(c)
    rows = []
    for f in sorted(glob.glob(os.path.join(specdir, '*.json'))):
        s = json.load(open(f, encoding='utf-8'))
        g, gaps, unnamed, n = grade(s, M)
        rows.append([c, os.path.basename(f)[:-5], s.get('name', ''), g, ' '.join(gaps), n, len(unnamed), s.get('area', '')])
    if out:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w', newline='', encoding='utf-8') as fh:
            w = csv.writer(fh)
            w.writerow(['county', 'slug', 'name', 'grade', 'gaps', 'cards', 'cards_unnamed', 'area'])
            w.writerows(rows)
    return rows

if __name__ == '__main__':
    if '--spec' in sys.argv:
        d = sys.argv[sys.argv.index('--spec') + 1]
        c = next((x for x in ('broome', 'tioga', 'jefferson') if x in d), 'broome')
        rows = run(c, d)
        for r in rows:
            print(r[3], r[1], r[4])
    else:
        rows = []
        for c in ('broome', 'tioga', 'jefferson'):
            rows += run(c, f'staging/orgs/{c}/spec', f'reports/wiki_gate_{c}.csv')
    t = collections.Counter(r[3] for r in rows)
    gc = collections.Counter(g.split('(')[0] for r in rows for g in r[4].split())
    print('pages', len(rows), dict(t))
    print('gaps', dict(gc.most_common()))
