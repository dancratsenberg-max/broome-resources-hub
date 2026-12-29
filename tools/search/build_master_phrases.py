"""Build the master phrase list for the phrase checker (Dan, Dec 29, 2026).

One row per (phrase, county). Sources:
  bank       the phrase banks the search already learned from (regression test)
  fragment   short cut-downs of bank phrases ("i need narcan near me" -> "narcan")
  slang      tools/search/slang_starter.csv (everyday wording, hand-kept)
  situation  every resident question in the county's situations ledger, expecting its tied places
  gsc        tools/search/gsc_queries.csv if present (Search Console export: query[,county])
  audit      tools/search/audit_phrases.csv if present (phrase[,county,expect_guides,expect_ids])

Output: tools/search/master_phrases.csv
Run:   python3 tools/search/build_master_phrases.py
"""
import csv, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
COUNTIES = json.load(open(os.path.join(HERE, 'counties.json')))
LIVE = [c for c, v in COUNTIES.items() if v.get('enabled')]
BANKS = ['frank_phrases_dec17.json', 'frank_more.json', 'sarge_phrases.json', 'trigger_bank_dec10.json']
FILLER = set('i im i\'m me my mine we our us need needs want wants help helping with for a an the to of in on at near me around here please how do does can could where what who is are get getting find some any someone something today now tonight right just really'.split())
W = re.compile(r"[a-z0-9']+")

def guides_on_site(c):
    d = os.path.join(ROOT, 'sites', c, 'situations', 'guide')
    return {f[:-5] for f in os.listdir(d) if f.endswith('.html')} if os.path.isdir(d) else set()

def bank_map():
    """Bank labels -> guides. frank_phrases_dec17 uses build_brain's MAP (by prefix)."""
    import importlib.util, types
    src = open(os.path.join(HERE, 'build_brain.py')).read()
    m = re.search(r'MAP=\{.*?\n\}', src, re.S) or re.search(r'MAP=\{.*?\)\}', src, re.S)
    ns = {}
    exec(m.group(0), ns)
    return ns['MAP']

def fragment(p):
    words = [w for w in W.findall(p.lower()) if w not in FILLER]
    if not words or len(words) > 3: return None
    f = ' '.join(words)
    return f if f != p.lower().strip() else None

rows, seen = [], set()
def add(phrase, kind, county, guides='', ids='', urgent='', source=''):
    phrase = ' '.join(str(phrase).split())
    if not phrase: return
    key = (phrase.lower(), county)
    if key in seen: return
    seen.add(key)
    rows.append(dict(phrase=phrase, kind=kind, county=county, expect_guides=guides, expect_ids=ids, urgent=urgent, source=source))

MAP = bank_map()
bank_rows = []
for f in BANKS:
    for e in json.load(open(os.path.join(HERE, f))):
        if 'guides' in e:
            g, urg, label = e['guides'], e.get('urgent', False), e.get('label', '')
        else:
            k = next((k for k in MAP if e['sit'].startswith(k)), None)
            if not k: continue
            label, urg, g = MAP[k][0], MAP[k][1], MAP[k][2]
        for p in e['ph']:
            bank_rows.append((p, g, urg, f'{f}: {label}'))

for c in LIVE:
    have = guides_on_site(c)
    for p, g, urg, src in bank_rows:
        gg = '|'.join(x for x in g if x in have)
        add(p, 'bank', c, gg, '', '1' if urg else '', src)
        fr = fragment(p)
        if fr: add(fr, 'fragment', c, gg, '', '1' if urg else '', 'cut from: ' + p)
    with open(os.path.join(HERE, 'slang_starter.csv')) as fh:
        for r in csv.DictReader(fh):
            gg = '|'.join(x for x in r['expect_guides'].split('|') if x in have)
            add(r['phrase'], 'slang', c, gg, '', r['urgent'] == '1' and '1' or '', 'slang_starter.csv')
    led = json.load(open(os.path.join(ROOT, 'sites', c, 'data', 'situations-all.json')))
    ties = json.load(open(os.path.join(ROOT, 'sites', c, 'data', f'sit-places-{c}.json')))['places']
    for it in led['items']:
        sid, title = it[0], it[1]
        add(title, 'situation', c, '', '|'.join(ties.get(sid, [])), '', f'ledger {sid}')
    for extra, kind in (('gsc_queries.csv', 'gsc'), ('audit_phrases.csv', 'audit')):
        p = os.path.join(HERE, extra)
        if not os.path.exists(p): continue
        with open(p) as fh:
            for r in csv.DictReader(fh):
                rc = (r.get('county') or '').strip().lower()
                if rc and rc != c: continue
                q = r.get('query') or r.get('phrase')
                add(q, kind, c, r.get('expect_guides', ''), r.get('expect_ids', ''), r.get('urgent', ''), extra)

out = os.path.join(HERE, 'master_phrases.csv')
with open(out, 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=['phrase', 'kind', 'county', 'expect_guides', 'expect_ids', 'urgent', 'source'])
    w.writeheader(); w.writerows(rows)
from collections import Counter
print(out, len(rows), dict(Counter((r['county'], r['kind']) for r in rows)))
