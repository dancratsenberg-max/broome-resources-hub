"""Held wiki work: merge + preview, never publish (Otis, Dec 21, 2026).

Two kinds of held work live in staging and never reach sites/ through this tool:
  1. NEW pages: staging/orgs/<county>/spec/<slug>.json carrying "hold": "<reason>".
     publish_orgs.py already skips these (and never writes them to sites/).
  2. ENRICHMENTS of pages that already exist: staging/orgs/<county>/held-enrich/<slug>.add.json.
     publish_orgs.py only reads spec/*.json, so these are invisible to it until someone merges them.
     An .add.json holds only the additions:
       {"for": "<slug>", "hold": "<reason>", "checked": "...",
        "listing_ids": [...], "sections": [...], "programs": [...], "help": [...], "call_ahead": [...],
        "sources": [...]}
     Source markers inside an .add.json are written [a1], [a2] ... and are renumbered after the
     existing page's own sources when merged, so the page's [s1]..[sN] footnotes never move.

Usage:
  python3 tools/orgs/held_preview.py <county>            -> staging/orgs/<county>/held-preview/<slug>.html
  python3 tools/orgs/held_preview.py <county> --merge X  -> prints the merged spec for slug X (for a release)
Runs the same never-list checks as publish_orgs.py (911/988/741741, crew wording, hedges) and reports refusals.
"""
import json, re, os, sys, glob, copy
county = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
src = open('tools/orgs/publish_orgs.py', encoding='utf-8').read()
head = src.split("out_dir = f'staging/orgs/{county}/html'")[0]
g = {'__name__': 'held_preview', '__file__': os.path.abspath('tools/orgs/publish_orgs.py')}
sys.argv = ['publish_orgs.py', county]
exec(compile(head, 'publish_orgs.py', 'exec'), g)
render, BANNED, CREW, HEDGE = g['render'], g['BANNED'], g['CREW'], g['HEDGE']
import html as H

def merge(base, add):
    sp = copy.deepcopy(base)
    n0 = len(sp.get('sources', []))
    def ren(x):
        if isinstance(x, str): return re.sub(r'\[a(\d+)\]', lambda m: f'[s{n0 + int(m.group(1))}]', x)
        if isinstance(x, list): return [ren(i) for i in x]
        if isinstance(x, dict): return {k: ren(v) for k, v in x.items()}
        return x
    add = ren(add)
    for k in ('sections', 'programs', 'help', 'call_ahead', 'locations'):
        if add.get(k): sp[k] = sp.get(k, []) + add[k]
    for k in ('listing_ids', 'related_ids'):
        if add.get(k): sp[k] = list(dict.fromkeys(sp.get(k, []) + add[k]))
    sp['sources'] = sp.get('sources', []) + add.get('sources', [])
    if add.get('checked'): sp['checked'] = add['checked']
    sp.pop('hold', None)
    return sp

if '--merge' in sys.argv:
    slug = sys.argv[sys.argv.index('--merge') + 1]
    base = json.load(open(f'staging/orgs/{county}/spec/{slug}.json', encoding='utf-8'))
    add = json.load(open(f'staging/orgs/{county}/held-enrich/{slug}.add.json', encoding='utf-8'))
    print(json.dumps(merge(base, add), indent=1, ensure_ascii=False)); sys.exit()

out = f'staging/orgs/{county}/held-preview'; os.makedirs(out, exist_ok=True)
report = {'new_pages': [], 'enrichments': [], 'refused': []}
todo = []
for f in sorted(glob.glob(f'staging/orgs/{county}/spec/*.json')):
    sp = json.load(open(f, encoding='utf-8'))
    if sp.get('hold') and 'Otis Dec 21 held' in str(sp.get('hold')):
        todo.append(('new', os.path.basename(f)[:-5], {k: v for k, v in sp.items() if k != 'hold'}))
for f in sorted(glob.glob(f'staging/orgs/{county}/held-enrich/*.add.json')):
    add = json.load(open(f, encoding='utf-8')); slug = add['for']
    base = json.load(open(f'staging/orgs/{county}/spec/{slug}.json', encoding='utf-8'))
    todo.append(('enrich', slug, merge(base, add)))
for kind, slug, sp in todo:
    page = render(sp, slug)
    text = H.unescape(re.sub(r'<style.*?</style>|<[^>]+>', ' ', page, flags=re.S))
    bad = BANNED.search(text) or CREW.search(text) or HEDGE.search(text)
    if bad:
        report['refused'].append((slug, bad.group(0))); continue
    open(f'{out}/{slug}.html', 'w', encoding='utf-8').write(page)
    report['new_pages' if kind == 'new' else 'enrichments'].append(slug)
print(json.dumps(report))
