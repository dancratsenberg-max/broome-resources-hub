#!/usr/bin/env python3
"""Wikipedia-style place pages, generated from listing records (Dan's design brief, Dec 13).

One record, one page: lead paragraphs, a side panel (infobox) with Contact / Hours /
Who it serves / Last checked, a sticky contents rail, folding sections, collapsed
navboxes (Nearby, More like this) and numbered references. No boilerplate sentences:
if a record is thin, the page says so plainly instead of padding it.

Pilot source: sites/<county>/data/<county>/listings.json. When the master-reading
builder lands, the same template reads the master instead (one direction).

Usage:
  python3 tools/build_place_pages.py <county> --pilot 20      # pick 20 well-described helping places
  python3 tools/build_place_pages.py <county> --ids TI-1826 TI-4332 ...
Writes sites/<county>/place/<id>.html and sites/<county>/place/index.html
"""
import html, json, os, re, sys

HELP_LANES = ['Food Assistance', 'Emergency Shelter', 'Housing', 'Money, Bills & Benefits', 'Healthcare',
              'Mental Health', 'Addiction & Recovery', 'Seniors', 'Legal Help & Rights', 'Disability & Accessibility',
              'Pregnancy & New Parents', 'Employment & Careers', 'Child Care, Children & Youth',
              'Transportation & Getting Around', 'Veterans', 'Everyday Essentials']
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}

def e(s): return html.escape(str(s or '').strip())
def slug(s): return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', str(s).lower().replace('&', 'and'))).strip('-')
def tel(p):
    m = re.search(r'(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)', str(p or ''))
    return '+1' + ''.join(m.groups()) if m else ''
def text(r): return (r.get('what') or r.get('description') or '').strip()
def url(u):
    u = str(u or '').strip()
    if not u: return ''
    return u if u.startswith(('http://', 'https://')) else 'https://' + u.lstrip('/')

CSS = """
.wk{max-width:1100px;margin:1rem auto;padding:0 1rem;color:#14233a;font:17px/1.6 system-ui,sans-serif}
.wk-page{background:#fff;border-radius:16px;padding:1.2rem 1.4rem;box-shadow:0 2px 14px rgba(0,0,0,.18)}
.wk h1{font-family:Georgia,serif;font-size:2rem;line-height:1.15;margin:.2rem 0 .3rem;border-bottom:1px solid #c8ccd1;padding-bottom:.3rem}
.wk .crumb{font-size:.9rem;margin:0 0 .6rem}.wk .crumb a{color:#0645ad}
.wk-grid{display:grid;grid-template-columns:200px 1fr;gap:1.4rem}
.wk-rail{position:sticky;top:.8rem;align-self:start;font-size:.92rem;border:1px solid #c8ccd1;border-radius:10px;padding:.6rem .8rem;background:#f8f9fa}
.wk-rail b{display:block;margin-bottom:.3rem}.wk-rail a{display:block;color:#0645ad;padding:.15rem 0}
.wk-box{float:right;width:300px;margin:0 0 1rem 1.2rem;border:1px solid #a2a9b1;background:#f8f9fa;font-size:.92rem;border-radius:8px;overflow:hidden}
.wk-box h2{font-size:1.05rem;margin:0;padding:.5rem .7rem;background:#dbe6f5;text-align:center;font-family:Georgia,serif}
.wk-box .band{background:#eaecf0;font-weight:700;padding:.3rem .7rem;margin:0}
.wk-box dl{margin:0;padding:.3rem .7rem}.wk-box dt{font-weight:700;margin-top:.3rem}.wk-box dd{margin:0 0 .2rem}
.wk-box a{color:#0645ad;overflow-wrap:anywhere}
.wk details{border-top:1px solid #c8ccd1;padding:.5rem 0}.wk summary{font-family:Georgia,serif;font-size:1.3rem;cursor:pointer}
.wk .lead p{margin:.2rem 0 .7rem}.wk .thin{background:#fef6e7;border-left:4px solid #fc3;padding:.5rem .8rem}
.wk .nav{border:1px solid #a2a9b1;border-radius:8px;margin:.6rem 0}.wk .nav summary{font-size:1rem;background:#eaecf0;padding:.35rem .7rem}
.wk .nav ul{columns:2;margin:.4rem 1rem}.wk .tags a{display:inline-block;margin:.2rem .3rem 0 0;padding:.1rem .6rem;border:1px solid #a2a9b1;border-radius:99px;font-size:.88rem;color:#0645ad;text-decoration:none}
.wk ol.refs{font-size:.85rem}.wk .call{display:inline-block;margin:.2rem 0;padding:.45rem 1rem;border-radius:99px;background:#0b3d91;color:#fff;font-weight:700;text-decoration:none}
@media(max-width:760px){.wk-grid{grid-template-columns:1fr}.wk-rail{position:static}.wk-box{float:none;width:auto;margin:0 0 1rem}.wk .nav ul{columns:1}}
#brh-quick-exit{position:fixed;bottom:14px;right:14px;z-index:9999;background:#7a1f1f;color:#fff;border:2px solid #fff;border-radius:999px;padding:10px 18px;font:700 15px system-ui,sans-serif;cursor:pointer}
body:has(#brh-quick-exit){padding-bottom:76px}
"""

QUICK_EXIT = ('<button type="button" id="brh-quick-exit" aria-label="Quick exit — leave this site immediately">✕ Quick Exit</button>'
              "<script>document.getElementById('brh-quick-exit').addEventListener('click',function(){try{window.speechSynthesis&&speechSynthesis.cancel()}catch(_e){}location.replace('https://weather.com/');});</script>")

def head(title, desc, county):
    return (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{e(title)} · {NAMES[county]} Resources Hub</title><meta name="description" content="{e(desc)[:155]}">'
            '<link rel="stylesheet" href="/assets/brh-royal-base.css"><style>' + CSS + '</style>'
            '<link rel="stylesheet" href="/assets/canvas-r61.css"></head><body>')

def foot():
    return QUICK_EXIT + '<script src="/assets/signin-bar.js" defer></script></body></html>'

def page(r, county, by_town, by_sub, built, shelves):
    name = r.get('name') or r.get('title') or r['id']
    what, who = text(r), (r.get('who') or '').strip()
    lane, sub = r.get('lane') or '', r.get('sub') or r.get('category') or ''
    shelf = f"{slug(lane)}--{slug(sub)}" if lane and sub else ''
    phone, t = r.get('phone') or '', tel(r.get('phone'))
    web = url(r.get('website')); src = url(r.get('source'))
    town = r.get('town') or ''
    refs = []
    if src: refs.append(f'<li><a href="{e(src)}" rel="nofollow noopener">{e(src)}</a> — where this listing\'s facts came from.</li>')
    if web and web != src: refs.append(f'<li><a href="{e(web)}" rel="nofollow noopener">{e(web)}</a> — the organization\'s own website.</li>')
    refs.append(f'<li>Hub listing record {e(r["id"])} ({NAMES[county]} County). Date last checked is not recorded on this record yet.</li>')

    lead = ''
    if what:
        first = re.split(r'(?<=[.!?])\s+', what)[0]
        if len(first) > 220: first = first[:220].rsplit(' ', 1)[0].rstrip(',;:') + '…'
        lead += f'<p><b>{e(name)}</b>{" in " + e(town) if town else ""}: {e(first)} <a href="#overview">More below.</a></p>'
        if who: lead += f'<p>Who it is for: {e(who)}</p>'
    else:
        lead = f'<p class="thin"><b>{e(name)}</b>. This is a brief page: the Hub doesn\'t have a description of this place yet. Call before you go.</p>'

    box = [f'<aside class="wk-box" aria-label="Quick facts"><h2>{e(name)}</h2><p class="band">Contact</p><dl>']
    if phone: box.append(f'<dt>Phone</dt><dd>{f"<a href=\"tel:{t}\">{e(phone)}</a>" if t else e(phone)}</dd>')
    if r.get('address'): box.append(f'<dt>Address</dt><dd>{e(r["address"])}</dd>')
    if web: box.append(f'<dt>Website</dt><dd><a href="{e(web)}" rel="nofollow noopener">{e(re.sub(r"^https?://(www\.)?", "", web).rstrip("/"))}</a></dd>')
    if r.get('email'): box.append(f'<dt>Email</dt><dd><a href="mailto:{e(r["email"])}">{e(r["email"])}</a></dd>')
    box.append('</dl><p class="band">Hours</p><dl><dd>' + (e(r.get('hours')) or 'Not listed. Call first.') + '</dd></dl>')
    box.append('<p class="band">Who it serves</p><dl><dd>' + (e(who) or 'Not listed.') + '</dd></dl>')
    box.append('<p class="band">Last checked</p><dl><dd>Not recorded yet</dd></dl></aside>')

    secs = [('overview', 'Overview', f'<p>{e(what)}</p>' if what else '<p class="thin">No description yet.</p>')]
    secs.append(('who', 'Who qualifies', f'<p>{e(who)}</p>' if who else '<p>Not listed. Ask when you call.</p>'))
    how = []
    if t: how.append(f'<p><a class="call" href="tel:{t}">Call {e(phone)}</a></p>')
    if r.get('apply'): how.append(f'<p>{e(r["apply"])}</p>')
    if r.get('cost'): how.append(f'<p>Cost: {e(r["cost"])}</p>')
    if web: how.append(f'<p>Website: <a href="{e(web)}" rel="nofollow noopener">{e(web)}</a></p>')
    secs.append(('get-in', 'How to get in', ''.join(how) or '<p>Call first to check hours and what to bring.</p>'))
    secs.append(('refs', 'References', '<ol class="refs">' + ''.join(refs) + '</ol>'))

    def navlist(rows):
        out = []
        for x in rows:
            n = e(x.get('name') or x['id'])
            out.append(f'<li><a href="/place/{e(x["id"])}.html">{n}</a></li>' if x['id'] in built else f'<li>{n}{" · " + e(x.get("phone")) if x.get("phone") else ""}</li>')
        return ''.join(out)
    near = [x for x in by_town.get(town, []) if x['id'] != r['id']][:10]
    like = [x for x in by_sub.get((lane, sub), []) if x['id'] != r['id']][:10]
    navs = ''
    if near: navs += f'<details class="nav"><summary>Nearby in {e(town)}</summary><ul>{navlist(near)}</ul></details>'
    if like: navs += f'<details class="nav"><summary>More like this</summary><ul>{navlist(like)}</ul></details>'
    tags = ''
    if lane: tags += f'<a href="/topics/{slug(lane)}.html">{e(lane)}</a>'
    if sub: tags += f'<a href="/sub/{shelf}.html">{e(sub)}</a>' if shelf in shelves else f'<a>{e(sub)}</a>'
    if town: tags += f'<a>{e(town)}</a>'

    rail = '<nav class="wk-rail" aria-label="Contents"><b>Contents</b><a href="#top">(Top)</a>' + ''.join(f'<a href="#{i}">{t_}</a>' for i, t_, _ in secs) + '</nav>'
    body = ''.join(f'<details id="{i}" open><summary>{t_}</summary>{c}</details>' for i, t_, c in secs)
    crumb = f'<p class="crumb"><a href="/">← Home</a>' + (f' · <a href="/topics/{slug(lane)}.html">{e(lane)}</a>' if lane else '') + '</p>'
    return (head(name, what or name, county) + '<main class="wk"><div class="wk-page" id="top">' + crumb + f'<h1>{e(name)}</h1>'
            + '<div class="wk-grid">' + rail + '<div>' + ''.join(box) + '<div class="lead">' + lead + '</div>' + body + navs
            + f'<div class="tags">{tags}</div></div></div></div></main>' + foot())

def main():
    county = sys.argv[1]
    root = f'sites/{county}'
    L = json.load(open(f'{root}/data/{county}/listings.json', encoding='utf-8'))
    byid = {r['id']: r for r in L}
    shelves = {f[:-5] for f in os.listdir(f'{root}/sub')} if os.path.isdir(f'{root}/sub') else set()
    if '--ids' in sys.argv:
        ids = sys.argv[sys.argv.index('--ids') + 1:]
    else:
        n = int(sys.argv[sys.argv.index('--pilot') + 1]) if '--pilot' in sys.argv else 20
        ids, seen = [], {}
        cands = sorted((r for r in L if r.get('lane') in HELP_LANES and r.get('phone') and len(text(r)) > 120),
                       key=lambda r: -len(text(r) + (r.get('who') or '')))
        for r in cands:
            if seen.get(r['lane'], 0) < 2: ids.append(r['id']); seen[r['lane']] = seen.get(r['lane'], 0) + 1
            if len(ids) >= n: break
    by_town, by_sub = {}, {}
    for r in L:
        by_town.setdefault(r.get('town') or '', []).append(r)
        by_sub.setdefault((r.get('lane') or '', r.get('sub') or r.get('category') or ''), []).append(r)
    built = set(i for i in ids if i in byid)
    os.makedirs(f'{root}/place', exist_ok=True)
    for i in built:
        open(f'{root}/place/{i}.html', 'w', encoding='utf-8').write(page(byid[i], county, by_town, by_sub, built, shelves))
    items = ''.join(f'<li><a href="/place/{e(i)}.html">{e(byid[i].get("name"))}</a> — {e(byid[i].get("lane"))}</li>' for i in sorted(built, key=lambda i: byid[i].get('name', '')))
    idx = (head('Place pages (pilot)', 'Wikipedia-style place pages pilot', county) + '<main class="wk"><div class="wk-page"><p class="crumb"><a href="/">← Home</a></p>'
           + f'<h1>Place pages — pilot</h1><p>Wikipedia-style pages for {len(built)} places, built straight from the listing records. Pilot for Dan\'s review.</p><ul>{items}</ul></div></main>' + foot())
    open(f'{root}/place/index.html', 'w', encoding='utf-8').write(idx)
    print(json.dumps({'county': county, 'pages': len(built)}))

if __name__ == '__main__':
    main()
