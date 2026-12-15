#!/usr/bin/env python3
"""Step-by-step answer pages for resident situations (Maxine's situation research).
Reads staging/answers/*.json (list of {slug,title,summary,steps,contacts,sources,queries,caution,checked}),
writes sites/<county>/answers/<slug>.html + answers/index.html + data/answers.json (for the search shortcut)."""
import glob, html, json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'news')); import news
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
CRISIS = re.compile(r'(?<!\d)(911|988|741741)(?!\d)')
e = lambda s: html.escape(str(s or ''), quote=True)
def md(s):
    s = e(s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', lambda m: f'<a href="{m.group(2)}" rel="nofollow noopener">{m.group(1)}</a>', s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', s)
    return re.sub(r'(?<![\d-])(\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4})(?![\d])', lambda m: f'<a href="tel:+1{re.sub(r"[^0-9]","",m.group(1))}">{m.group(1)}</a>', s)
# Place pages <-> situations (Otis, Dec 15, 2026). staging/answers/place-links.json maps each answer
# to the Hub shelves (lane--sub) whose places can help. Answer pages list a few places from those
# shelves; data/situation-links.json is the reverse map the place page reads.
NOCRISIS = re.compile(r'crisis (text )?line|lifeline|hotline|suicide|(?<!\d)(911|988|741741)(?!\d)', re.I)
def load_links():
    p = 'staging/answers/place-links.json'
    if not os.path.exists(p): return {}
    m = json.load(open(p, encoding='utf-8')); m.pop('_about', None); return m
STOP = set('a an and are as at be but by can do does for from get got has have how i if in into is it its me my no not of on or our out so that the their them then there they this to too up us was we what when where who why will with won wont you your new york ny county help need still says said cant can\'t dont don\'t after before about without'.split())
def words(t): return {w[:6] for w in re.findall(r"[a-z]{3,}", str(t or '').lower()) if w not in STOP}
def places_for(c, links, A=()):
    """answer slug -> up to 5 [id, name, town] from its shelves. A place must share words with the answer's
    title/queries (so a noisy shelf can't put an unrelated place on the page); home-shelf and richer records first."""
    mp = f'masters/{c}.json'
    if not links or not os.path.exists(mp): return {}
    kw = {x['slug']: words(x['title'] + ' ' + ' '.join(x.get('queries') or [])) for x in A}
    by = {}
    for r in json.load(open(mp, encoding='utf-8')):
        if r.get('pulled') or r.get('hide_street') or not r.get('id') or not r.get('name'): continue
        if NOCRISIS.search(' '.join(str(r.get(k) or '') for k in ('name', 'what', 'description', 'phone'))): continue
        hs = f"{slug(r.get('lane'))}--{slug(r.get('sub') or r.get('category'))}" if r.get('lane') and (r.get('sub') or r.get('category')) else ''
        rich = bool(r.get('services') or r.get('hours') or r.get('schedule') or (r.get('who') or '').strip() or r.get('apply') or len((r.get('overview') or '').strip()) >= 100)
        rw = words(' '.join(str(r.get(k) or '') for k in ('name', 'what', 'overview', 'services', 'who')))
        for s in set((r.get('shelves') or []) + ([hs] if hs else [])):
            by.setdefault(s, []).append((s == hs, rich, bool(r.get('phone')), str(r['name']).lower(), rw, r))
    out = {}
    for a, shelves in links.items():
        want = kw.get(a, set()); cand = {}
        for s in shelves:
            for home, rich, ph, nm, rw, r in by.get(s, []):
                hit = len(want & rw)
                if hit < 2: continue
                sc = (hit + (1 if home else 0) + (1 if rich else 0), ph, -len(nm))
                if nm not in cand or sc > cand[nm][0]: cand[nm] = (sc, r)
        pick = [[r['id'], r['name'], r.get('town') or ''] for sc, r in sorted(cand.values(), key=lambda t: (t[0], t[1]['id']), reverse=True)[:5]]
        if pick: out[a] = pick
    return out
def slug(s): return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', str(s or '').lower().replace('&', 'and'))).strip('-')
def shelf_name(s): return (s.split('--')[1] if '--' in s else s).replace('-', ' ')
def page(c, a, places=None, shelves=None):
    N = NAMES[c]
    head = news.HEAD.replace('__COUNTY__', N).replace(f'<title>Place · {N} Resources Hub</title>', f'<title>{e(a["title"])} · {N} Resources Hub</title>').replace(f'content="A place in {N} County, NY, from the {N} Resources Hub."', f'content="{e(a["summary"])}"')
    b = [f'<main class="wk"><div class="wk-page" id="top"><p class="crumb"><a href="/">← Home</a> · <a href="/answers/">Step-by-step answers</a> · <a href="/situations/index.html">All situations</a></p>',
         f'<h1>{e(a["title"])}</h1><p class="lead">{md(a["summary"])}</p>',
         '<p class="thin">If anyone is in danger right now, use the emergency help at the top of any Hub page.</p><ol class="steps">']
    for s in a['steps']: b.append(f'<li><h2>{e(s["heading"])}</h2><p>{md(s["body"])}</p></li>')
    b.append('</ol>')
    con = (a.get('contacts') or {}).get(c) or []
    if con:
        b.append(f'<h2>Who to contact in {N} County</h2><ul class="con">')
        for x in con:
            _m = re.search(r'(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)', x.get('phone') or '')
            ph = (f' · <a href="tel:+1{_m.group(1)}{_m.group(2)}{_m.group(3)}">{e(x["phone"])}</a>' if _m else f' · {e(x["phone"])}') if x.get('phone') else ''
            nm = f'<a href="{e(x["url"])}" rel="nofollow noopener">{e(x["name"])}</a>' if x.get('url') else e(x['name'])
            b.append(f'<li>{nm}{ph}</li>')
        b.append('</ul>')
    if places:
        b.append(f'<h2>Places in {N} County that may help</h2><ul class="con">' + ''.join(f'<li><a href="/place/{e(i)}">{e(n)}</a>' + (f' · {e(t)}' if t else '') + '</li>' for i, n, t in places) + '</ul>')
        b.append('<p><small>Picked by type of service from the Hub\'s listings, not checked for this exact problem. Call first and ask if they handle it. More on the shelf: ' + ' · '.join(f'<a href="/sub/{e(s)}.html">{e(shelf_name(s))}</a>' for s in (shelves or [])) + '</small></p>')
    if a.get('caution'): b.append(f'<p><small>{md(a["caution"])}</small></p>')
    if a.get('sources'): b.append('<details class="nav"><summary>Sources</summary><ol class="refs">' + ''.join(f'<li><a href="{e(u)}" rel="nofollow noopener">{e(u)}</a></li>' for u in a['sources']) + '</ol></details>')
    b.append(f'<p><small>Researched by Maxine for the Hub crew · checked {e(a.get("checked"))} · published routes are not a promise of a result; call ahead.</small></p></div></main>')
    st = '<style>.wk ol.steps{padding-left:1.2rem}.wk ol.steps h2{font-family:Georgia,serif;font-size:1.2rem;margin:.8rem 0 .2rem}.wk ul.con li{margin:.3rem 0}</style>'
    return head.replace('</head>', st + '</head>') + '<body>' + ''.join(b) + news.TAIL
def build(c):
    A = []
    for f in sorted(glob.glob('staging/answers/*.json')):
        if os.path.basename(f) == 'place-links.json': continue
        A += json.load(open(f, encoding='utf-8'))
    A = [a for a in A if not CRISIS.search(json.dumps(a))]
    d = f'sites/{c}/answers'; os.makedirs(d, exist_ok=True)
    links = load_links(); P = places_for(c, links, A)
    for a in A: open(f'{d}/{a["slug"]}.html', 'w', encoding='utf-8').write(page(c, a, P.get(a['slug']), links.get(a['slug'], [])))
    rev = {}
    for a in sorted(A, key=lambda x: x['title']):
        for x in links.get(a['slug'], []): rev.setdefault(x, []).append([a['slug'], a['title']])
    json.dump(rev, open(f'sites/{c}/data/situation-links.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    N = NAMES[c]
    head = news.HEAD.replace('__COUNTY__', N).replace(f'<title>Place · {N} Resources Hub</title>', f'<title>Step-by-step answers · {N} Resources Hub</title>')
    li = ''.join(f'<li><a href="/answers/{a["slug"]}.html"><b>{e(a["title"])}</b></a><br><small>{e(a["summary"])}</small></li>' for a in sorted(A, key=lambda x: x['title']))
    open(f'{d}/index.html', 'w', encoding='utf-8').write(head + '<body><main class="wk"><div class="wk-page" id="top"><p class="crumb"><a href="/">← Home</a> · <a href="/situations/index.html">All situations</a></p><h1>Step-by-step answers</h1><p class="lead">Hard situations, one clear page each: what to do first, who to contact in ' + N + ' County, and the sources.</p><ul class="news" style="list-style:none;padding:0">' + li + '</ul></div></main>' + news.TAIL)
    json.dump([{'slug': a['slug'], 'title': a['title'], 'queries': a.get('queries', [])} for a in A], open(f'sites/{c}/data/answers.json', 'w', encoding='utf-8'), ensure_ascii=False)
    sp = f'sites/{c}/situations/index.html'; s = open(sp, encoding='utf-8').read()
    if 'id="answers-door"' not in s:
        k = s.find('<h1'); k = s.find('</h1>', k) + 5 if k >= 0 else s.find('<main') 
        s = s[:k] + '<p id="answers-door" style="margin:8px 0"><a class="brhg-pill" href="/answers/">Step-by-step answers for hard situations (locked out, voucher problems, benefits stuck) →</a></p>' + s[k:]
        open(sp, 'w', encoding='utf-8').write(s)
    print(json.dumps({'county': c, 'answers': len(A), 'with_places': len(P), 'shelves_linked': len(rev)}))
if __name__ == '__main__': build(sys.argv[1])
