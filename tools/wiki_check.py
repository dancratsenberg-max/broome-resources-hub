#!/usr/bin/env python3
"""Wiki door check (Sarge, Dec 30 2026). One command a builder (or Sarge at the door) runs on a batch BEFORE it is filed.
It puts the three checks a page already has to pass into one plain report, so nobody has to interpret the standard:
  1. the depth gate (tools/wiki_gate.py): FULL / STARTER / UNRESOLVED and the named gaps
  2. what the publisher refuses (tools/orgs/publish_orgs.py): 911/988/741741, crew names, draft and hedge wording
  3. notes written to the crew instead of the resident, placeholders, and file-shape mistakes

  python3 tools/wiki_check.py BATCH [REPORT.md]
      BATCH  a folder of page .json files, or one .json file holding a list of pages (or {"pages": [...]})

Each page comes out as one of:
  READY      FULL on the gate and nothing to fix. Loads as is.
  STARTER    clean, but the gate names gaps. Loads only as a starter page; the gaps are listed.
  FIX        something a resident must not see, or the publisher will refuse. Does not load until fixed.
  SARGE      safety lane (crisis, mental health, addiction, shelter, abuse and the like). Clean pages go to Sarge's own pass.
Exit code 1 when any page is FIX."""
import glob, json, os, re, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_gate

# same patterns the publisher refuses on (keep in step with tools/orgs/publish_orgs.py)
BANNED = re.compile(r'(?<![\d-])(911|988|741741)(?![\d-])|722-?4256|725-?8196|838255|273-?8255')
CREW = re.compile(r'(?i:Draft for Dan|DAN APPROVED|crew packet|\bdraft\b|crew note|for the desk|\bTODO\b)|\b(?:Sarge|Maxine|Sally|Juno|Vinny|Otis|Deeds|Benny|Runt|Gus|Annabelle|Hollis|Rita)\b|\bPENDING\b')
REALNAMES = re.compile(r'Sally Ploof([- ]Hunter)?|Sally Piper R(?:oa)?d|Santa Rita|Otis (?:Elevator|Spunkmeyer)')
HEDGE = re.compile(r"(?i)\bwe (?:did not|didn't|have not|haven't|could not|couldn't) (?:read|check|confirm|verify|find)|\bnot (?:yet )?(?:read|confirmed) by (?:us|the hub)")
# notes to the crew that showed up on live pages Dec 30
NOTES = [
    (re.compile(r'(?i)\bgraded (?:starter|full|unresolved)\b|^\s*gaps?:|\bgaps?: '), 'a grade or "Gaps:" line is on the page; grades go in your log, not the page'),
    (re.compile(r'[A-Z][A-Z-]{4,} PAGE\b|(?i:flag for first check|flag for sarge|needs? review)'), 'a note to the crew is on the page ("... PAGE: flag for first check")'),
    (re.compile(r'(?i)\bthe fetched page\b|\bfetched page does not\b|\bI could not\b|\bwe could not\b|\bso we print none\b|\bsearch result\b(?! page)|\bsnippet\b'), 'the line talks about your search, not the resident; say what the resident should do ("Call and ask ...")'),
    (re.compile(r"(?i)card'?s old number|\bplan-listed number\b|\bthe card says \(|\bour card\b|\bour masters?\b|\bmasters? list\b"), 'the line talks about our cards or masters; residents never see those words'),
    (re.compile(r'(?i)\(slug pending\)|\bslug pending\b|\bTBD\b|\bto be confirmed\b|\bXXX\b|lorem ipsum'), 'a placeholder is on the page'),
]
STORED = re.compile(r'(?i)stored cop(?:y|ies)')
FENCE = re.compile(r'(?i)\bcrisis\b|suicid|domestic violence|\babuse[dr]?\b|\bshelter\b|overdose|naloxone|narcan|harm reduction|syringe|needle exchange|addiction|substance use|detox|\brecovery\b|\bmental health|psychiatr|\bHIV\b|traffick|\bvictim|sexual assault|\brape\b|eating disorder|abortion|reproductive|pregnancy (?:test|option)|disaster|evacuat|confidential(?:ity)? (?:address|program|location)|\bin danger\b|stalk|order of protection|runaway')
HOLDS = re.compile(r'(?i)rise-ny\.org|anewhopecenter\.org|vacjc\.com|veterans crisis line|victims assistance center|\bVACJC\b|\bCVAC\b|crime victims assistance center|a new hope (center|house)|new hope center|(?-i:\bRISE\b)|\brise[- ]ny\b')
PLAIN = {'action': 'no clickable outside link in the body (put the official apply/contact link in "Start here", not only in Sources)',
         'steps': 'no "Step by step" section (id: steps)',
         'bring': 'no "What to bring or expect" (id: bring), and no question to ask when calling',
         'fallback': 'no "What if this doesn\'t work?" section (id: if-not-work)',
         'situations': 'no situation guide is attached to its cards (name the situations it answers in your log so they get attached)',
         'named': 'a card on listing_ids is never named in the body; every card gets its own line',
         'cited': 'body lines with no [sN] source mark, or a mark that points at no source',
         'sources': 'no source with a web address',
         'broken-links': 'a Hub link on the page points at a page that does not exist'}


def texts(s):
    """(where, text) for every string a resident would read; Sources are returned separately."""
    out = [('name', s.get('name', '')), ('lead', s.get('lead', ''))]
    for row in s.get('infobox') or []:
        vals = list(row.values()) if isinstance(row, dict) else row if isinstance(row, list) else [row]
        out.append(('info box', ' | '.join(str(v) for v in vals)))
    for sec in s.get('sections') or []:
        out.append((f"section {sec.get('id')}", str(sec.get('h', ''))))
        for x in (sec.get('items') or []) + (sec.get('paras') or []):
            out.append((f"section {sec.get('id')}", x if isinstance(x, str) else json.dumps(x, ensure_ascii=False)))
    for k in ('programs', 'locations', 'partners', 'help', 'what_to_bring', 'ask_when_calling', 'call_ahead', 'aka'):
        v = s.get(k)
        for x in (v if isinstance(v, list) else [v] if v else []):
            out.append((k, x if isinstance(x, str) else json.dumps(x, ensure_ascii=False)))
    return [(w, t) for w, t in out if t]


def shape(s, need_slug=False):
    f = []
    for k in ('name', 'checked', 'lead', 'sources') + (('slug', 'county') if need_slug else ()):
        if not s.get(k): f.append(f'missing "{k}"')
    if s.get('slug') and not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', s['slug']): f.append('slug must be lowercase words joined by hyphens')
    if s.get('_todo'): f.append(f'the "_todo" list is still in the file ({len(s["_todo"])} items): work it, then delete it')
    if any(isinstance(x, dict) and 'checked' in x and not x['checked'] for x in s.get('sources') or []):
        f.append('a source has no "checked" date: open it yourself and put the date you read it, or take it off')
    for sec in s.get('sections') or []:
        if isinstance(sec, dict) and sec.get('id') and not (sec.get('items') or sec.get('paras')): f.append(f'section "{sec.get("id")}" is empty: write it, or delete it and say why in your log')
    for i, sec in enumerate(s.get('sections') or []):
        if not isinstance(sec, dict) or not sec.get('id') or not sec.get('h') or not isinstance(sec.get('items', sec.get('paras')), list):
            f.append(f'section {i + 1} needs "id", "h" (the heading) and "items" (a list of lines)')
    for row in s.get('infobox') or []:
        if not (isinstance(row, list) and len(row) == 2) and not (isinstance(row, dict) and {'k', 'v'} <= set(row)):
            f.append('info box rows are ["Label", "value"] pairs'); break
    for i, x in enumerate(s.get('sources') or []):
        if not isinstance(x, dict) or not x.get('t') or not x.get('kind') or not (x.get('url') or x.get('kind') == 'owner'):
            f.append(f'source {i + 1} needs "t" (title), "url" and "kind" (org, gov, owner or public), plus "checked" (the date you read it)'); break
    return f


def check(s, masters, county, need_slug=False):
    grade, gaps, _, _ = wiki_gate.grade(s, masters, county)
    fix, T = [], texts(s)
    def hit(why, where, t, m):
        a = max(0, m.start() - 40)
        fix.append(f'{why}. In {where}: "…{t[a:m.end() + 40].strip()}…"')
    for where, t in T:
        m = BANNED.search(t)
        if m: hit(f'"{m.group(0)}" is printed (911, 988, 741741 and the held crisis lines stay off wiki pages; a crisis, mental-health or overdose page goes to Sarge instead)', where, t, m)
        m = CREW.search(REALNAMES.sub('', t))
        if m: hit(f'crew or draft wording ("{m.group(0)}")', where, t, m)
        m = HEDGE.search(t)
        if m: hit('hedge the publisher refuses; say what the resident should ask instead', where, t, m)
        for rx, why in NOTES:
            m = rx.search(t)
            if m: hit(why, where, t, m)
        m = STORED.search(t)
        if m: hit('"stored copy" belongs only on a source line, never in the body', where, t, m)
    for x in s.get('sources') or []:
        t = str(x.get('t', '')) if isinstance(x, dict) else str(x)   # the title is what a resident reads; a web address may hold "draft"
        m = CREW.search(REALNAMES.sub('', t))
        if m: hit(f'crew or draft wording in a source line ("{m.group(0)}")', 'sources', t, m)
    fix += shape(s, need_slug)
    blob = json.dumps(s, ensure_ascii=False)
    lane = sorted({m.group(0).lower() for m in FENCE.finditer(' '.join(t for _, t in T[:3]) + ' ' + s.get('slug', '') + ' ' + s.get('area', ''))})
    hold = HOLDS.search(blob)
    if fix: verdict = 'FIX'
    elif hold or lane: verdict = 'SARGE'
    elif grade == 'FULL': verdict = 'READY'
    else: verdict = grade            # STARTER / UNRESOLVED / BLOCKED
    owed = [PLAIN.get(g.split('(')[0], g) + (f' [{g}]' if '(' in g else '') for g in gaps]
    return verdict, grade, owed, fix, lane, (hold.group(0) if hold else '')


def load(path):
    if os.path.isdir(path):
        return [(os.path.basename(f)[:-5], json.load(open(f, encoding='utf-8'))) for f in sorted(glob.glob(os.path.join(path, '*.json')))]
    d = json.load(open(path, encoding='utf-8'))
    pages = d if isinstance(d, list) else d.get('pages') or d.get('specs') or [d]
    return [(p.get('slug', f'page {i + 1}'), p) for i, p in enumerate(pages)]


def county_of(name, s):
    for c in ('broome', 'tioga', 'jefferson'):
        if name.lower().startswith(c) or str(s.get('county', '')).lower().startswith(c): return c
    return 'broome'


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    M, rows, one_file = {}, [], not os.path.isdir(sys.argv[1])
    for name, s in load(sys.argv[1]):
        c = next((x for x in ('broome', 'tioga', 'jefferson') if x in os.path.abspath(sys.argv[1]).lower().split(os.sep)), None) or county_of(name, s)
        if c not in M: M[c] = wiki_gate.masters_for(c)
        rows.append((c, s.get('slug') or name, s.get('name', ''), *check(s, M[c], c, one_file)))
    t = collections.Counter(r[3] for r in rows)
    L = [f'# Wiki door check: {len(rows)} pages', '',
         ' · '.join(f'{k} {t[k]}' for k in ('READY', 'STARTER', 'FIX', 'SARGE', 'UNRESOLVED', 'BLOCKED') if t[k]), '',
         'READY loads as is. STARTER loads only as a starter page. FIX does not load until fixed. SARGE is a safety-lane page for his own pass.', '']
    for want in ('FIX', 'BLOCKED', 'UNRESOLVED', 'STARTER', 'SARGE', 'READY'):
        for c, slug, name, v, grade, owed, fix, lane, hold in rows:
            if v != want: continue
            L.append(f'## {v}: {c}/{slug}' + (f' (gate: {grade})' if v in ('FIX', 'SARGE') else ''))
            L += [f'- FIX: {x}' for x in fix]
            if hold: L.append(f'- HOLD: touches a held item ("{hold}")')
            if lane: L.append(f'- Safety lane: {", ".join(lane[:4])}')
            L += [f'- Owed for FULL: {x}' for x in owed]
            L.append('')
    out = '\n'.join(L)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w', encoding='utf-8').write(out)
        print('pages', len(rows), dict(t), '->', sys.argv[2])
    else:
        print(out)
    sys.exit(1 if t['FIX'] else 0)
