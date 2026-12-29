#!/usr/bin/env python3
"""Publish Sarge's situation pages (staging/situations/<county>/html) to the live site tree.

  python3 tools/situations/publish_guides.py broome

- Strips the draft banner and the crew review box (never public).
- Swaps the draft top bar for a site bar: Home, Find My Situation, All situation guides, Search.
- Place and topic links become site-relative so they work on every mirror.
- Pages on HOLD (Dan's call pending) are not published, and links to them are unlinked.
- Writes sites/<county>/situations/guide/<slug>.html, an A-Z index page, and
  sites/<county>/data/situation-guides-<county>.json (situation id -> guide) for Find My Situation.
- Refuses to publish a page that prints 911/988/741741 or CVAC's crisis lines (standing rules);
  crisis-lane pages (CRISIS_LANE) may print 911 and 988 (Dan, Dec 28), never the Veterans Crisis Line.
"""
import html, json, os, re, sys

HOLD = set()   # Dec 17 ~8:48 PM Dan: DV guides may print hotline numbers (the state hotline and each county's DV program); released
NAME = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
COUNTY = 'broome'  # set in main(); Dec 17 Sarge: one publisher for all three counties
BANNED = re.compile(r'(?<![\d-])(911|988|741741)(?![\d-])|722-4256|725-8196')
# Dec 28 Dan's ruling (via Juno): crisis / mental-health / overdose pages carry 911 and 988. Veterans Crisis Line stays off everywhere.
CRISIS_LANE = {'crisis', 'ptsd-trauma', 'naloxone-harm-reduction', 'grief-support', 'talk-to-peer'}
# Dec 29 Dan (via chat): child-protection pages carry 911 for a child in immediate danger (OCFS's own wording). 911 only; 988 and VCL stay off.
CHILD_SAFETY = {'cps', 'child-abuse-report'}
CHILD_BANNED = re.compile(r'(?<![\d-])(988|741741)(?![\d-])|722-4256|725-8196|838255|[Vv]eterans [Cc]risis [Ll]ine')
LANE_BANNED = re.compile(r'(?<![\d-])741741(?![\d-])|722-4256|725-8196|838255|[Vv]eterans [Cc]risis [Ll]ine|988[^.<]{0,40}press 1')
CREW = re.compile(r"Draft for Dan|All draft pages|page draft|crew note|for the desk|\b(?:Sarge|Maxine|Sally|Juno|Vinny|Otis)\b|\bPENDING\b|Not on the live site")

BAR_CSS = ('<style>.hubbar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:10px 16px;'
           'background:#102746;color:#fff3dc;font:600 15px/1.3 Inter,system-ui,sans-serif}'
           '.hubbar a{color:#f1d6a2;text-decoration:none}.hubbar a:hover{text-decoration:underline}'
           '.hubbar .home{font-size:17px;color:#fff3dc;margin-right:auto}'
           '.crumbline{font:14px/1.4 Inter,system-ui,sans-serif;padding:8px 16px;color:var(--soft)}</style>')


def bar(crumb):
    return (BAR_CSS + '<nav class="hubbar" aria-label="Site">'
            f'<a class="home" href="/index.html">{NAME[COUNTY]} Resources Hub</a>'
            '<a class="hb-home" href="/index.html">⌂ Home</a>'
            '<a href="/situations/index.html">Find My Situation</a>'
            '<a href="/situations/guide/index.html">All situation guides</a>'
            '<a href="/search.html">Search</a><a href="/my-list/">☆ My List</a></nav>'
            f'<p class="crumbline">{crumb}</p>')


HUBLOOK = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700;800&display=swap" rel="stylesheet">'
           '<link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af">')  # Dan, Dec 17: guides match the Hub's colors (main-thread Sarge)


M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
def tidy_src(t):
    def f(m):
        s=m.group(1)
        s=re.sub(r'\s*·\s*[A-Z]{1,3}-[0-9A-Z]+\s*$','',s)          # drop internal listing ids
        s=re.sub(r'(\d{4})-(\d{2})-(\d{2})',lambda d:f"{M[int(d.group(2))-1]} {int(d.group(3))}, {d.group(1)}",s)
        s=s.replace('From our listing','From our listings').replace('From our records','From our listings')
        return '<p class="src">'+s+'</p>'
    return re.sub(r'<p class="src">([^<]*)</p>',f,t)


def note():  # the line at the bottom of every wiki page (Dan, Dec 23)
    return ('<p class="hubnote" style="margin-top:2em;font-size:.95rem">We check this information, but places change and we make mistakes. <strong>Call ahead before you go.</strong> See something wrong? '
            f'<a href="mailto:{COUNTY}@resourcehubs.org">Tell us</a>.</p>')


def convert(t, slug, held):
    # Dec 28 Sarge (Tally U34): source numbers get a spoken name and a comma, so "3" "4" never reads as 34
    t = re.sub(r'<sup><a href="#s(\d+)">(\d+)</a></sup>', lambda m: f'<sup><a href="#s{m.group(1)}" aria-label="source {m.group(2)}">{m.group(2)}</a></sup>', t)
    t = t.replace('</a></sup><sup><a href="#s', '</a>,</sup><sup><a href="#s')
    t = re.sub(r'<div class="draft">.*?</div></div>', '', t, count=1, flags=re.S)
    t = t.replace(' · <a href="index.html">All draft pages</a>', '').replace(' (see the STIC organization page draft)', '')
    m = re.search(r'<div class="top"><div><b>[^<]*</b><span>(.*?)</span></div></div>', t, re.S)
    crumb = m.group(1) if m else 'Situations'
    if m:
        t = t[:m.start()] + bar(crumb) + t[m.end():]
    t = re.sub(r'<section class="review">.*?</section>', '', t, flags=re.S)
    t = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', t)
    t = re.sub(r'(<title>[^<]*?)\s*—\s*(?:Broome|Tioga|Jefferson) draft(</title>)', r'\1 · ' + NAME[COUNTY] + r' Resources Hub\2', t)
    sub = re.search(r'<p class="sub">(.*?)</p>', t, re.S)
    if sub and '<meta name="description"' not in t:
        desc = html.escape(re.sub(r'<[^>]+>', '', html.unescape(sub.group(1))).strip(), quote=True)
        t = t.replace('</title>', f'</title>\n<meta name="description" content="{desc}">', 1)
    t = re.sub(r'https://(?:broome|tioga|jefferson)\.resourcehubs\.org/', '/', t)
    for h in held:  # unlink held pages: drop list items, keep plain text elsewhere
        t = re.sub(rf'<li><a href="{h}\.html">.*?</a></li>', '', t)
        t = re.sub(rf'<a href="{h}\.html(#[^"]*)?">(.*?)</a>', r'\2', t)
    t = tidy_src(t)  # public cards: no internal ids, plain dates (main-thread Sarge, Dec 17)
    if 'class="hubnote"' not in t and '</main>' in t:
        t = (note() + '</main>').join(t.rsplit('</main>', 1))
    if 'guide-hub.css' not in t:
        t = t.replace('</body>', HUBLOOK + '\n</body>', 1)
    if 'guide-fallbacks.js' not in t:  # If it doesn't work out + Don't forget (main-thread Sarge, Dec 17)
        t = t.replace('</body>', '<script defer src="/assets/guide-fallbacks.js?v=20261217a"></script></body>', 1)
    if 'guide-places.js' not in t:  # Places that fit you (main-thread Sarge, Dec 17)
        t = t.replace('</body>', '<script defer src="/assets/fms-places.js?v=20261217ad"></script><script defer src="/assets/guide-places.js?v=20261224g"></script></body>', 1)
    return t


def visible(t):
    t = re.sub(r'<(style|script)\b.*?</\1>', ' ', t, flags=re.S)
    return html.unescape(re.sub(r'<[^>]+>', ' ', t))


def main(county):
    global COUNTY, HOLD
    COUNTY = county
    if county != 'broome':  # T/J: only guides localize.py marked READY (and Sally's check passed); the rest stay unlinked
        import csv
        q = list(csv.DictReader(open(f'staging/situations/{county}/queue.csv')))
        HOLD = HOLD | {r['slug'] for r in q if r['status'] != 'READY'}
    src = f'staging/situations/{county}/html'
    out = f'sites/{county}/situations/guide'
    os.makedirs(out, exist_ok=True)
    tp = f'staging/situations/{county}/tracker.json'
    tracker = json.load(open(tp if os.path.exists(tp) else 'staging/situations/broome/tracker.json', encoding='utf-8'))  # same slugs in every county
    done, refused, ids = [], [], {}
    for fn in sorted(os.listdir(src)):
        if not fn.endswith('.html') or fn == 'index.html':
            continue
        slug = fn[:-5]
        if slug in HOLD:
            continue
        t = convert(open(os.path.join(src, fn), encoding='utf-8').read(), slug, HOLD)
        v = visible(t)
        bad = (LANE_BANNED if slug in CRISIS_LANE else CHILD_BANNED if slug in CHILD_SAFETY else BANNED).search(v)
        crew = CREW.findall(v)
        if bad:
            refused.append((slug, 'crisis number ' + bad.group(0))); continue
        if crew:
            refused.append((slug, 'crew wording: ' + ', '.join(sorted(set(crew))[:4]))); continue
        open(os.path.join(out, fn), 'w', encoding='utf-8').write(t)
        title = re.search(r'<h1>(.*?)</h1>', t, re.S)
        title = re.sub(r'<[^>]+>', '', title.group(1)).strip() if title else slug
        crumb = re.search(r'<p class="crumbline">(.*?)</p>', t)
        area = crumb.group(1).split('›')[1].strip() if crumb and '›' in crumb.group(1) else 'Other'
        done.append((area, title, fn))
        for sid in ([tracker.get(slug, {}).get('queue_id')] + (tracker.get(slug, {}).get('also') or [])):
            if sid: ids.setdefault(sid, f'situations/guide/{fn}')
    # A-Z index grouped by life area
    groups = {}
    for area, title, fn in done:
        groups.setdefault(html.unescape(area), []).append((title, fn))
    body = []
    for area in sorted(groups):
        items = ''.join(f'<li><a href="{fn}">{html.escape(html.unescape(t))}</a></li>' for t, fn in sorted(groups[area]))
        body.append(f'<section><h2>{html.escape(area)}</h2><ul>{items}</ul></section>')
    page = ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>Situation guides · {NAME[COUNTY]} Resources Hub</title>'
            f'<meta name="description" content="Step-by-step guides for real-life situations in {NAME[COUNTY]} County, NY: who to call, what to bring, where to go.">'
            '<style>body{margin:0;font:16.5px/1.6 Inter,system-ui,sans-serif;color:#1b1d21;background:#fff}'
            'main{max-width:1100px;margin:0 auto;padding:8px 18px 40px}h1{font-family:Georgia,serif}'
            'section{break-inside:avoid}ul{padding-left:18px}li{margin:3px 0}a{color:#1f4fa3}'
            '.cols{columns:3 280px;column-gap:28px}@media (prefers-color-scheme:dark){body{background:#121417;color:#e8e9ec}a{color:#8db4ff}}</style>'
            '</head><body>' + bar('Situations › All guides') +
            f'<main><h1>Situation guides</h1><p>Plain-language guides for real-life situations in {NAME[COUNTY]} County: '
            'what to do first, step by step, who may qualify, what to bring, and where to go. '
            'Every guide lists its sources at the bottom.</p><div class="cols">' + ''.join(body) + '</div>' + note() + '</main>' + HUBLOOK + '</body></html>')
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(page)
    _ov = f'staging/situations/{county}/guide_overrides.json'  # Dec 29 Sarge: Tally's verified question->guide fixes survive a re-publish
    if os.path.exists(_ov): ids.update(json.load(open(_ov, encoding='utf-8')))
    json.dump(ids, open(f'sites/{county}/data/situation-guides-{county}.json', 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'published': len(done), 'held': sorted(HOLD), 'refused': refused, 'situation_links': len(ids)}))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'broome')
