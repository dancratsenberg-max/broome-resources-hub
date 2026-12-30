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

_LIVE = {}
def live_paths(c):
    # every page path a link may point at on this county's site (built pages, staged specs, redirects)
    if c not in _LIVE:
        P = set()
        for f in glob.glob(f'{ROOT}/sites/{c}/situations/guide/*.html'): P.add('/situations/guide/' + os.path.basename(f)[:-5])
        for f in glob.glob(f'{ROOT}/sites/{c}/org/*.html') + glob.glob(f'{ROOT}/staging/orgs/{c}/spec/*.json'): P.add('/org/' + os.path.basename(f).rsplit('.', 1)[0])
        for f in glob.glob(f'{ROOT}/sites/{c}/**/*.html', recursive=True): P.add('/' + os.path.relpath(f, f'{ROOT}/sites/{c}')[:-5])
        rp = f'{ROOT}/sites/{c}/_redirects'
        if os.path.exists(rp):
            for l in open(rp, encoding='utf-8'):
                if l.strip() and not l.startswith('#'): P.add(l.split()[0].rsplit('.html', 1)[0])
        _LIVE[c] = P
    return _LIVE[c]

HUBLINK = re.compile(r'https?://(?:(broome|tioga|jefferson)\.)?resourcehubs\.org(/[^\s)\]"#?]*)|\]\((/[^)\s#?]*)')
def broken_links(s, c):
    out = []
    for m in HUBLINK.finditer(json.dumps(s, ensure_ascii=False)):
        host, path = m.group(1) or c, (m.group(2) if m.group(2) is not None else m.group(3))
        path = path.rstrip('/').rsplit('.html', 1)[0]
        if not path or path.startswith(('/place/', '/data/', '/assets/', '/tools/', '/cat/', '/sub/', '/topics/', '/quick-checks/')) and path.count('/') >= 1 and not path.startswith(('/org/', '/situations/')):
            continue
        if path.split('/')[1:2] in (['broome'], ['tioga'], ['jefferson']):
            out.append(path); continue
        if path.startswith(('/org/', '/situations/')) and path not in live_paths(host):
            out.append(f'{host}:{path}')
    return out

NOID = re.compile(r"(?i)\bno id\b|without (?:an? )?id\b|walk[- ]in (?:today|anytime)|no appointment")
AGENT = re.compile(r'(?i)\b80 exchange st|\bp\.?\s?o\.? box\b')
SECTION_ORDER = ['start', 'at-a-glance', 'what-it-offers', 'who', 'steps', 'bring', 'else', 'situations', 'sources', 'if-not-work']
def soft_flags(s):
    f = []
    skip = {x for sec in s.get('sections') or [] if sec.get('id') in ('situations', 'see', 'related') for x in sec.get('items', [])}
    for x in body_items(s):
        if NOID.search(x) and not CITE.search(x) and x not in skip and not re.search(r'(?i)\bcall\b.*\bask\b|\bcall 2-1-1\b', x): f.append('uncited-noid')
        if AGENT.search(x): f.append('agent-or-pobox')
    ids = [sec.get('id') for sec in s.get('sections') or []]
    known = [i for i in ids if i in SECTION_ORDER]
    if known and (ids[0] != 'start' or known != sorted(known, key=SECTION_ORDER.index)): f.append('order')
    rv = s.get('reverify_by')
    if rv:
        import datetime
        try:
            if datetime.datetime.strptime(rv, '%b %d, %Y').date() < datetime.date.today(): f.append('reverify-due')
        except ValueError: pass
    else: f.append('no-reverify_by')
    return sorted(set(f))

def grade(s, masters, county=None):
    items = body_items(s)
    body = '\n'.join(items)
    sec_ids = {sec.get('id', '') for sec in s.get('sections') or []}
    srcs = [x for x in s.get('sources') or [] if isinstance(x, dict) and x.get('url')]
    gaps = []
    if not LINK.search(body):
        gaps.append('action')
    if not (sec_ids & STEP_IDS):
        gaps.append('steps')
    if not (s.get('what_to_bring') or s.get('ask_when_calling') or sec_ids & BRING_IDS):
        gaps.append('bring')
    if not (sec_ids & FALL_IDS or FALL_TXT.search(body)):
        gaps.append('fallback')
    sit_txt = body + json.dumps(s.get('situations') or [])
    # the publisher adds "Situation guides that send people here" on its own for every attached card, so those count
    auto = county and any(i in attached(county) for i in (s.get('listing_ids') or []))
    if not (SIT.search(sit_txt) or s.get('situations') or auto):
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
        gaps.append(f'cited({len(uncited)}-uncited{"-badrefs" if bad else ""})')
    if not srcs:
        gaps.append('sources')
    bl = broken_links(s, county) if county else []
    if bl:
        gaps.append(f'broken-links({len(bl)})')
    if bl:
        g = 'BLOCKED'
    elif not srcs or len(items) <= 1:
        g = 'UNRESOLVED'
    elif gaps:
        g = 'STARTER'
    else:
        g = 'FULL'
    return g, gaps, unnamed, len(ids)

_ATT = {}
def attached(c):
    """listing ids that some situation guide on this county's site already links to (same test the publisher uses)"""
    if c not in _ATT:
        ids = set()
        for f in glob.glob(f'{ROOT}/sites/{c}/situations/guide/*.html'):
            ids.update(re.findall(r'/place/([A-Z]+-[A-Za-z0-9]+)', open(f, encoding='utf-8').read()))
        spf, sgf = f'{ROOT}/sites/{c}/data/sit-places-{c}.json', f'{ROOT}/sites/{c}/data/situation-guides-{c}.json'
        if c != 'broome' and os.path.exists(spf) and os.path.exists(sgf):
            sg = json.load(open(sgf, encoding='utf-8'))
            for sid, pl in json.load(open(spf, encoding='utf-8')).get('places', {}).items():
                if os.path.exists(f'{ROOT}/sites/{c}/' + (sg.get(sid) or 'x')): ids.update(pl)
        _ATT[c] = ids
    return _ATT[c]

def masters_for(c):
    D = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    return {r['id']: r for r in (D if isinstance(D, list) else D['records'])}

def run(c, specdir, out=None):
    M = masters_for(c)
    rows = []
    for f in sorted(glob.glob(os.path.join(specdir, '*.json'))):
        s = json.load(open(f, encoding='utf-8'))
        g, gaps, unnamed, n = grade(s, M, c)
        rows.append([c, os.path.basename(f)[:-5], s.get('name', ''), g, ' '.join(gaps), n, len(unnamed), s.get('area', ''), ' '.join(soft_flags(s)), ' '.join(broken_links(s, c))])
    if out:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w', newline='', encoding='utf-8') as fh:
            w = csv.writer(fh)
            w.writerow(['county', 'slug', 'name', 'grade', 'gaps', 'cards', 'cards_unnamed', 'area', 'soft_flags', 'broken_links'])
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
    print('soft flags', dict(collections.Counter(x for r in rows for x in r[8].split()).most_common()))
