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
def page(c, a):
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
    if a.get('caution'): b.append(f'<p><small>{md(a["caution"])}</small></p>')
    if a.get('sources'): b.append('<details class="nav"><summary>Sources</summary><ol class="refs">' + ''.join(f'<li><a href="{e(u)}" rel="nofollow noopener">{e(u)}</a></li>' for u in a['sources']) + '</ol></details>')
    b.append(f'<p><small>Researched by Maxine for the Hub crew · checked {e(a.get("checked"))} · published routes are not a promise of a result; call ahead.</small></p></div></main>')
    st = '<style>.wk ol.steps{padding-left:1.2rem}.wk ol.steps h2{font-family:Georgia,serif;font-size:1.2rem;margin:.8rem 0 .2rem}.wk ul.con li{margin:.3rem 0}</style>'
    return head.replace('</head>', st + '</head>') + '<body>' + ''.join(b) + news.TAIL
def build(c):
    A = []
    for f in sorted(glob.glob('staging/answers/*.json')): A += json.load(open(f, encoding='utf-8'))
    A = [a for a in A if not CRISIS.search(json.dumps(a))]
    d = f'sites/{c}/answers'; os.makedirs(d, exist_ok=True)
    for a in A: open(f'{d}/{a["slug"]}.html', 'w', encoding='utf-8').write(page(c, a))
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
    print(json.dumps({'county': c, 'answers': len(A)}))
if __name__ == '__main__': build(sys.argv[1])
