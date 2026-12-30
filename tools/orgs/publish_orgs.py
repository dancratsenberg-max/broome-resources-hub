"""Wikipedia-style organization pages (Sarge, Dec 17).
staging/orgs/<county>/spec/<slug>.json -> staging/orgs/<county>/html/<slug>.html (draft for Dan's look)
--publish also writes sites/<county>/org/<slug>.html, sites/<county>/org/index.html and
sites/<county>/data/org-pages-<county>.json (listing id -> page) so place pages, search and guides can link.
Text markers: [s1] -> footnote to source 1. Safety: refuses pages with 911/988/741741, CVAC crisis/text lines,
crew names or draft wording."""
import json, re, glob, os, sys, html as H
county = sys.argv[1] if len(sys.argv) > 1 else 'broome'
PUBLISH = '--publish' in sys.argv
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
CN = NAMES[county]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
BANNED = re.compile(r'(?<![\d-])(911|988|741741)(?![\d-])|722-?4256|725-?8196')
CREW = re.compile(r'(?i:Draft for Dan|DAN APPROVED|crew packet|\bdraft\b|crew note|for the desk|\bTODO\b)|\b(?:Sarge|Maxine|Sally|Juno|Vinny|Otis|Deeds|Benny|Runt|Gus)\b|\bPENDING\b')
HEDGE = re.compile(r"(?i)\bwe (?:did not|didn't|have not|haven't|could not|couldn't) (?:read|check|confirm|verify|find)|\bnot (?:yet )?(?:read|confirmed) by (?:us|the hub)")
M = {r['id']: r for r in json.load(open(f'masters/{county}.json', encoding='utf-8'))}
# head + styles borrowed from the situation guides so both kinds of page look the same
g = sorted(glob.glob(f'sites/{county}/situations/guide/*.html'))
style_src = g or sorted(glob.glob('sites/broome/situations/guide/*.html'))
gsrc = open([x for x in style_src if not x.endswith('index.html')][0], encoding='utf-8').read() if style_src else ''
STYLES = ''.join(f'<style>{s}</style>' for s in re.findall(r'<style>(.*?)</style>', gsrc, re.S) if '.draft' not in s and '.review' not in s)
EXTRA = '''<style>
.org{max-width:1180px;margin:0 auto;padding:18px 18px 60px;display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px}
@media(max-width:900px){.org{grid-template-columns:1fr}.ibox{order:-1}}
.org h1{font-size:2.1rem;margin:.2em 0 .1em}.org .aka{color:var(--soft);margin:0 0 1em}
.lead{font-size:1.08rem}.org h2{border-bottom:1px solid var(--rule);padding-bottom:4px;margin-top:1.6em}
.ibox{border:1px solid var(--rule);background:var(--band);border-radius:10px;padding:14px 16px;align-self:start;position:sticky;top:76px;font-size:.95rem}
.ibox h3{margin:0 0 8px;font-size:1.15rem;text-align:center}.ibox table{width:100%;border-collapse:collapse}
.ibox th{text-align:left;vertical-align:top;padding:6px 8px 6px 0;color:var(--soft);font-weight:600;width:34%}
.ibox td{padding:6px 0;border-top:1px solid var(--rule)}.ibox th{border-top:1px solid var(--rule)}
.toc{border:1px solid var(--rule);border-radius:8px;padding:10px 14px;display:inline-block;margin:6px 0 4px}
.toc b{display:block;margin-bottom:4px}.toc a{display:block}
.prog{border-left:3px solid var(--hub);padding:2px 0 2px 12px;margin:14px 0}.prog h3{margin:0 0 4px;font-size:1.12rem}
.loc{border:1px solid var(--rule);border-radius:8px;padding:10px 12px;margin:10px 0}
.call{background:var(--warnbg);border-radius:8px;padding:8px 12px;margin:12px 0}
ol.src li{margin-bottom:6px}.src .k{color:var(--soft);font-size:.9em}
.chips a{display:inline-block;margin:4px 6px 4px 0;padding:4px 10px;border:1px solid var(--rule);border-radius:999px;text-decoration:none}
.checked{color:var(--soft);font-size:.92rem;margin-top:2em}
</style>'''
HUBCSS = ('<link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"><style>.ibox{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.22)!important;border-radius:18px;backdrop-filter:blur(8px);box-shadow:0 14px 40px rgba(0,8,50,.35)}.ibox th{color:var(--soft)}.ibox table{width:100%;table-layout:fixed}.ibox th{width:34%}.ibox td{overflow-wrap:anywhere}@media(max-width:900px){.ibox{position:static!important}}.toc,.loc,.prog{border-color:var(--rule)}.call{background:var(--warnbg);color:var(--ink)}.chips a{color:var(--hub)}</style>')
HUBBAR = ('<nav class="hubbar" aria-label="Site"><a class="home" href="/index.html">' + CN + ' Resources Hub</a>'
          '<a href="/situations/index.html">Find My Situation</a><a href="/org/index.html">Organization pages</a>'
          '<a href="/search.html">Search</a></nav>')

def e(s): return H.escape(str(s), quote=False)
def tel(s):
    def rep(m):
        d = re.sub(r'\D', '', m.group(0))[-10:]
        return f'<a href="tel:+1{d}">{m.group(0)}</a>'
    return re.sub(r'(?:1-)?\(?\b[2-9]\d{2}\)?[\s.-]\d{3}[.-]\d{4}\b', rep, s)
def rich(s):
    s = e(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', r'<a href="\2" rel="nofollow noopener">\1</a>', s)
    s = re.sub(r'\[s(\d+)\]', r'<sup><a href="#s\1">\1</a></sup>', s)
    return tel(s)

guides = {}
for f in g:
    if f.endswith('index.html'): continue
    t = open(f, encoding='utf-8').read()
    title = re.search(r'<title>(.*?) ·', t)
    for i in set(re.findall(r'/place/(P-\d+)', t)):
        guides.setdefault(i, {})[os.path.basename(f)] = H.unescape(title.group(1)) if title else os.path.basename(f)
# Tioga and Jefferson guides carry their places in data, not as links in the page: read the same attachment data
# the starter packs use, so every attached card's org page gets its guides with no hand-linking (Dec 30 2026).
_spf, _sgf = f'sites/{county}/data/sit-places-{county}.json', f'sites/{county}/data/situation-guides-{county}.json'
if county != 'broome' and os.path.exists(_spf) and os.path.exists(_sgf):
    _sg = json.load(open(_sgf, encoding='utf-8'))
    _titles = {}
    for f in g:
        _m = re.search(r'<title>(.*?) ·', open(f, encoding='utf-8').read())
        _titles[os.path.basename(f)] = H.unescape(_m.group(1)) if _m else os.path.basename(f)
    for _sid, _ids in json.load(open(_spf, encoding='utf-8')).get('places', {}).items():
        _fn = os.path.basename(_sg.get(_sid) or '')
        if _fn in _titles:
            for i in _ids: guides.setdefault(i, {})[_fn] = _titles[_fn]

# Two-way org links: a spec's "partners" list names other org pages by slug; each named page gets a backlink.
ALLSPECS = {os.path.basename(f)[:-5]: json.load(open(f, encoding='utf-8')) for f in glob.glob(f'staging/orgs/{county}/spec/*.json')}
# Dec 26: 'More in this area' links so every page is reachable from its neighbours, not only the index
AREAS = {}
for _k, _v in sorted(ALLSPECS.items(), key=lambda kv: kv[1].get('name', kv[0]).lower()):
    if not _v.get('hold'): AREAS.setdefault(_v.get('area', 'Help and services'), []).append(_k)
def area_neighbours(slug, n=4):
    lst = AREAS.get(ALLSPECS[slug].get('area', 'Help and services'), [])
    if slug not in lst or len(lst) < 2: return []
    i = lst.index(slug); out = []
    for d in range(1, len(lst)):
        k = lst[(i + d) % len(lst)]
        if k not in out: out.append(k)
        if len(out) >= n: break
    return out
BACK = {}
for _slug, _sp in ALLSPECS.items():
    for _pt in _sp.get('partners', []):
        if _pt.get('org') in ALLSPECS:
            BACK.setdefault(_pt['org'], {})[_slug] = (_sp['name'], _sp.get('partners_role', 'Works with'))

def render(sp, slug=None):
    ids = sp.get('listing_ids', [])
    def _ibv(v):  # Dec 30: a web address followed by words links only the address
        v = str(v); m = re.match(r'(https?://[^\s,;]+)(.*)$', v, re.S)
        if not m: return rich(v)
        u = m.group(1).rstrip('.'); rest = m.group(2)
        return f'<a href="{e(u)}">{e(re.sub(r"^https?://(www\\.)?", "", u).rstrip("/"))}</a>' + (rich(rest) if rest.strip() else '')
    ib = ''.join(f'<tr><th>{e(k)}</th><td>{_ibv(v)}</td></tr>' for k, v in [((r.get('k', ''), r.get('v', '')) if isinstance(r, dict) else r) for r in sp['infobox']])
    secs = []
    toc = []
    def add(id_, h, body):
        toc.append(f'<a href="#{id_}">{e(h)}</a>'); secs.append(f'<h2 id="{id_}">{e(h)}</h2>{body}')
    for s in sp.get('sections', []):
        body = ''.join(f'<p>{rich(p)}</p>' for p in s.get('paras', []))
        if s.get('items'): body += '<ul>' + ''.join(f'<li>{rich(i)}</li>' for i in s['items']) + '</ul>'
        add(s['id'], s['h'], body)
    if sp.get('programs'):
        body = ''
        for p in sp['programs']:
            _live = [i for i in p.get('ids', []) if i in M and not M[i].get('pulled')]
            if len(_live) <= 3: links = ''.join(f' <a href="/place/{i}">listing</a>' for i in _live)
            else:  # Dec 20 Otis: many links fold into a named list instead of a wall of 'listing listing listing'
                links = (f'<details><summary>See the {len(_live)} Hub listings</summary><ul>'
                         + ''.join(f'<li><a href="/place/{i}">{e(M[i].get("name") or i)}</a></li>' for i in _live) + '</ul></details>')
            body += f'<div class="prog"><h3>{e(p["name"])}</h3><p>{rich(p["text"])}{(" " + rich(p["phone"])) if p.get("phone") else ""}{links}</p></div>'
        add('programs', sp.get('programs_title', 'Programs and services'), body)
    if sp.get('partners'):
        body = '<ul class="partners">'
        for pt in sp['partners']:
            nm = e(pt['name'])
            if pt.get('org') in ALLSPECS: nm = f'<a href="/org/{pt["org"]}">{nm}</a>'
            lk = ''.join(f' <a href="/place/{i}">listing</a>' for i in pt.get('ids', []) if i in M and not M[i].get('pulled'))
            body += f'<li><b>{nm}</b>' + (f' — {rich(pt["text"])}' if pt.get('text') else '') + lk + '</li>'
        add('partners', sp.get('partners_title', 'Who it works with'), (f'<p>{rich(sp["partners_intro"])}</p>' if sp.get('partners_intro') else '') + body + '</ul>')
    if slug in BACK:
        add('networks', 'Networks and councils', '<ul>' + ''.join(f'<li><a href="/org/{k}">{e(v[0])}</a></li>' for k, v in sorted(BACK[slug].items(), key=lambda x: x[1][0])) + '</ul>')
    if sp.get('locations'):
        body = ''
        for l in sp['locations']:
            lk = f' · <a href="/place/{l["id"]}">listing</a>' if l.get('id') in M and not M[l['id']].get('pulled') else ''
            body += (f'<div class="loc"><b>{e(l["name"])}</b><br>{rich(l.get("address") or "")}'
                     + (f'<br>Phone: {rich(l["phone"])}' if l.get('phone') else '')
                     + (f'<br>Hours: {rich(l["hours"])}' if l.get('hours') else '') + lk + '</div>')
        add('locations', 'Locations and hours', body)
    if sp.get('help'):
        add('help', 'How to get help', '<ol>' + ''.join(f'<li>{rich(i)}</li>' for i in sp['help']) + '</ol>')
    if sp.get('call_ahead'):
        secs.append('<div class="call"><b>Call ahead:</b> ' + ' '.join(rich(c) for c in ([sp['call_ahead']] if isinstance(sp['call_ahead'], str) else sp['call_ahead'])) + '</div>')
    rel = {}
    for i in ids:
        rel.update(guides.get(i, {}))
    if rel:
        add('guides', 'Situation guides that send people here',
            (lambda ch: '<div class="chips">' + ''.join(ch[:12]) + '</div>' + (f'<details><summary>See all {len(ch)} guides</summary><div class="chips">' + ''.join(ch[12:]) + '</div></details>' if len(ch) > 12 else ''))(
                [f'<a href="/situations/guide/{fn}">{e(t)}</a>' for fn, t in sorted(rel.items(), key=lambda x: x[1])]))
    places = [i for i in ids if i in M and not M[i].get('pulled')] + [i for i in sp.get('related_ids', []) if i in M and not M[i].get('pulled')]
    if places:
        add('places', 'Hub listings for this organization',
            '<ul>' + ''.join(f'<li><a href="/place/{i}">{e(M[i]["name"])}</a></li>' for i in dict.fromkeys(places)) + '</ul>')
    nb = area_neighbours(slug)
    if nb:
        add('more', f'More in {sp.get("area", "Help and services")}',
            '<ul>' + ''.join(f'<li><a href="/org/{k}">{e(ALLSPECS[k]["name"])}</a></li>' for k in nb) + '</ul>')
    src = '<ol class="src">' + ''.join(
        f'<li id="s{n}">' + (f'<a href="{e(s["url"])}">{e(s["t"])}</a>' if s.get("url") else e(s["t"])) + ' <span class="k">— '
        + ('from the organization\'s website' if s['kind'] == 'org' else 'supplied by the organization' if s['kind'] == 'owner' else 'gathered from public sources') + f', checked {e(s["checked"])}</span></li>'
        for n, s in enumerate(sp['sources'], 1)) + '</ol>'
    add('sources', 'Sources', src)
    tocb = '<nav class="toc" aria-label="Contents"><b>Contents</b>' + ''.join(toc) + '</nav>'
    desc = re.sub(r'\[s\d+\]|\*\*', '', sp['lead'])[:155]
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{e(sp["name"])} · {CN} Resources Hub</title><meta name="description" content="{H.escape(desc)}">'
            '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">'
            + STYLES + EXTRA + HUBCSS + '</head><body>' + HUBBAR +
            f'<p class="crumbline">Organizations › {e(sp.get("area", "Help and services"))} › {e(sp["name"])}</p>'
            f'<main class="org"><article><h1>{e(sp["name"])}</h1>'
            + (f'<p class="aka">Also known as {e("; ".join(sp["aka"]) if isinstance(sp["aka"], list) else sp["aka"])}</p>' if sp.get('aka') else '')
            + f'<p class="lead">{rich(sp["lead"])}</p>{tocb}{"".join(secs)}'
            f'<p class="checked">Last checked {e(sp["checked"])}. We check this information, but places change and we make mistakes. <strong>Call ahead before you go.</strong> See something wrong? <a href="mailto:{county}@resourcehubs.org">Tell us</a>.</p></article>'
            f'<aside class="ibox"><h3>{e(sp["name"])}</h3><table>{ib}</table></aside></main></body></html>')

_SUF = {'street': 'st', 'avenue': 'ave', 'road': 'rd', 'lane': 'ln', 'drive': 'dr', 'boulevard': 'blvd', 'place': 'pl', 'court': 'ct',
        'terrace': 'ter', 'highway': 'hwy', 'parkway': 'pkwy', 'circle': 'cir'}
def _variants(st):
    out = {st}; w = st.split()
    if len(w) < 2: return out
    last = w[-1].lower().rstrip('.')
    for k, v in _SUF.items():
        if last == k: out |= {' '.join(w[:-1] + [v.capitalize()]), ' '.join(w[:-1] + [v.capitalize() + '.'])}
        elif last == v: out.add(' '.join(w[:-1] + [k.capitalize()]))
    return out
def _scrub_streets(page, sp):
    """Dec 27 street repair: a flagged listing's street never prints on an org page (locations, infobox or prose)."""
    ids = set()
    for k in ('listing_ids', 'own_ids', 'related_ids'): ids |= set(sp.get(k) or [])
    for k in ('programs', 'locations'):
        for p in sp.get(k) or []:
            if isinstance(p, dict) and p.get('id'): ids.add(p['id'])
    for i in ids:
        r = M.get(i)
        if not r or not r.get('hide_street') or not re.match(r'\s*\d', r.get('address') or ''): continue
        for st in sorted(_variants(r['address'].split(',')[0].strip()), key=len, reverse=True):
            for form in {st, H.escape(st)}:
                page = re.sub(r'(?<!\d)' + re.escape(form) + r',?\s*', '', page, flags=re.I)
    return page

out_dir = f'staging/orgs/{county}/html'; os.makedirs(out_dir, exist_ok=True)
done, refused, held, mp, index = [], [], [], {}, []
for f in sorted(glob.glob(f'staging/orgs/{county}/spec/*.json')):
    sp = json.load(open(f, encoding='utf-8')); slug = os.path.basename(f)[:-5]
    if sp.get('hold'):
        held.append(slug)
        if PUBLISH and os.path.exists(f'sites/{county}/org/{slug}.html'): os.remove(f'sites/{county}/org/{slug}.html')
        continue
    page = _scrub_streets(render(sp, slug), sp)
    text = H.unescape(re.sub(r'<style.*?</style>|<[^>]+>', ' ', page, flags=re.S))
    bad = BANNED.search(text) or CREW.search(re.sub(r'Sally Ploof([- ]Hunter)?|Sally Piper R(?:oa)?d', '', text)) or HEDGE.search(text)  # real library name, not a crew name (Otis, Dec 23)
    if bad:
        refused.append((slug, bad.group(0)))
        if PUBLISH and os.path.exists(f'sites/{county}/org/{slug}.html'): os.remove(f'sites/{county}/org/{slug}.html')
        continue
    open(f'{out_dir}/{slug}.html', 'w', encoding='utf-8').write(page); done.append(slug)
    for i in sp.get('own_ids', []):
        mp[i] = f'org/{slug}.html'  # a page may claim listings that a broader page also lists
    for i in sp.get('listing_ids', []) + [x for p in sp.get('programs', []) for x in p.get('ids', [])] + [l.get('id') for l in sp.get('locations', []) if l.get('id')]:
        mp.setdefault(i, f'org/{slug}.html')
    index.append((sp['name'], slug, sp.get('area', 'Help and services')))
if PUBLISH:
    os.makedirs(f'sites/{county}/org', exist_ok=True)
    live = set(done)
    def unlink_missing(page):
        # links to org pages that are held or refused become plain text
        return re.sub(r'<a [^>]*href="(?:\.\./org/|/org/|)([a-z0-9-]+)(?:\.html)?"[^>]*>(.*?)</a>',
                      lambda m: m.group(0) if m.group(1) in live or m.group(1) == 'index' else m.group(2), page, flags=re.S)
    for s in done:
        open(f'sites/{county}/org/{s}.html', 'w', encoding='utf-8').write(unlink_missing(open(f'{out_dir}/{s}.html', encoding='utf-8').read()))
    json.dump(mp, open(f'sites/{county}/data/org-pages-{county}.json', 'w'), indent=0)
print(json.dumps({'built': len(done), 'held': len(held), 'refused': refused, 'listing_links': len(mp), 'published': PUBLISH}))

# Dec 24: disclaimer line on every wiki page (Dan's rule)
import subprocess as _sp, sys as _sys
_sp.run([_sys.executable, __import__('os').path.join(ROOT, 'tools', 'wiki_disclaimer.py')] + ([county] if 'county' in dir() and isinstance(globals().get('county'), str) else []), check=False)
