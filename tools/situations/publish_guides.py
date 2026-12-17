#!/usr/bin/env python3
"""Publish Sarge's situation pages (staging/situations/<county>/html) to the live site tree.

  python3 tools/situations/publish_guides.py broome

- Strips the draft banner and the crew review box (never public).
- Swaps the draft top bar for a site bar: Home, Find My Situation, All situation guides, Search.
- Place and topic links become site-relative so they work on every mirror.
- Pages on HOLD (Dan's call pending) are not published, and links to them are unlinked.
- Writes sites/<county>/situations/guide/<slug>.html, an A-Z index page, and
  sites/<county>/data/situation-guides-<county>.json (situation id -> guide) for Find My Situation.
- Refuses to publish a page that prints 911/988/741741 or CVAC's crisis lines (standing rules).
"""
import html, json, os, re, sys

HOLD = {'abuser', 'shelter', 'teen-dating'}   # DV hotline numbers: waiting on Dan (Dec 17)
BANNED = re.compile(r'(?<![\d-])(911|988|741741)(?![\d-])|722-4256|725-8196')
CREW = re.compile(r"Draft for Dan|All draft pages|page draft|crew note|for the desk|\b(?:Sarge|Maxine|Sally|Juno|Vinny|Otis)\b|\bPENDING\b|Not on the live site")

BAR_CSS = ('<style>.hubbar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:10px 16px;'
           'background:#102746;color:#fff3dc;font:600 15px/1.3 Inter,system-ui,sans-serif}'
           '.hubbar a{color:#f1d6a2;text-decoration:none}.hubbar a:hover{text-decoration:underline}'
           '.hubbar .home{font-size:17px;color:#fff3dc;margin-right:auto}'
           '.crumbline{font:14px/1.4 Inter,system-ui,sans-serif;padding:8px 16px;color:var(--soft)}</style>')


def bar(crumb):
    return (BAR_CSS + '<nav class="hubbar" aria-label="Site">'
            '<a class="home" href="/index.html">Broome Resources Hub</a>'
            '<a class="hb-home" href="/index.html">⌂ Home</a>'
            '<a href="/situations/index.html">Find My Situation</a>'
            '<a href="/situations/guide/index.html">All situation guides</a>'
            '<a href="/search.html">Search</a><a href="/my-list/">☆ My List</a></nav>'
            f'<p class="crumbline">{crumb}</p>')


HUBLOOK = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;700;800&display=swap" rel="stylesheet">'
           '<link rel="stylesheet" href="/assets/guide-hub.css?v=20261217ac">')  # Dan, Dec 17: guides match the Hub's colors (main-thread Sarge)


M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
def tidy_src(t):
    def f(m):
        s=m.group(1)
        s=re.sub(r'\s*·\s*[A-Z]{1,3}-[0-9A-Z]+\s*$','',s)          # drop internal listing ids
        s=re.sub(r'(\d{4})-(\d{2})-(\d{2})',lambda d:f"{M[int(d.group(2))-1]} {int(d.group(3))}, {d.group(1)}",s)
        s=s.replace('From our listing','From our listings').replace('From our records','From our listings')
        return '<p class="src">'+s+'</p>'
    return re.sub(r'<p class="src">([^<]*)</p>',f,t)


def convert(t, slug, held):
    t = re.sub(r'<div class="draft">.*?</div></div>', '', t, count=1, flags=re.S)
    t = t.replace(' · <a href="index.html">All draft pages</a>', '').replace(' (see the STIC organization page draft)', '')
    m = re.search(r'<div class="top"><div><b>[^<]*</b><span>(.*?)</span></div></div>', t, re.S)
    crumb = m.group(1) if m else 'Situations'
    if m:
        t = t[:m.start()] + bar(crumb) + t[m.end():]
    t = re.sub(r'<section class="review">.*?</section>', '', t, flags=re.S)
    t = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', t)
    t = re.sub(r'(<title>[^<]*?)\s*—\s*Broome draft(</title>)', r'\1 · Broome Resources Hub\2', t)
    sub = re.search(r'<p class="sub">(.*?)</p>', t, re.S)
    if sub and '<meta name="description"' not in t:
        desc = html.escape(re.sub(r'<[^>]+>', '', html.unescape(sub.group(1))).strip(), quote=True)
        t = t.replace('</title>', f'</title>\n<meta name="description" content="{desc}">', 1)
    t = t.replace('https://broome.resourcehubs.org/', '/')
    for h in held:  # unlink held pages: drop list items, keep plain text elsewhere
        t = re.sub(rf'<li><a href="{h}\.html">.*?</a></li>', '', t)
        t = re.sub(rf'<a href="{h}\.html(#[^"]*)?">(.*?)</a>', r'\2', t)
    t = tidy_src(t)  # public cards: no internal ids, plain dates (main-thread Sarge, Dec 17)
    if 'guide-hub.css' not in t:
        t = t.replace('</body>', HUBLOOK + '\n</body>', 1)
    if 'guide-fallbacks.js' not in t:  # If it doesn't work out + Don't forget (main-thread Sarge, Dec 17)
        t = t.replace('</body>', '<script defer src="/assets/guide-fallbacks.js?v=20261217a"></script></body>', 1)
    if 'guide-places.js' not in t:  # Places that fit you (main-thread Sarge, Dec 17)
        t = t.replace('</body>', '<script defer src="/assets/fms-places.js?v=20261217ad"></script><script defer src="/assets/guide-places.js?v=20261217ab"></script></body>', 1)
    return t


def visible(t):
    t = re.sub(r'<(style|script)\b.*?</\1>', ' ', t, flags=re.S)
    return html.unescape(re.sub(r'<[^>]+>', ' ', t))


def main(county):
    src = f'staging/situations/{county}/html'
    out = f'sites/{county}/situations/guide'
    os.makedirs(out, exist_ok=True)
    tracker = json.load(open(f'staging/situations/{county}/tracker.json', encoding='utf-8'))
    done, refused, ids = [], [], {}
    for fn in sorted(os.listdir(src)):
        if not fn.endswith('.html') or fn == 'index.html':
            continue
        slug = fn[:-5]
        if slug in HOLD:
            continue
        t = convert(open(os.path.join(src, fn), encoding='utf-8').read(), slug, HOLD)
        v = visible(t)
        bad = BANNED.search(v)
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
            '<title>Situation guides · Broome Resources Hub</title>'
            '<meta name="description" content="Step-by-step guides for real-life situations in Broome County, NY: who to call, what to bring, where to go.">'
            '<style>body{margin:0;font:16.5px/1.6 Inter,system-ui,sans-serif;color:#1b1d21;background:#fff}'
            'main{max-width:1100px;margin:0 auto;padding:8px 18px 40px}h1{font-family:Georgia,serif}'
            'section{break-inside:avoid}ul{padding-left:18px}li{margin:3px 0}a{color:#1f4fa3}'
            '.cols{columns:3 280px;column-gap:28px}@media (prefers-color-scheme:dark){body{background:#121417;color:#e8e9ec}a{color:#8db4ff}}</style>'
            '</head><body>' + bar('Situations › All guides') +
            '<main><h1>Situation guides</h1><p>Plain-language guides for real-life situations in Broome County: '
            'what to do first, step by step, who may qualify, what to bring, and where to go. '
            'Every guide lists its sources at the bottom.</p><div class="cols">' + ''.join(body) + '</div></main>' + HUBLOOK + '</body></html>')
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(page)
    json.dump(ids, open(f'sites/{county}/data/situation-guides-{county}.json', 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))
    print(json.dumps({'published': len(done), 'held': sorted(HOLD), 'refused': refused, 'situation_links': len(ids)}))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'broome')
