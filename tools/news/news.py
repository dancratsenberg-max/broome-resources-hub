#!/usr/bin/env python3
"""Yesterday's News: check a staged edition and render it into a Hub.
  python3 tools/news/news.py check  <edition.json>          -> prints problems; exit 1 if it can't publish
  python3 tools/news/news.py build  <county> [news_date]     -> renders the newest ready edition (or that date)
Staged editions live in staging/news/<county>/<news_date>.json (the news day = the day before publishing)."""
import datetime as dt, glob, html, json, os, re, sys
COUNTIES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
SECTIONS = ['Local', 'Government', 'Schools', 'Safety', 'Weather', 'Health', 'Community', 'Business', 'Sports', 'Other']
GRADES = {'A': 'Top stories', 'B': 'Also yesterday', 'C': 'In brief'}
CRISIS = re.compile(r'(?<!\d)(911|988|741741)(?!\d)')      # crisis numbers live only in the crisis block and Safety page
e = lambda s: html.escape(str(s or ''), quote=True)
def check(ed):
    p = []; hard = False
    if ed.get('label') != "Yesterday's News": p.append('label must be "Yesterday\'s News"'); hard = True
    if ed.get('county') not in COUNTIES: p.append('county must be broome, tioga or jefferson'); hard = True
    try:
        nd = dt.date.fromisoformat(ed.get('news_date', '')); pd = dt.date.fromisoformat(ed.get('publish_date', ''))
        if pd - nd != dt.timedelta(days=1): p.append('publish_date must be the day after news_date'); hard = True
    except Exception: p.append('news_date and publish_date must be YYYY-MM-DD'); hard = True; nd = None
    if ed.get('status') not in ('ready', 'hold'): p.append('status must be ready or hold'); hard = True
    keep = []
    for i, it in enumerate(ed.get('items') or [], 1):
        why = []
        for k in ('headline', 'source', 'url', 'published'):
            if not str(it.get(k) or '').strip(): why.append(f'missing {k}')
        if it.get('url') and not str(it['url']).startswith('https://'): why.append('url must start with https://')
        if nd and it.get('published') and not str(it['published']).startswith(nd.isoformat()): why.append(f'published is not {nd.isoformat()} (only yesterday\'s news)')
        if it.get('grade', 'B') not in GRADES: why.append('grade must be A, B or C')
        if len(str(it.get('summary') or '')) > 320: why.append('summary over 320 characters (keep it short, own words)')
        if CRISIS.search(str(it.get('headline', '')) + ' ' + str(it.get('summary', ''))): why.append('mentions 911/988/741741 — crisis numbers stay in the crisis block; hold this item')
        if why: p.append(f'item {i} left out: ' + '; '.join(why))
        else: keep.append(it)
    if not keep and not hard: p.append('no publishable items'); hard = True
    return hard, p, keep
PAGE = open(os.path.join(os.path.dirname(__file__), '..', 'place_view.html'), encoding='utf-8').read()
HEAD = PAGE.split('<body>')[0]
TAIL = PAGE[PAGE.index('<button type="button" id="brh-quick-exit"'):]
TAIL = TAIL[:TAIL.index('</script>') + 9] + '\n<script src="/assets/signin-bar.js" defer></script></body></html>'
def long(d): return d.strftime('%A, %B ') + str(d.day) + d.strftime(', %Y')
def render(c, ed, keep, archive):
    nd = dt.date.fromisoformat(ed['news_date']); pd = dt.date.fromisoformat(ed['publish_date']); N = COUNTIES[c]
    head = HEAD.replace('__COUNTY__', N).replace(f'<title>Place · {N} Resources Hub</title>', f"<title>Yesterday's News · {e(long(nd))} · {N} Resources Hub</title>").replace(f'content="A place in {N} County, NY, from the {N} Resources Hub."', f'content="Yesterday\'s News for {N} County, NY: {e(long(nd))}. Headlines with links to their sources."')
    body = [f'<main class="wk"><div class="wk-page" id="top"><p class="crumb"><a href="/">← Home</a> · <a href="/news/">Yesterday\'s News</a></p>',
            f"<h1>Yesterday's News</h1><p class=\"lead\"><b>{e(long(nd))}</b> · {N} County · published {e(pd.strftime('%b'))} {pd.day} at 6:30 AM</p>",
            '<p class="thin">Headlines from local outlets and offices, gathered and graded by the Hub crew. Each item links to its source; read the full story there. The Hub does not write or check the news itself.</p>']
    for g, gt in GRADES.items():
        its = [i for i in keep if i.get('grade', 'B') == g]
        if not its: continue
        its.sort(key=lambda i: (SECTIONS.index(i.get('section')) if i.get('section') in SECTIONS else 99, str(i.get('published'))))
        body.append(f'<h2>{gt}</h2><ul class="news">')
        for i in its:
            t = str(i.get('published'))[11:16]
            meta = ' · '.join(x for x in [e(i.get('section')), e(i.get('town')), e(i['source']), (t and e(t))] if x)
            body.append(f'<li><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank"><b>{e(i["headline"])}</b></a><br><small>{meta}</small>'
                        + (f'<p>{e(i["summary"])}</p>' if i.get('summary') else '') + '</li>')
        body.append('</ul>')
    if archive:
        body.append('<details class="nav"><summary>Earlier editions</summary><ul>' + ''.join(f'<li><a href="/news/{d}.html">{e(long(dt.date.fromisoformat(d)))}</a></li>' for d in archive[:60]) + '</ul></details>')
    body.append(f'<p><small>Edition by {e(ed.get("edition_by") or "the Hub crew")} · {len(keep)} items · Yesterday\'s News is published every morning at 6:30.</small></p></div></main>')
    style = '<style>.wk ul.news{list-style:none;padding:0}.wk ul.news li{border-top:1px solid #e2e5ea;padding:.6rem 0}.wk ul.news p{margin:.2rem 0 0}.wk h2{font-family:Georgia,serif;margin:1.2rem 0 .2rem}</style>'
    return head.replace('</head>', style + '</head>') + '<body>' + ''.join(body) + TAIL
LINK = '<p id="news-door" style="max-width:1100px;margin:6px auto 0;text-align:center"><a class="brhg-pill" href="/news/">📰 Yesterday\'s News — every morning at 6:30</a></p>'
def build(c, want=None):
    eds = []
    for f in sorted(glob.glob(f'staging/news/{c}/*.json')):
        ed = json.load(open(f, encoding='utf-8')); hard, p, keep = check(ed)
        if ed.get('county') == c and not hard and ed.get('status') == 'ready': eds.append((ed['news_date'], ed, keep, p))
    if want: eds = [x for x in eds if x[0] <= want]
    if not eds: print(json.dumps({'county': c, 'published': None, 'reason': 'no ready edition staged'})); return False
    os.makedirs(f'sites/{c}/news', exist_ok=True)
    archive = sorted({x[0] for x in eds}, reverse=True)
    for d, ed, keep, p in eds:
        pg = render(c, ed, keep, [a for a in archive if a != d])
        open(f'sites/{c}/news/{d}.html', 'w', encoding='utf-8').write(pg)
    d, ed, keep, p = eds[-1]
    open(f'sites/{c}/news/index.html', 'w', encoding='utf-8').write(render(c, ed, keep, archive[1:]))
    ip = f'sites/{c}/index.html'; s = open(ip, encoding='utf-8').read()
    if 'id="news-door"' not in s:
        k = s.find('id="people-doors"'); k = s.find('</nav>', k) + len('</nav>') if k >= 0 else s.find('<section')
        s = s[:k] + '\n' + LINK + '\n' + s[k:]; open(ip, 'w', encoding='utf-8').write(s)
    print(json.dumps({'county': c, 'published': d, 'items': len(keep), 'left_out': p}))
    return True
if __name__ == '__main__':
    if sys.argv[1] == 'check':
        ed = json.load(open(sys.argv[2], encoding='utf-8')); hard, p, keep = check(ed)
        print(json.dumps({'can_publish': not hard and ed.get('status') == 'ready', 'items_ok': len(keep), 'problems': p}, indent=1)); sys.exit(1 if hard else 0)
    else: build(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
