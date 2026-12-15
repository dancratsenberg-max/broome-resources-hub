#!/usr/bin/env python3
"""Yesterday's News: check a staged edition and render it into a Hub.
  python3 tools/news/news.py check  <edition.json>          -> prints problems; exit 1 if it can't publish
  python3 tools/news/news.py build  <county> [news_date]     -> renders the newest ready edition (or that date)
Staged editions live in staging/news/<county>/<news_date>.json (the news day = the day before publishing).

Renderer V3 — Print-Fidelity pass (Dan's ruling, Dec 15, 2026: "look like a real
newspaper page"): a genuine broadsheet front page. Playfair Display nameplate
over a thick-thin rule with full folio furniture (Vol./No., Free line, county
dateline, motto, weather ear). The lead story runs across the top — headline,
deck (the summary's first sentence), credit line, then the rest of the story
set in narrow justified columns. Everything below flows through 4–5 narrow
newsprint columns with column rules: compact story blocks (headline, small-caps
credit line, town dateline, justified hyphenated body ~13px). Flat paper, no
shadows, no cards. Boxed only: ear boxes, Weather box, On This Day, and the
dashed Stretch Your Dollar coupon. Daily Picture / Daily Funny ride inside the
page as data URIs — the build verifies each asset exists and is non-empty
before writing the page, and every <img> carries an onerror swap to a visible
newsprint fallback card, never bare alt text.

The paper IS the page: on news pages the sheet fills its section edge-to-edge
(no site background around it, flat body in paper color), and the Hub account
bar (#brh-acctbar, filled in place by signin-bar.js) sits inside the top of
the sheet, restyled ink-on-paper with a hairline under it — same links, same
sign-in/support function, same Quick Exit in the tail.

DAILY FUNNY SOURCING RULE (Dan, Dec 15, 2026): the Daily Funny is made by
Deeds (Deeds & Gizmo) — never generate a substitute panel. If no Deeds funny
asset is on hand for an edition, the missing-asset fallback card ships
instead. The Daily Picture is a Runt-generated original B&W illustration.

V3.2 (Dan approved, Dec 15, 2026 — live review batch): the lead at the top
of the page is headline + deck ONLY; the lead body follows as one wide
column underneath, never set in narrow columns under the deck. The Daily
Picture is flanked by side stories (or widened when the day is thin) and
its placement rotates (extras.picture.place = left/right/center, else it
rotates by date). The Daily Funny runs in a full-width band below the
columns — never squeezed into a column, and NY Scores stays with Sports,
never floating above the Funny. Daily Trivia carries up to 3 questions;
answers print at the bottom of the edition, not under the questions.
Weather box links to the Hub's own /weather.html. Quick Exit sits at the
top of the sheet, on the paper — no site background shows around the sheet
at the bottom either. The Runt Line (extras.runt_line) prints under the
footer byline. Slots exist for Sally's Tip of the Day (extras.sally_tip),
Annabelle's Corner (extras.annabelle), and her Dear Annabelle advice
column (extras.dear_annabelle — WSJ-style side-rail column beside the news flow) — they render ONLY when that
content is actually in the edition; never ship an empty placeholder.

CONTENT DENSITY (Dan, Dec 15, 2026): sections carry as many stories as the
day has — no fixed count per section, bold headlines are the separators
(no box per story), and the edition is one page of variable length. Small
local stories, service news (a new shelter, changed Code Blue hours) and
resurfaced existing Hub listings all belong in the paper."""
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
_qei = PAGE.index('<button type="button" id="brh-quick-exit"')
QE_BTN = PAGE[_qei:PAGE.index('</button>', _qei) + 9]
TAIL = PAGE[PAGE.index('<script>', _qei):]
TAIL = TAIL[:TAIL.index('</script>') + 9] + '\n<script src="/assets/signin-bar.js" defer></script></body></html>'
def long(d): return d.strftime('%A, %B ') + str(d.day) + d.strftime(', %Y')
def slug(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip('-')
CSS = """
.ppr{background:#f3ede0;padding:0;font-family:'Libre Baskerville',Georgia,'Times New Roman',serif;color:#191715}
html{background:#f3ede0}
body.pprbody{margin:0;background:#f3ede0}
body.pprbody:has(#brh-quick-exit){padding-bottom:0!important}
.ppr .qerow{display:flex;justify-content:flex-end;margin:0 0 2px}
.ppr #brh-quick-exit{position:static!important;background:#7a1f1f;color:#fff;border:1.5px solid #191715;border-radius:999px;padding:4px 13px;font:700 12px system-ui,sans-serif;cursor:pointer;box-shadow:none}
.ppr .sheet{background:#f3ede0;padding:13px 20px 11px}
.ppr #brh-acctbar{border-bottom:1px solid #191715!important;margin:0 0 9px;padding:5px 2px 7px!important;font-family:'Libre Baskerville',Georgia,serif!important;font-size:13px!important}
.ppr #brh-acctbar a,.ppr #brh-acctbar button{background:transparent!important;color:#191715!important;border:1px solid #191715!important;box-shadow:none!important;text-shadow:none!important}
.ppr a{color:#191715}
.ppr .crumb{font:11px/1.4 system-ui,sans-serif;color:#5a5344;margin:0 0 8px}
.ppr .crumb a{color:#5a5344}
.ppr .topline{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 10px;font:10.5px/1.3 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.09em;color:#33302a;border-bottom:1px solid rgba(25,23,21,.45);padding-bottom:4px}
.ppr .mastwrap{display:grid;grid-template-columns:178px 1fr 178px;gap:12px;align-items:center;padding:7px 0 6px}
.ppr .ear{border:1px solid #191715;background:#ebe3d1;padding:5px 7px;font:10.5px/1.35 system-ui,sans-serif;text-align:center;text-transform:uppercase;letter-spacing:.05em}
.ppr .ear strong{display:block;font-size:12px;margin-bottom:2px}
.ppr .mast{text-align:center}
.ppr .mast h1{font-family:'Playfair Display','Times New Roman',Georgia,serif;font-weight:900;font-size:clamp(38px,6.4vw,64px);line-height:1.0;letter-spacing:.01em;word-spacing:.06em;margin:0;color:#14100a}
.ppr .tt{border-top:5px solid #191715;border-bottom:1px solid #191715;height:2px;margin-top:1px}
.ppr .folio{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 8px;border-bottom:1px solid #191715;padding:5px 2px;font:11px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.07em}
.ppr .motto{display:flex;justify-content:space-between;gap:8px;font-style:italic;font-size:12.5px;color:#4a453e;border-bottom:1px solid rgba(25,23,21,.28);padding:5px 2px 6px}
.ppr .inside{font:11.5px/1.55 system-ui,sans-serif;text-align:center;color:#4a453e;margin:7px 0 0}
.ppr .inside a{color:#191715;text-decoration:none;border-bottom:1px dotted #8a7f63;margin:0 4px;white-space:nowrap}
.ppr .strip{display:flex;gap:0;margin-top:9px;border-top:2px solid #191715;border-bottom:1px solid rgba(25,23,21,.28)}
.ppr .strip .cell{flex:1;padding:7px 11px;min-width:0}
.ppr .strip .cell + .cell{border-left:1px solid rgba(25,23,21,.28)}
.ppr .strip h3,.ppr .kick{font-family:'Playfair Display',Georgia,serif;font-size:11.5px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;margin:0 0 5px;border-bottom:1.5px solid #191715;padding-bottom:3px}
.ppr .strip p{margin:.22rem 0;font-size:12.5px;line-height:1.42}
.ppr .strip small{color:#4a453e}
.ppr .wxbox{border:1.5px solid #191715;background:#ebe3d1;padding:7px 10px 8px}
.ppr .wxbox h3{border-bottom:1px solid rgba(25,23,21,.4)}
.ppr .radio{border-collapse:collapse;font-size:12px;width:100%}
.ppr .radio td{padding:2px 3px;vertical-align:top;border-bottom:1px dotted rgba(25,23,21,.28)}
.ppr .radio tr:last-child td{border-bottom:none}
.ppr .lead{border-bottom:2px solid #191715;padding:9px 0 10px}
.ppr .lead .kick{font-family:'Playfair Display',Georgia,serif;font-size:11.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;text-align:center;margin:0 0 5px;border-bottom:none;padding-bottom:0}
.ppr .lead h2{font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:clamp(23px,3.3vw,35px);line-height:1.09;text-align:center;margin:0 auto 3px;max-width:36ch}
.ppr .lead h2 a{text-decoration:none}
.ppr .lead h2 a:hover{text-decoration:underline}
.ppr .lead .credit{text-align:center;font:10.5px/1.4 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.09em;color:#4a453e;margin:0 0 6px}
.ppr .lead .deck{font-style:italic;font-size:15px;line-height:1.42;text-align:center;max-width:74ch;margin:0 auto 8px;color:#262019}
.ppr .leadbody{font-size:13.5px;line-height:1.5;text-align:justify;max-width:82ch;margin:0 auto;padding:9px 0 2px}
.ppr .leadbody p{margin:0}
.ppr .leadbody p::first-letter{font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:2.55em;line-height:.85;float:left;padding:2px 6px 0 0}
.ppr .dl{text-transform:uppercase;font-weight:700;font-size:.93em;letter-spacing:.02em}
.ppr .picband{padding:10px 0 9px;border-bottom:1px solid rgba(25,23,21,.28)}
.ppr .picband figure{max-width:470px;margin:0 auto}
.ppr .picgrid{display:grid;grid-template-columns:1fr minmax(300px,470px) 1fr;gap:16px;align-items:start}
.ppr .picgrid figure{max-width:470px;margin:0 auto;width:100%}
.ppr .picgrid.wide2{grid-template-columns:minmax(300px,470px) 1fr}
.ppr .picgrid.wide2 figure{margin:0}
.ppr .picgrid.wide2.rev{grid-template-columns:1fr minmax(300px,470px)}
.ppr .picgrid.wide2.rev figure{margin:0 0 0 auto}
.ppr .picband.solo figure{max-width:640px}
.ppr .sidestory{border-top:2px solid #191715;padding-top:5px}
.ppr .sidestory h4{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:15px;line-height:1.16;margin:0 0 2px}
.ppr .sidestory h4 a{text-decoration:none}
.ppr .sidestory .credit{font:9.5px/1.35 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#4a453e;margin:0 0 3px}
.ppr .sidestory p.body{margin:0 0 10px;font-size:12.5px;line-height:1.4;text-align:justify}
@media (max-width:800px){.ppr .picgrid,.ppr .picgrid.wide2,.ppr .picgrid.wide2.rev{grid-template-columns:1fr}.ppr .picgrid figure{margin:0 auto}}
.ppr .picband .kick{text-align:center}
.ppr .frame{border:1px solid #191715;padding:4px;background:#ebe3d1}
.ppr .frame img{width:100%;height:auto;display:block;filter:grayscale(100%) contrast(1.12)}
.ppr .cap{font-size:11.5px;font-style:italic;margin-top:5px;line-height:1.4;color:#33302a}
.ppr .cap .cred{float:right;font-style:normal;font:10px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#4a453e;padding-left:10px}
.ppr .cols{column-width:222px;column-gap:17px;column-rule:1px solid rgba(25,23,21,.30);column-fill:balance;margin-top:10px}
.ppr .sechead{font-family:'Playfair Display',Georgia,serif;font-size:12px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;border-top:2px solid #191715;border-bottom:1px solid #191715;padding:3px 0 4px;margin:11px 0 7px;break-after:avoid;break-inside:avoid}
.ppr .sechead:first-child{margin-top:0}
.ppr .cstory{border-bottom:1px solid rgba(25,23,21,.30);padding-bottom:7px;margin-bottom:8px}
.ppr .cstory h4{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:15.5px;line-height:1.16;margin:0 0 2px}
.ppr .cstory h4 a{text-decoration:none}
.ppr .cstory h4 a:hover{text-decoration:underline}
.ppr .cstory.top h4{font-size:18.5px;font-weight:900;line-height:1.14}
.ppr .cstory .credit{font:9.5px/1.35 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#4a453e;margin:0 0 3px}
.ppr .cstory p.body{margin:0;font-size:12.5px;line-height:1.4;text-align:justify;hyphens:auto;-webkit-hyphens:auto}
.ppr .brief{font-size:12.5px;line-height:1.42;text-align:justify;hyphens:auto;-webkit-hyphens:auto;padding-bottom:6px;margin:0 0 7px;border-bottom:1px dotted rgba(25,23,21,.30);break-inside:avoid}
.ppr .brief a{font-family:'Playfair Display',Georgia,serif;font-weight:700;text-decoration:none}
.ppr .brief a:hover{text-decoration:underline}
.ppr .brief .meta{font:9.5px system-ui,sans-serif;color:#4a453e;text-transform:uppercase;letter-spacing:.06em;white-space:nowrap}
.ppr .scores p{margin:0 0 5px;font-size:12.5px;line-height:1.4;text-align:justify;hyphens:auto;-webkit-hyphens:auto}
.ppr .scores .lg{display:block;font:9.5px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.07em;color:#4a453e;margin-bottom:1px}
.ppr .tailrow{display:flex;gap:18px;margin-top:12px;border-top:2px solid #191715;padding-top:9px;align-items:flex-start;flex-wrap:wrap}
.ppr .tailrow .funny{flex:2 1 340px;max-width:640px;margin:0 auto}
.ppr .tailrow .funny .kick{text-align:center}
.ppr .tailrow .side{flex:1 1 200px;min-width:0}
.ppr .tailrow .side > *{margin-bottom:10px}
@media (max-width:700px){.ppr .tailrow{flex-direction:column}.ppr .tailrow .funny,.ppr .tailrow .side{flex:none;width:100%}}
.ppr .callout{border:1.5px solid #191715;background:#ebe3d1;padding:8px 10px 9px;break-inside:avoid;margin-bottom:8px}
.ppr .callout h3{font-family:'Playfair Display',Georgia,serif;font-size:11.5px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;text-align:center;margin:0 0 6px;border-bottom:1px solid rgba(25,23,21,.4);padding-bottom:4px}
.ppr .callout p{margin:.22rem 0;font-size:12.5px;line-height:1.42;text-align:justify;hyphens:auto;-webkit-hyphens:auto}
.ppr .trivia{break-inside:avoid;border-bottom:1px solid rgba(25,23,21,.30);padding-bottom:7px;margin-bottom:8px}
.ppr .trivia p{margin:.2rem 0;font-size:12.5px;line-height:1.42;text-align:justify;hyphens:auto;-webkit-hyphens:auto}
.ppr .trivia .note{font-style:italic;color:#4a453e}
.ppr .answ{margin-top:11px;border-top:1px solid rgba(25,23,21,.28);padding-top:6px;font-size:11.5px;line-height:1.5;color:#4a453e}
.ppr .answ b{font-family:'Playfair Display',Georgia,serif;letter-spacing:.1em;text-transform:uppercase;font-size:10.5px;color:#191715}
.ppr .coupon{border:2.5px dashed #8a2a1d;background:#fdf8ea;margin-top:13px;padding:9px 14px 10px}
.ppr .coupon h3{font-family:'Playfair Display',Georgia,serif;text-align:center;letter-spacing:.14em;text-transform:uppercase;font-size:13.5px;margin:0 0 5px;color:#8a2a1d}
.ppr .coupon .deal{font-family:'Playfair Display',Georgia,serif;font-weight:700;font-size:18px;text-align:center;line-height:1.3;margin:2px 0 7px}
.ppr .coupon table{margin:0 auto;font-size:13px}
.ppr .coupon td{padding:1.5px 8px;vertical-align:top}
.ppr .coupon td.k{font-family:'Playfair Display',Georgia,serif;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:.08em;white-space:nowrap;padding-top:4px}
.ppr .coupon .fine{text-align:center;font-size:11.5px;color:#4a453e;font-style:italic;margin-top:6px}
.ppr .arch{margin-top:12px;border-top:3px double #191715;padding-top:7px;font:12.5px/1.6 system-ui,sans-serif}
.ppr a.wxlink{display:block;text-decoration:none;color:inherit}
.ppr .runtline{margin:6px 0 0;text-align:center;font-style:italic;font-size:12.5px;color:#262019}
.ppr .runtline b{font-family:'Playfair Display',Georgia,serif;font-style:normal;letter-spacing:.1em;text-transform:uppercase;font-size:11px}
.ppr .frontflow{display:grid;grid-template-columns:minmax(0,1fr) 302px;gap:0 18px;align-items:start}
.ppr .frontflow .ff-main{min-width:0}
.ppr .dearab{border-left:1px solid #191715;padding-left:14px}
.ppr .dearab h3{font-family:'Playfair Display',Georgia,serif;font-size:19px;font-weight:900;text-align:center;margin:2px 0 7px;letter-spacing:.02em;border-top:2px solid #191715;border-bottom:1px solid #191715;padding:4px 0 5px}
.ppr .dearab p{font-size:13px;line-height:1.5;margin:.45rem 0;text-align:left}
.ppr .dearab p.note{font-style:italic;color:#4a453e}
.ppr .dearab p.sig{text-align:right;font-style:italic}
@media (max-width:800px){.ppr .frontflow{grid-template-columns:1fr}.ppr .dearab{border-left:none;padding-left:0;margin-top:12px}}
.ppr .foot{margin-top:9px;border-top:1px solid #191715;padding-top:7px;font:11.5px/1.55 system-ui,sans-serif;color:#4a453e;text-align:center}
@media (max-width:640px){.ppr .mastwrap{grid-template-columns:1fr}.ppr .strip{flex-direction:column}.ppr .strip .cell + .cell{border-left:none;border-top:1px solid rgba(25,23,21,.28)}.ppr .motto{flex-direction:column;text-align:center;gap:2px}}
@media (max-width:560px){.ppr .cols{column-width:auto;column-count:1}}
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

def _item_html(i, top=False):
    if not str(i.get('summary') or '').strip():
        # No summary on file: a clean one-line brief (headline + source), never a stub box.
        meta = ' · '.join(x for x in [e(i['source']), e(i.get('town'))] if x)
        return f'<p class="brief"><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a> <span class="meta">· {meta}</span></p>'
    dl = f'<span class="dl">{e(i["town"])} — </span>' if str(i.get('town') or '').strip() else ''
    cls = 'cstory top' if top else 'cstory'
    return (f'<div class="{cls}"><h4><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a></h4>'
            f'<p class="credit">{e(i["source"])}</p><p class="body">{dl}{e(i["summary"])}</p></div>')

def _lead_html(i):
    """The lead story across the top: kicker, headline, credit line, a deck
    (the summary's first sentence) and the rest of the story set in narrow
    justified columns with a drop cap and a town dateline. Only text from the
    item itself — nothing added. No byline is ever invented: the credit line
    is the source name as published (the JSON carries no author field)."""
    s = str(i.get('summary') or '').strip()
    m = re.match(r'^(.*?[.!?])\s+(.*)$', s, re.S)
    deck, body = (m.group(1), m.group(2)) if m else ('', s)
    credit = ' · '.join(x for x in [e(i['source']), e(i.get('town'))] if x)
    dl = f'<span class="dl">{e(i["town"])} — </span>' if str(i.get('town') or '').strip() else ''
    h = ['<div class="lead" id="sec-big-stories"><p class="kick">Big Stories</p>']
    h.append(f'<h2><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a></h2>')
    h.append(f'<p class="credit">{credit}</p>')
    if deck: h.append(f'<p class="deck">{e(deck)}</p>')
    h.append('</div>')
    # V3.2: the top of the page is headline + deck ONLY. The rest of the
    # lead story follows as one wide column — never narrow columns under
    # the deck, where it bled in broken and broke mid-word.
    if body: h.append(f'<div class="leadbody"><p>{dl}{e(body)}</p></div>')
    return ''.join(h)

def render(c, ed, keep, archive):
    nd = dt.date.fromisoformat(ed['news_date']); pd = dt.date.fromisoformat(ed['publish_date']); N = COUNTIES[c]
    ex = ed.get('extras') or {}
    B = []
    B.append('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">')
    B.append(f"<title>Yesterday's News · {e(long(nd))} · {N} Resources Hub</title>")
    B.append(f'<meta name="description" content="Yesterday\'s News for {N} County, NY: {e(long(nd))}. Headlines with links to their sources.">')
    B.append('<link rel="stylesheet" href="/assets/brh-royal-base.css">')
    B.append('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')
    B.append('<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">')
    B.append(f'<style>{CSS}</style></head><body class="pprbody">')
    B.append('<div class="ppr"><div class="sheet">')
    B.append('<div id="brh-acctbar"></div>')
    B.append(f'<div class="qerow">{QE_BTN}</div>')
    B.append(f'<p class="crumb"><a href="/">← {N} Resources Hub — Home</a> · <a href="/news/">Yesterday\'s News — all editions</a></p>')
    wx = ex.get('weather_box') or {}
    town = wx.get('town') or (ex.get('almanac') or {}).get('town') or N
    # nameplate block: folio topline (Vol./No. · county dateline · Free),
    # ear boxes + Playfair nameplate, thick-thin rule, folio line, motto row
    B.append('<div class="topline">'
             f'<span>Vol. I · No. {nd.day}</span>'
             f'<span>{e(town)}, N.Y. — {e(long(nd))}</span>'
             '<span>Free</span></div>')
    B.append('<div class="mastwrap">'
             f'<div class="ear"><strong>Free · Local Edition</strong>{N} County, New York</div>'
             '<div class="mast"><h1>Yesterday&rsquo;s News</h1></div>'
             f'<div class="ear"><strong>The Weather</strong>{e(wx.get("line", "Yesterday\'s news, gathered nightly"))}</div>'
             '</div>')
    B.append('<div class="tt"></div>')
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
        strip.append(f'<div class="cell"><a class="wxlink" href="/weather.html" title="The Hub weather page"><div class="wxbox"><h3>The Weather</h3><p><b>{e(wx.get("town",""))}</b> — {e(wx.get("line",""))}</p></div></a></div>')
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
    # lead story across the top, its text set in narrow columns
    if big:
        B.append(_lead_html(big[0]))
    # Daily Picture: front-page photo size under the lead — thin frame,
    # small italic caption, right-aligned illustration credit. V3.2: no
    # dead paper at its sides — up to two stories flank it, placement
    # rotates by day (extras.picture.place overrides), and on a thin day
    # (no side stories to spare) the picture simply runs wider.
    side = []
    if ex.get('picture'):
        pool = []
        for i in big[1:] + rest:
            if not str(i.get('summary') or '').strip(): continue
            # never strand a section: don't pull a section's only story
            if i in rest and sum(1 for j in rest if j.get('section') == i.get('section')) < 2: continue
            pool.append(i)
            if len(pool) == 2: break
        side = pool
        for i in side:
            if i in big: big.remove(i)
            if i in rest: rest.remove(i)
    if ex.get('picture'):
        pic = ex['picture']
        place = pic.get('place') or ['left', 'center', 'right'][nd.toordinal() % 3]
        fig = ('<figure><h3 class="kick">The Daily Picture</h3><div class="frame">'
               + _img_html(c, pic, 'The Daily Picture', 'Illustration unavailable for this edition', 'Black and white newspaper illustration')
               + f'</div><figcaption class="cap"><span class="cred">Illustration — Yesterday&rsquo;s News</span>{e(pic.get("caption",""))}</figcaption></figure>')
        def _side(i):
            dl = f'<span class="dl">{e(i["town"])} — </span>' if str(i.get('town') or '').strip() else ''
            return (f'<div class="sidestory"><h4><a href="{e(i["url"])}" rel="nofollow noopener" target="_blank">{e(i["headline"])}</a></h4>'
                    f'<p class="credit">{e(i["source"])}</p><p class="body">{dl}{e(i["summary"])}</p></div>')
        if not side:
            B.append(f'<div class="picband solo">{fig}</div>')
        elif place == 'center' and len(side) > 1:
            B.append('<div class="picband"><div class="picgrid">' + _side(side[0]) + fig + _side(side[1]) + '</div></div>')
        elif place == 'right':
            B.append('<div class="picband"><div class="picgrid wide2 rev"><div>' + ''.join(_side(i) for i in side) + '</div>' + fig + '</div></div>')
        else:
            B.append('<div class="picband"><div class="picgrid wide2">' + fig + '<div>' + ''.join(_side(i) for i in side) + '</div></div></div>')
    # the rest of the front page: narrow newsprint columns with column rules.
    # Sections run in order, Sports low, High School Sports its own head;
    # the Funny, On This Day and Trivia close the columns like an inside page.
    cols = []
    scores_done = False
    def _scores_block():
        def _sc(x):
            t = e(x['text'])
            if x.get('url'): t = f'<a href="{e(x["url"])}" rel="nofollow noopener" target="_blank">{t}</a>'
            return f'<p><span class="lg"><b>{e(x["league"])} · {e(x["day"])}</b></span>{t}</p>'
        rows = ''.join(_sc(x) for x in ex['ny_scores'])
        return f'<h2 class="sechead" id="sec-ny-scores">New York Scores</h2><div class="scores">{rows}</div>'
    if len(big) > 1:
        cols.append('<h2 class="sechead">Big Stories</h2>' + ''.join(_item_html(i, top=True) for i in big[1:]))
    for s in SECTIONS:
        its = [i for i in rest if i.get('section') == s]
        if not its: continue
        cols.append(f'<h2 class="sechead" id="sec-{slug(s)}">{e(DISPLAY.get(s, s))}</h2>' + ''.join(_item_html(i) for i in its))
        if s == 'Sports' and ex.get('ny_scores'):
            cols.append(_scores_block()); scores_done = True
    if ex.get('ny_scores') and not scores_done:
        # No Sports section in this edition (e.g. Tioga): the scores box
        # still runs, low on the page — the "Inside today" list links to
        # #sec-ny-scores whenever ny_scores exists, so the anchor must
        # always resolve and the scores must not be dropped.
        cols.append(_scores_block())
    # Dear Annabelle (extras.dear_annabelle): Annabelle's advice column —
    # a letter + answer feature. WSJ-style (Dan, Dec 15): it runs as a
    # side-rail column squeezed to one side of the front page, with the
    # news columns flowing beside it — not a full-width band. Text is
    # printed verbatim. Renders only when the column is in the edition.
    dearab_html = ''
    if ex.get('dear_annabelle'):
        da = ex['dear_annabelle']
        paras = da.get('paras') if isinstance(da, dict) else None
        if paras:
            ps = []
            for p in paras:
                cls = ' class="note"' if p.get('italic') else (' class="sig"' if p.get('sig') else '')
                lab = f'<b>{e(p["label"])}</b> ' if p.get('label') else ''
                ps.append(f'<p{cls}>{lab}{e(p["text"])}</p>')
            dearab_html = '<aside class="dearab"><h3>Dear Annabelle</h3>' + ''.join(ps) + '</aside>'
    if cols and dearab_html:
        B.append('<div class="frontflow"><div class="ff-main"><div class="cols">' + ''.join(cols) + '</div></div>' + dearab_html + '</div>')
    elif cols:
        B.append('<div class="cols">' + ''.join(cols) + '</div>')
    elif dearab_html:
        B.append(dearab_html)
    # Closing band, OUTSIDE the columns (V3.2): the Funny gets real width
    # here instead of being squeezed into a column — which also ends the
    # stray NY Scores line that column flow parked right above it. On This
    # Day, Trivia, and the crew slots (Sally / Annabelle — rendered only
    # when their content is actually in the edition) sit alongside.
    tail = []
    if ex.get('funny'):
        f = ex['funny']
        tail.append('<div class="funny"><h3 class="kick">The Daily Funny</h3><div class="frame">'
                    + _img_html(c, f, 'The Daily Funny', 'Cartoon panel unavailable for this edition', 'The Daily Funny cartoon')
                    + f'</div><p class="cap">By {e(f.get("credit",""))}</p></div>')
    side = []
    if ex.get('sally_tip'):
        side.append(f'<div class="callout"><h3>Sally&rsquo;s Tip of the Day</h3><p>{e(ex["sally_tip"])}</p></div>')
    if ex.get('annabelle'):
        side.append(f'<div class="callout"><h3>Annabelle&rsquo;s Corner</h3><p>{e(ex["annabelle"])}</p></div>')
    if ex.get('on_this_day'):
        rows = ''.join(f'<p><b>{e(o["year"])}</b> — {e(o["text"])}</p>' for o in ex['on_this_day'])
        side.append(f'<div class="callout"><h3>On This Day</h3>{rows}</div>')
    trivia_qs = []
    if ex.get('trivia'):
        t = ex['trivia']
        trivia_qs = t if isinstance(t, list) else [t]
        qs = ''.join(f'<p><b>{n}.</b> {e(x["q"])}</p>' for n, x in enumerate(trivia_qs, 1))
        side.append(f'<div class="trivia"><h3 class="kick">Daily Trivia</h3>{qs}<p class="note">Answers at the bottom of the page.</p></div>')
    if tail or side:
        B.append('<div class="tailrow">' + ''.join(tail) + ('<div class="side">' + ''.join(side) + '</div>' if side else '') + '</div>')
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
    if trivia_qs:
        ans = ' &nbsp;·&nbsp; '.join(f'<b>{n}.</b> {e(x["a"])}' for n, x in enumerate(trivia_qs, 1))
        B.append(f'<p class="answ"><b>Daily Trivia — Answers</b><br>{ans}</p>')
    B.append(f'<p class="foot">Edition by {e(ed.get("edition_by") or "the Hub crew")} · {len(keep)} items · Headlines belong to their sources — each one links to the full story there. The Hub gathers and lays out the news; it does not write it.<br>Yesterday&rsquo;s News is gathered and published nightly at midnight.</p>')
    if str(ex.get('runt_line') or '').strip():
        B.append(f'<p class="runtline"><b>The Runt Line</b> — &ldquo;{e(ex["runt_line"])}&rdquo;</p>')
    B.append('</div></div>')
    B.append(TAIL)
    return ''.join(B)

LINK = '<p id="news-door" style="max-width:1100px;margin:6px auto 0;text-align:center"><a class="brhg-pill" href="/news/">📰 Yesterday\'s News — fresh every night at midnight</a></p>'
def build(c, want=None):
    eds = []
    for f in sorted(glob.glob(f'staging/news/{c}/*.json')):
        ed = json.load(open(f, encoding='utf-8')); hard, p, keep = check(ed)
        if ed.get('county') == c and not hard and ed.get('status') == 'ready': eds.append((ed['news_date'], ed, keep, p))
    if not eds: print(json.dumps({'county': c, 'published': None, 'reason': 'no ready edition staged'})); return False
    nd, ned, nkeep, np_ = max(eds, key=lambda x: x[0])
    full_archive = sorted({x[0] for x in eds}, reverse=True)
    if want: eds = [x for x in eds if x[0] <= want]
    if not eds: print(json.dumps({'county': c, 'published': None, 'reason': 'no ready edition staged'})); return False
    os.makedirs(f'sites/{c}/news', exist_ok=True)
    archive = sorted({x[0] for x in eds}, reverse=True)
    for d, ed, keep, p in eds:
        pg = render(c, ed, keep, [a for a in archive if a != d])
        open(f'sites/{c}/news/{d}.html', 'w', encoding='utf-8').write(pg)
    d = nd
    open(f'sites/{c}/news/index.html', 'w', encoding='utf-8').write(render(c, ned, nkeep, [a for a in full_archive if a != nd]))
    ip = f'sites/{c}/index.html'; s = open(ip, encoding='utf-8').read()
    if 'id="news-door"' not in s:
        k = s.find('id="people-doors"'); k = s.find('</nav>', k) + len('</nav>') if k >= 0 else s.find('<section')
        s = s[:k] + '\n' + LINK + '\n' + s[k:]; open(ip, 'w', encoding='utf-8').write(s)
    print(json.dumps({'county': c, 'published': d, 'items': len(nkeep), 'left_out': np_}))
    return True
if __name__ == '__main__':
    if sys.argv[1] == 'check':
        ed = json.load(open(sys.argv[2], encoding='utf-8')); hard, p, keep = check(ed)
        print(json.dumps({'can_publish': not hard and ed.get('status') == 'ready', 'items_ok': len(keep), 'problems': p}, indent=1)); sys.exit(1 if hard else 0)
    else: build(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
