#!/usr/bin/env python3
"""Yesterday's News: check a staged edition and render it into a Hub.
  python3 tools/news/news.py check  <edition.json>          -> prints problems; exit 1 if it can't publish
  python3 tools/news/news.py build  <county> [news_date]     -> renders the newest ready edition (or that date)
Staged editions live in staging/news/<county>/<news_date>.json (the news day = the day before publishing).

Renderer V2 — Flow-First Broadsheet (Scott's spec, Dec 15, 2026):
stories flow in ruled columns; only the ear boxes, the Weather box, On This Day
and the Stretch Your Dollar coupon are boxed. Playfair Display nameplate (no
blackletter). Daily Picture / Daily Funny ride inside the page as data URIs —
the build verifies each asset file exists and is non-empty before writing the
page, and every <img> carries an onerror swap to a visible newsprint fallback
card, never bare alt text."""
import datetime as dt, glob, html, json, os, re, sys, urllib.parse
COUNTIES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
SECTIONS = ['Local', 'Government', 'Schools', 'Safety', 'Weather', 'Health', 'Community', 'Business', 'Sports', 'High School Sports', 'Other']
DISPLAY = {'Government': 'Government & Politics', 'Safety': 'Safety & Courts'}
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
def slug(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip('-')
CSS = """
.ppr{background:#e9e2cf;background-image:radial-gradient(#ddd2b2 1px,transparent 1px);background-size:5px 5px;padding:18px 10px 30px;font-family:'Libre Baskerville',Georgia,'Times New Roman',serif;color:#191715}
.ppr .sheet{max-width:1180px;margin:0 auto;background:#f3ede0;border:1px solid #b9b09e;box-shadow:0 10px 30px rgba(25,23,21,.22);padding:20px 26px 16px}
.ppr a{color:#191715}
.ppr .crumb{font:12px/1.4 system-ui,sans-serif;color:#5a5344;margin:0 0 10px}
.ppr .crumb a{color:#5a5344}
.ppr .mastwrap{display:grid;grid-template-columns:190px 1fr 190px;gap:14px;align-items:center;padding-bottom:8px}
.ppr .ear{border:1px solid #191715;background:#ebe3d1;padding:6px 8px;font:11px/1.35 system-ui,sans-serif;text-align:center;text-transform:uppercase;letter-spacing:.05em}
.ppr .ear strong{display:block;font-size:12.5px;margin-bottom:2px}
.ppr .mast{text-align:center}
.ppr .mast h1{font-family:'Playfair Display','Times New Roman',Georgia,serif;font-weight:900;font-size:clamp(40px,7vw,72px);line-height:1.02;letter-spacing:.01em;word-spacing:.06em;margin:0;color:#14100a}
.ppr .folio{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;border-top:3px double #191715;border-bottom:1px solid #191715;padding:6px 2px;font:11.5px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.07em}
.ppr .motto{display:flex;justify-content:space-between;gap:8px;font-style:italic;font-size:13.5px;color:#4a453e;border-bottom:1px solid rgba(25,23,21,.28);padding:6px 2px 8px}
.ppr .inside{font:12.5px/1.6 system-ui,sans-serif;text-align:center;color:#4a453e;margin:8px 0 2px}
.ppr .inside a{color:#191715;text-decoration:none;border-bottom:1px dotted #8a7f63;margin:0 4px;white-space:nowrap}
.ppr .strip{display:flex;gap:0;margin:10px 0 2px;border-top:2px solid #191715;border-bottom:1px solid rgba(25,23,21,.28)}
.ppr .strip .cell{flex:1;padding:9px 14px;min-width:0}
.ppr .strip .cell + .cell{border-left:1px solid rgba(25,23,21,.28)}
.ppr .strip h3,.ppr .kick{font-family:'Playfair Display',Georgia,serif;font-size:12.5px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;margin:0 0 6px;border-bottom:1.5px solid #191715;padding-bottom:4px}
.ppr .strip p{margin:.25rem 0;font-size:13.5px;line-height:1.45}
.ppr .strip small{color:#4a453e}
.ppr .wxbox{border:1.5px solid #191715;background:#ebe3d1;padding:8px 12px 9px}
.ppr .wxbox h3{border-bottom:1px solid rgba(25,23,21,.4)}
.ppr .radio{border-collapse:collapse;font-size:13px;width:100%}
.ppr .radio td{padding:2px 4px;vertical-align:top;border-bottom:1px dotted rgba(25,23,21,.28)}
.ppr .radio tr:last-child td{border-bottom:none}
.ppr .main{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:0;align-items:start;margin-top:6px}
.ppr .flow{padding-right:20px}
.ppr .rail{border-left:1px solid rgba(25,23,21,.28);padding-left:18px;display:grid;gap:16px;align-content:start}
.ppr .sechead{font-family:'Playfair Display',Georgia,serif;font-size:14px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;margin:16px 0 2px;border-bottom:2px solid #191715;padding-bottom:4px}
.ppr .sechead:first-child{margin-top:4px}
.ppr .story{border-bottom:1px solid rgba(25,23,21,.28);padding:9px 0}
.ppr .story:last-child{border-bottom:none}
.ppr .story h4{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:20px;line-height:1.22;margin:0 0 3px}
.ppr .story h4 a{text-decoration:none}
.ppr .story h4 a:hover{text-decoration:underline}
.ppr .story.first h4{font-size:28px;font-weight:900}
.ppr .story.first p{font-size:15px}
.ppr .story.first p::first-letter{font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:2.6em;line-height:.85;float:left;padding:3px 7px 0 0}
.ppr .story .meta{font:11px/1.4 system-ui,sans-serif;color:#4a453e;text-transform:uppercase;letter-spacing:.05em}
.ppr .story p{margin:.3rem 0 .1rem;font-size:14.5px;line-height:1.5}
.ppr .brief{font-size:13.5px;line-height:1.45;padding:5px 0;border-bottom:1px dotted rgba(25,23,21,.28)}
.ppr .brief:last-child{border-bottom:none}
.ppr .brief a{font-family:'Playfair Display',Georgia,serif;font-weight:700;text-decoration:none}
.ppr .brief a:hover{text-decoration:underline}
.ppr .brief .meta{font:10.5px system-ui,sans-serif;color:#4a453e;text-transform:uppercase;letter-spacing:.05em}
.ppr .scores{font-size:13.5px;line-height:1.5}
.ppr .scores p{margin:.3rem 0}
.ppr .scores .lg{font:10.5px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#4a453e}
.ppr .frame{border:1px solid #191715;padding:5px;background:#ebe3d1}
.ppr .frame img{width:100%;height:auto;display:block;filter:grayscale(100%) contrast(1.12)}
.ppr .cap{font-size:12.5px;font-style:italic;margin-top:6px;line-height:1.4;color:#33302a}
.ppr .caprule{border-bottom:1px solid rgba(25,23,21,.28);padding-bottom:8px}
.ppr .callout{border:1.5px solid #191715;background:#ebe3d1;padding:9px 12px 10px}
.ppr .callout h3{font-family:'Playfair Display',Georgia,serif;font-size:12.5px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;text-align:center;margin:0 0 7px;border-bottom:1px solid rgba(25,23,21,.4);padding-bottom:5px}
.ppr .callout p{margin:.25rem 0;font-size:13.5px;line-height:1.45}
.ppr .trivia .a{border-top:1px dotted #8a7f63;margin-top:6px;padding-top:6px;font-size:13.5px;line-height:1.45}
.ppr .trivia p{margin:.2rem 0;font-size:13.5px;line-height:1.45}
.ppr .picwide{margin:10px 0 2px}
.ppr .coupon{border:2.5px dashed #8a2a1d;background:#fdf8ea;margin-top:16px;padding:10px 16px 12px}
.ppr .coupon h3{font-family:'Playfair Display',Georgia,serif;text-align:center;letter-spacing:.14em;text-transform:uppercase;font-size:14px;margin:0 0 6px;color:#8a2a1d}
.ppr .coupon .deal{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:19px;text-align:center;line-height:1.3;margin:2px 0 8px}
.ppr .coupon table{margin:0 auto;font-size:14px}
.ppr .coupon td{padding:1.5px 8px;vertical-align:top}
.ppr .coupon td.k{font-family:'Playfair Display',Georgia,serif;font-weight:700;text-transform:uppercase;font-size:11.5px;letter-spacing:.08em;white-space:nowrap;padding-top:4px}
.ppr .coupon .fine{text-align:center;font-size:12px;color:#4a453e;font-style:italic;margin-top:7px}
.ppr .arch{margin-top:14px;border-top:3px double #191715;padding-top:8px;font:13px/1.6 system-ui,sans-serif}
.ppr .foot{margin-top:10px;border-top:1px solid #191715;padding-top:8px;font:12px/1.55 system-ui,sans-serif;color:#4a453e;text-align:center}
@media (max-width:900px){.ppr .main{grid-template-columns:1fr}.ppr .flow{padding-right:0}.ppr .rail{border-left:none;padding-left:0;border-top:2px solid #191715;padding-top:12px;margin-top:8px}.ppr .mastwrap{grid-template-columns:1fr}.ppr .strip{flex-direction:column}.ppr .strip .cell + .cell{border-left:none;border-top:1px solid rgba(25,23,21,.28)}.ppr .motto{flex-direction:column;text-align:center;gap:2px}}
"""


def _fallback_uri(title, note):
    """Visible newsprint fallback card (inline SVG) — shown if an image asset
    is missing at build time or fails to load in the reader's browser."""
    svg = ("<svg xmlns='http://www.w3.org/2000/svg' width='800' height='300' viewBox='0 0 800 300'>"
           "<rect width='800' height='300' fill='#ebe3d1'/>"
           "<rect x='16' y='16' width='768' height='268' fill='none' stroke='#191715' stroke-width='2'/>"
           f"<text x='400' y='138' text-anchor='middle' font-family='Georgia,serif' font-size='24' fill='#191715'>{title}</text>"
           f"<text x='400' y='172' text-anchor='middle' font-family='Georgia,serif' font-style='italic' font-size='16' fill='#4a453e'>{note}</text>"
           "</svg>")
    return 'data:image/svg+xml;utf8,' + urllib.parse.quote(svg, safe='')

def _asset_uri(c, src):
    """Inline a news asset as a data URI when the file sits in the local tree
    (the GitHub connector carries text only, so pictures ride inside the page).
    Returns (uri, ok): ok is False when the asset is missing or empty — the
    caller then renders the newsprint fallback card instead of a dead path."""
    import base64
    p = os.path.join('sites', c, 'news', src)
    if os.path.exists(p) and os.path.getsize(p) > 0:
        ext = os.path.splitext(p)[1].lower().lstrip('.')
        mime = {'webp': 'image/webp', 'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'gif': 'image/gif', 'svg': 'image/svg+xml'}.get(ext, 'application/octet-stream')
        return f'data:{mime};base64,' + base64.b64encode(open(p, 'rb').read()).decode(), True
    return None, False

def _img_html(c, block, title, note, alt):
    uri, ok = _asset_uri(c, block['src'])
    fb = _fallback_uri(title, note)
    if ok:
        return f'<img src="{uri}" alt="{e(alt)}" onerror="this.onerror=null;this.src=\'{fb}\'">'
    return f'<img src="{fb}" alt="{e(alt)}">'

def _item_html(i, first=False):
    t = str(i.get('published'))[11:16]
    meta = ' · '.join(x for x in [e(i.get('town')), e(i['source']), (t and e(t))] if x)
    if not str(i.get('summary') or '').strip():
        # No summary on file: a clean one-line brief (headline + source), never a stub box.
        return f'<p class="brief"><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a> <span class="meta">· {meta}</span></p>'
    cls = 'story first' if first else 'story'
    return (f'<div class="{cls}"><h4><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a></h4>'
            f'<div class="meta">{meta}</div><p>{e(i["summary"])}</p></div>')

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
    B.append('<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">')
    B.append(f'<style>{CSS}</style></head><body>')
    B.append('<div class="ppr"><div class="sheet">')
    B.append(f'<p class="crumb"><a href="/">← {N} Resources Hub — Home</a> · <a href="/news/">Yesterday\'s News — all editions</a></p>')
    wx = ex.get('weather_box') or {}
    # masthead: ear boxes + Playfair nameplate (V2 — no blackletter)
    B.append('<div class="mastwrap">'
             f'<div class="ear"><strong>Free · Local Edition</strong>{N} County, New York</div>'
             '<div class="mast"><h1>Yesterday&rsquo;s News</h1></div>'
             f'<div class="ear"><strong>No. {nd.day} · The Weather</strong>{e(wx.get("line", "Yesterday\'s news, gathered nightly"))}</div>'
             '</div>')
    B.append(f'<div class="folio"><span>{e(long(nd))}</span><span>{N} County Edition</span><span>Published {e(pd.strftime("%B"))} {pd.day}, {pd.year}</span></div>')
    B.append('<div class="motto"><span>All the news from yesterday</span><span>Gathered nightly, printed by midnight</span><span>Read it with your coffee</span></div>')
    # place items
    big = [i for i in keep if i.get('grade', 'B') == 'A' and i.get('section') != 'Weather']
    rest = [i for i in keep if i not in big]
    if not big and rest:
        big, rest = rest[:2], rest[2:]
    if wx:
        rest = [i for i in rest if i.get('section') != 'Weather']
    # Inside today — built once, every entry listed once
    present = []
    if big: present.append(('Big Stories', 'sec-big-stories'))
    for s in SECTIONS:
        if any(i.get('section') == s for i in rest): present.append((DISPLAY.get(s, s), 'sec-' + slug(s)))
    if ex.get('ny_scores'): present.append(('New York Scores', 'sec-ny-scores'))
    if ex.get('coupon'): present.append(('Stretch Your Dollar', 'sec-stretch-your-dollar'))
    if present:
        B.append('<p class="inside">Inside today: ' + ' · '.join(f'<a href="#{a}">{e(n)}</a>' for n, a in present) + '</p>')
    # front strip: Weather (boxed) · On the Radio (flow) · Almanac (flow)
    strip = []
    if wx:
        strip.append(f'<div class="cell"><div class="wxbox"><h3>The Weather</h3><p><b>{e(wx.get("town",""))}</b> — {e(wx.get("line",""))}</p></div></div>')
    if ex.get('radio'):
        def _nm(r):
            return f'<a href="{e(r[3])}">{e(r[0])}</a>' if len(r) > 3 and r[3] else e(r[0])
        rows = ''.join(f'<tr><td><b>{_nm(r)}</b></td><td>{e(r[1])}</td><td><small>{e(r[2])}</small></td></tr>' for r in ex['radio'])
        strip.append(f'<div class="cell"><h3>On the Radio</h3><table class="radio">{rows}</table></div>')
    if ex.get('almanac'):
        a = ex['almanac']
        strip.append(f'<div class="cell"><h3>Almanac — Today</h3><p>Sunrise <b>{e(a["sunrise"])}</b> · Sunset <b>{e(a["sunset"])}</b><br>Daylight: {e(a["daylight"])} over {e(a["town"])}</p></div>')
    if strip:
        B.append('<div class="strip">' + ''.join(strip) + '</div>')
    # rail blocks: Daily Picture + Daily Funny (thin frames, in the flow),
    # On This Day (boxed), Daily Trivia (ruled item)
    pic_html = ''
    if ex.get('picture'):
        pic = ex['picture']
        pic_html = ('<div><h3 class="kick">The Daily Picture</h3><div class="frame">'
                    + _img_html(c, pic, 'The Daily Picture', 'Illustration unavailable for this edition', 'Black and white newspaper illustration')
                    + f'</div><p class="cap caprule">{e(pic.get("caption",""))}<br><small>{e(pic.get("credit","Illustration"))} — an illustration, not a photograph.</small></p></div>')
    rail = []
    if ex.get('funny'):
        f = ex['funny']
        rail.append('<div><h3 class="kick">The Daily Funny</h3><div class="frame">'
                    + _img_html(c, f, 'The Daily Funny', 'Cartoon panel unavailable for this edition', 'The Daily Funny cartoon')
                    + f'</div><p class="cap caprule">By {e(f.get("credit",""))}</p></div>')
    if ex.get('on_this_day'):
        rows = ''.join(f'<p><b>{e(o["year"])}</b> — {e(o["text"])}</p>' for o in ex['on_this_day'])
        rail.append(f'<div class="callout"><h3>On This Day</h3>{rows}</div>')
    if ex.get('trivia'):
        t = ex['trivia']
        rail.append(f'<div class="trivia"><h3 class="kick">Daily Trivia</h3><p>{e(t["q"])}</p><p class="a"><b>Answer:</b> {e(t["a"])}</p></div>')
    # main flow: Big Stories lead, then sections in order (Sports low, per Scott's layout ruling)
    flow = []
    if big:
        flow.append('<h2 class="sechead" id="sec-big-stories">Big Stories</h2>' + ''.join(_item_html(i, first=(n == 0)) for n, i in enumerate(big)))
    for s in SECTIONS:
        its = [i for i in rest if i.get('section') == s]
        if not its: continue
        flow.append(f'<h2 class="sechead" id="sec-{slug(s)}">{e(DISPLAY.get(s, s))}</h2>' + ''.join(_item_html(i) for i in its))
        if s == 'Sports' and ex.get('ny_scores'):
            rows = ''.join(f'<p><span class="lg"><b>{e(x["league"])} · {e(x["day"])}</b></span><br>{e(x["text"])}</p>' for x in ex['ny_scores'])
            flow.append(f'<h2 class="sechead" id="sec-ny-scores">New York Scores</h2><div class="scores">{rows}</div>')
    if thin and pic_html:
        B.append(f'<div class="picwide">{pic_html}</div>')
        B.append(f'<div class="main"><div class="flow">' + ''.join(flow) + '</div><div class="rail">' + ''.join(rail) + '</div></div>')
    else:
        if pic_html: rail.insert(0, pic_html)
        B.append(f'<div class="main"><div class="flow">' + ''.join(flow) + '</div><div class="rail">' + ''.join(rail) + '</div></div>')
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
