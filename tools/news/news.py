#!/usr/bin/env python3
"""Yesterday's News: check a staged edition and render it into a Hub.
  python3 tools/news/news.py check  <edition.json>          -> prints problems; exit 1 if it can't publish
  python3 tools/news/news.py build  <county> [news_date]     -> renders the newest ready edition (or that date)
Staged editions live in staging/news/<county>/<news_date>.json (the news day = the day before publishing)."""
import datetime as dt, glob, html, json, os, re, sys
COUNTIES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
SECTIONS = ['Local', 'Government', 'Schools', 'Safety', 'Weather', 'Health', 'Community', 'Business', 'Sports', 'High School Sports', 'Other']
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
CSS = """
.ppr{background:#efe7cf;background-image:radial-gradient(#e7dcbd 1px,transparent 1px);background-size:5px 5px;padding:18px 10px 30px;font-family:Georgia,'Times New Roman',serif;color:#1c1710}
.ppr .sheet{max-width:1060px;margin:0 auto;background:#f8f2dd;border:2px solid #1c1710;box-shadow:0 2px 0 #1c1710,0 14px 34px rgba(28,23,16,.25);padding:20px 22px 14px}
.ppr a{color:#1c1710}
.ppr .crumb{font:12px/1.4 system-ui,sans-serif;color:#5a5344;margin:0 0 10px}
.ppr .crumb a{color:#5a5344}
.ppr .strip{display:flex;gap:10px;align-items:stretch;border-top:3px solid #1c1710;border-bottom:1px solid #1c1710;padding:6px 0;font-family:'Playfair Display',Georgia,serif}
.ppr .strip .cell{flex:1;text-align:center;font-size:12.5px;letter-spacing:.04em;text-transform:uppercase}
.ppr .strip .free{flex:0 0 auto;border:2px solid #1c1710;padding:2px 10px;font-weight:900;font-size:15px;align-self:center}
.ppr .mast{text-align:center;padding:10px 0 2px}
.ppr .mast h1{font-family:'UnifrakturMaguntia','Playfair Display',Georgia,serif;font-weight:400;font-size:clamp(44px,8.5vw,84px);line-height:1;margin:2px 0 4px;color:#14100a}
.ppr .motto{display:flex;justify-content:space-between;gap:8px;font-style:italic;font-family:'IM Fell English',Georgia,serif;font-size:14.5px;color:#3d3627;border-bottom:3px double #1c1710;padding-bottom:8px}
.ppr .dateline{text-align:center;font-family:'Playfair Display',Georgia,serif;font-size:15px;letter-spacing:.05em;text-transform:uppercase;padding:7px 0 2px}
.ppr .rule-orn{text-align:center;font-size:15px;letter-spacing:.6em;color:#1c1710;padding:2px 0 8px}
.ppr .boxes{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}
.ppr .box{border:2px solid #1c1710;background:#fbf6e6;padding:9px 12px 10px;min-width:0}
.ppr .box h3{font-family:'Playfair Display',Georgia,serif;font-size:13px;letter-spacing:.14em;text-transform:uppercase;text-align:center;margin:0 0 7px;border-bottom:1px solid #1c1710;padding-bottom:5px}
.ppr .box p{margin:.25rem 0;font-size:14.5px;line-height:1.45}
.ppr .box small{color:#5a5344}
.ppr .stripbox{flex:1 1 200px}
.ppr .radio td{font-size:14px;padding:1px 4px;vertical-align:top}
.ppr .inside{font:13px/1.5 system-ui,sans-serif;text-align:center;color:#5a5344;margin:4px 0 10px}
.ppr .inside a{color:#3d3627;text-decoration:none;border-bottom:1px dotted #8a7f63;margin:0 4px;white-space:nowrap}
.ppr .main{display:grid;grid-template-columns:1fr 320px;gap:14px;align-items:start}
.ppr .lead h2,.ppr .box h2{font-family:'Playfair Display',Georgia,serif;font-weight:900}
.ppr .lead{border:2px solid #1c1710;background:#fbf6e6;padding:12px 16px 8px}
.ppr .lead h2{font-size:15px;letter-spacing:.16em;text-transform:uppercase;text-align:center;margin:0 0 4px;border-bottom:3px double #1c1710;padding-bottom:6px}
.ppr .story{border-bottom:1px solid #cfc39f;padding:9px 0}
.ppr .story:last-child{border-bottom:none}
.ppr .story h4{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:21px;line-height:1.2;margin:0 0 3px}
.ppr .story h4 a{text-decoration:none}
.ppr .story h4 a:hover{text-decoration:underline}
.ppr .story.first h4{font-size:29px;font-weight:900}
.ppr .story .meta{font:12px/1.4 system-ui,sans-serif;color:#5a5344;text-transform:uppercase;letter-spacing:.05em}
.ppr .story p{margin:.3rem 0 .1rem;font-size:15.5px;line-height:1.5}
.ppr .rail{display:grid;gap:10px}
.ppr .pic img{width:100%;height:auto;display:block;border:1px solid #1c1710}
.ppr .pic .cap{font-size:13.5px;font-style:italic;font-family:'IM Fell English',Georgia,serif;margin-top:6px;line-height:1.4}
.ppr .funny img{width:100%;height:auto;display:block}
.ppr .trivia .a{border-top:1px dotted #8a7f63;margin-top:6px;padding-top:6px}
.ppr .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.ppr .grid .story h4{font-size:17.5px}
.ppr .grid .story p{font-size:14.5px}
.ppr .brief{font-size:14.5px;margin:.2rem 0}
.ppr .coupon{border:2.5px dashed #8a2a1d;background:#fdf8ea;margin-top:12px;padding:10px 16px 12px;position:relative}
.ppr .coupon h3{font-family:'Playfair Display',Georgia,serif;text-align:center;letter-spacing:.14em;text-transform:uppercase;font-size:14px;margin:0 0 6px;color:#8a2a1d}
.ppr .coupon .deal{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:19px;text-align:center;line-height:1.3;margin:2px 0 8px}
.ppr .coupon table{margin:0 auto;font-size:14.5px}
.ppr .coupon td{padding:1.5px 8px;vertical-align:top}
.ppr .coupon td.k{font-family:'Playfair Display',Georgia,serif;font-weight:700;text-transform:uppercase;font-size:12px;letter-spacing:.08em;white-space:nowrap;padding-top:4px}
.ppr .coupon .fine{text-align:center;font-size:12.5px;color:#5a5344;font-style:italic;margin-top:7px}
.ppr .arch{margin-top:14px;border-top:3px double #1c1710;padding-top:8px;font:13.5px/1.6 system-ui,sans-serif}
.ppr .foot{margin-top:10px;border-top:1px solid #1c1710;padding-top:8px;font:12.5px/1.55 system-ui,sans-serif;color:#5a5344;text-align:center}
@media (max-width:820px){.ppr .main{grid-template-columns:1fr}.ppr .grid{grid-template-columns:1fr}.ppr .motto{flex-direction:column;text-align:center;gap:2px}.ppr .strip{flex-wrap:wrap}}
"""


def _asset_uri(c, src):
    """Inline a news asset as a data URI when the file sits in the local tree
    (the GitHub connector carries text only, so pictures ride inside the page)."""
    import base64
    p = os.path.join('sites', c, 'news', src)
    if os.path.exists(p):
        return 'data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
    return src

def _item_html(i, first=False, compact=False):
    t = str(i.get('published'))[11:16]
    meta = ' · '.join(x for x in [e(i.get('town')), e(i['source']), (t and e(t))] if x)
    cls = 'story first' if first else 'story'
    s = f'<div class="{cls}"><h4><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a></h4><div class="meta">{meta}</div>'
    if i.get('summary') and not compact:
        s += f'<p>{e(i["summary"])}</p>'
    return s + '</div>'

def render(c, ed, keep, archive):
    nd = dt.date.fromisoformat(ed['news_date']); pd = dt.date.fromisoformat(ed['publish_date']); N = COUNTIES[c]
    ex = ed.get('extras') or {}
    thin = len(keep) <= 3
    B = []
    B.append('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">')
    B.append(f"<title>Yesterday's News · {e(long(nd))} · {N} Resources Hub</title>")
    B.append(f'<meta name="description" content="Yesterday\'s News for {N} County, NY: {e(long(nd))}. Headlines with links to their sources.">')
    B.append('<link rel="stylesheet" href="/assets/brh-royal-base.css">')
    B.append('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')
    B.append('<link href="https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Playfair+Display:ital,wght@0,500;0,700;0,900;1,500&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet">')
    B.append(f'<style>{CSS}</style></head><body>')
    B.append('<div class="ppr"><div class="sheet">')
    B.append(f'<p class="crumb"><a href="/">← {N} Resources Hub — Home</a> · <a href="/news/">Yesterday\'s News — all editions</a></p>')
    wx = ex.get('weather_box') or {}
    B.append('<div class="strip"><div class="free">Free</div>'
             f'<div class="cell">{N} County, New York</div>'
             f'<div class="cell">{e(wx.get("line", "")) if wx else "Yesterday\'s news, gathered nightly"}</div>'
             '<div class="free">No. ' + str(nd.day) + '</div></div>')
    B.append('<div class="mast"><h1>Yesterday&rsquo;s News</h1></div>')
    B.append(f'<div class="motto"><span>All the news from yesterday</span><span>Gathered nightly, printed by midnight</span><span>Read it with your coffee</span></div>')
    B.append(f'<div class="dateline">{e(long(nd))} &nbsp;·&nbsp; {N} County Edition &nbsp;·&nbsp; Published {e(pd.strftime("%B"))} {pd.day}, {pd.year}</div>')
    B.append('<div class="rule-orn">❦ ❦ ❦</div>')
    # strip boxes: weather / radio / almanac — each only when the data exists
    strip = []
    if wx:
        strip.append(f'<div class="box stripbox"><h3>The Weather</h3><p><b>{e(wx.get("town",""))}</b> — {e(wx.get("line",""))}</p></div>')
    if ex.get('radio'):
        def _nm(r):
            return f'<a href="{e(r[3])}">{e(r[0])}</a>' if len(r) > 3 and r[3] else e(r[0])
        rows = ''.join(f'<tr><td><b>{_nm(r)}</b></td><td>{e(r[1])}</td><td><small>{e(r[2])}</small></td></tr>' for r in ex['radio'])
        strip.append(f'<div class="box stripbox"><h3>On the Radio</h3><table class="radio">{rows}</table></div>')
    if ex.get('almanac'):
        a = ex['almanac']
        strip.append(f'<div class="box stripbox"><h3>Almanac — Today</h3><p>Sunrise <b>{e(a["sunrise"])}</b> · Sunset <b>{e(a["sunset"])}</b><br>Daylight: {e(a["daylight"])} over {e(a["town"])}</p></div>')
    if strip:
        B.append('<div class="boxes">' + ''.join(strip) + '</div>')
    # place items
    big = [i for i in keep if i.get('grade', 'B') == 'A' and i.get('section') != 'Weather']
    rest = [i for i in keep if i not in big]
    if not big and rest:
        big, rest = rest[:2], rest[2:]
    wx_items = [i for i in rest if i.get('section') == 'Weather']
    if wx:
        rest = [i for i in rest if i.get('section') != 'Weather']
    elif wx_items:
        pass
    present = []
    if big: present.append('Big Stories')
    secs_present = [s for s in SECTIONS if any(i.get('section') == s for i in rest)]
    present += secs_present
    if ex.get('coupon'): present.append('Stretch Your Dollar')
    B.append('<p class="inside">Inside today: ' + ' · '.join(f'<a href="#sec-{slug}">{s}</a>' for s, slug in [(s, re.sub(r"[^a-z0-9]+", "-", s.lower())) for s in present]) + '</p>')
    rail = []
    pic = ex.get('picture')
    if pic:
        rail.append(f'<div class="box pic"><h3>The Daily Picture</h3><img src="{e(_asset_uri(c, pic["src"]))}" alt="Black and white newspaper illustration"><p class="cap">{e(pic.get("caption",""))}</p><p><small>{e(pic.get("credit","Illustration"))} — an illustration, not a photograph.</small></p></div>')
    if ex.get('funny'):
        f = ex['funny']
        rail.append(f'<div class="box funny"><h3>The Daily Funny</h3><img src="{e(_asset_uri(c, f["src"]))}" alt="The Daily Funny cartoon"><p><small>By {e(f.get("credit",""))}</small></p></div>')
    if ex.get('trivia'):
        t = ex['trivia']
        rail.append(f'<div class="box trivia"><h3>Daily Trivia</h3><p>{e(t["q"])}</p><p class="a"><b>Answer:</b> {e(t["a"])}</p></div>')
    if ex.get('ny_scores'):
        rows = ''.join(f'<p><small><b>{e(s["league"])} · {e(s["day"])}</b></small><br>{e(s["text"])}</p>' for s in ex['ny_scores'])
        rail.append(f'<div class="box"><h3>New York Scores</h3>{rows}</div>')
    if ex.get('on_this_day'):
        rows = ''.join(f'<p><b>{e(o["year"])}</b> — {e(o["text"])}</p>' for o in ex['on_this_day'])
        rail.append(f'<div class="box"><h3>On This Day</h3>{rows}</div>')
    lead = '<div class="lead" id="sec-big-stories"><h2>Big Stories</h2>' + ''.join(_item_html(i, first=(n == 0)) for n, i in enumerate(big)) + '</div>' if big else ''
    boxes = []
    for s in SECTIONS:
        its = [i for i in rest if i.get('section') == s]
        if not its: continue
        slug = re.sub(r"[^a-z0-9]+", "-", s.lower())
        inner = ''.join(_item_html(i, compact=(i.get('grade', 'B') == 'C')) for i in its)
        boxes.append(f'<div class="box" id="sec-{slug}"><h3>{e(s)}</h3>{inner}</div>')
    leftcol = lead + ''.join(boxes)
    if thin and rail:
        B.append('<div class="boxes" style="display:block">' + rail[0] + '</div>')
        B.append(f'<div class="main"><div>{leftcol}</div><div class="rail">' + ''.join(rail[1:]) + '</div></div>')
    else:
        B.append(f'<div class="main"><div>{leftcol}</div><div class="rail">' + ''.join(rail) + '</div></div>')
    if ex.get('coupon'): present.append('Stretch Your Dollar')
    B.append('<p class="inside">Inside today: ' + ' · '.join(f'<a href="#sec-{slug}">{s}</a>' for s, slug in [(s, re.sub(r"[^a-z0-9]+", "-", s.lower())) for s in present]) + '</p>')
    rail = []
    pic = ex.get('picture')
    if pic:
        rail.append(f'<div class="box pic"><h3>The Daily Picture</h3><img src="{e(_asset_uri(c, pic["src"]))}" alt="Black and white newspaper illustration"><p class="cap">{e(pic.get("caption",""))}</p><p><small>{e(pic.get("credit","Illustration"))} — an illustration, not a photograph.</small></p></div>')
    if ex.get('funny'):
        f = ex['funny']
        rail.append(f'<div class="box funny"><h3>The Daily Funny</h3><img src="{e(_asset_uri(c, f["src"]))}" alt="The Daily Funny cartoon"><p><small>By {e(f.get("credit",""))}</small></p></div>')
    if ex.get('trivia'):
        t = ex['trivia']
        rail.append(f'<div class="box trivia"><h3>Daily Trivia</h3><p>{e(t["q"])}</p><p class="a"><b>Answer:</b> {e(t["a"])}</p></div>')
    if ex.get('ny_scores'):
        rows = ''.join(f'<p><small><b>{e(s["league"])} · {e(s["day"])}</b></small><br>{e(s["text"])}</p>' for s in ex['ny_scores'])
        rail.append(f'<div class="box"><h3>New York Scores</h3>{rows}</div>')
    if ex.get('on_this_day'):
        rows = ''.join(f'<p><b>{e(o["year"])}</b> — {e(o["text"])}</p>' for o in ex['on_this_day'])
        rail.append(f'<div class="box"><h3>On This Day</h3>{rows}</div>')
    lead = '<div class="lead" id="sec-big-stories"><h2>Big Stories</h2>' + ''.join(_item_html(i, first=(n == 0)) for n, i in enumerate(big)) + '</div>' if big else ''
    if thin and rail:
        B.append('<div class="boxes" style="display:block">' + rail[0] + '</div>')
        B.append(f'<div class="main"><div>{lead}</div><div class="rail">' + ''.join(rail[1:]) + '</div></div>')
    else:
        B.append(f'<div class="main"><div>{lead}</div><div class="rail">' + ''.join(rail) + '</div></div>')
    boxes = []
    for s in SECTIONS:
        its = [i for i in rest if i.get('section') == s]
        if not its: continue
        slug = re.sub(r"[^a-z0-9]+", "-", s.lower())
        inner = ''.join(_item_html(i, compact=(i.get('grade', 'B') == 'C')) for i in its)
        boxes.append(f'<div class="box" id="sec-{slug}"><h3>{e(s)}</h3>{inner}</div>')
    if boxes:
        B.append('<div class="grid">' + ''.join(boxes) + '</div>')
    if ex.get('coupon'):
        cp = ex['coupon']
        B.append('<div class="coupon" id="sec-stretch-your-dollar"><h3>✂ &nbsp;Stretch Your Dollar&nbsp; ✂</h3>'
                 f'<p class="deal">{e(cp["save"])}</p><table>'
                 f'<tr><td class="k">Who</td><td>{e(cp["who"])}</td></tr>'
                 f'<tr><td class="k">Who qualifies</td><td>{e(cp["qualifies"])}</td></tr>'
                 f'<tr><td class="k">Bring</td><td>{e(cp["id"])}</td></tr></table>'
                 '<p class="fine">A deal we found and checked — not a coupon. The park&rsquo;s own terms decide at the gate.</p></div>')
    if archive:
        B.append('<details class="arch"><summary>Earlier editions</summary><ul>' + ''.join(f'<li><a href="/news/{d}.html">{e(long(dt.date.fromisoformat(d)))}</a></li>' for d in archive[:60]) + '</ul></details>')
    B.append(f'<p class="foot">Edition by {e(ed.get("edition_by") or "the Hub crew")} · {len(keep)} items · Headlines belong to their sources — each one links to the full story there. The Hub gathers and lays out the news; it does not write it.<br>Yesterday&rsquo;s News is gathered and published nightly at midnight.</p>')
    B.append('</div></div>')
    B.append(TAIL)
    return ''.join(B)

LINK = '<p id="news-door" style="max-width:1100px;margin:6px auto 0;text-align:center"><a class="brhg-pill" href="/news/">📰 Yesterday\'s News — fresh every night at midnight</a></p>'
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
