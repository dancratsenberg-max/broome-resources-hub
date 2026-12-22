"""R8: stage NYSDOH Health Topic pages (FEED-PAGE + PAGE) per county. STAGED ONLY: writes under
staging/health-topics/<county>/ (never sites/), no menu change. Evidence only: title, A-Z aliases, the state page's own
section headings, the official link, and a pointer to the Hub shelf the COMB sheet assigned. No copied body text,
no phone numbers (crisis lines belong to R7), no crew wording."""
import csv, json, os, re, html, glob, collections
REPO = '/home/claude/repo'; W = '/home/claude/work/r8'
NAME = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
BANNED = re.compile(r'(?<![\d-])(911|988|741741)(?![\d-])')
CREW = re.compile(r"\b(?:Sarge|Maxine|Sally|Juno|Vinny|Otis|Runt|Deeds)\b|staged|verified|batch|intake|desk", re.I)
HOLD_N = {'61', '79'}                      # overdose topics -> safety check before any release
SKIPHEAD = re.compile(r'^(home|programs|resources|select a language|connect with us|contact|menu|search|'
                      r'skip to|share|print|related|footer|sign up|subscribe|about us|translate|accessibility|'
                      r'site map|disclaimer|privacy|language assistance|follow us|social media|top of page)', re.I)

def title_clean(t):
    t = html.unescape(t)
    t = re.split(r'\s+[|–—-]\s+(?:New York State Department of Health|NYSDOH|OTDA|Office of|Department of|Health\.ny|NY State|Medicare|ny\.gov)', t)[0]
    t = re.sub(r'\s*-\s*Home$', '', t)
    return t.strip(' |-')

def slug(t): return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', t.lower())).strip('-')[:70]

def profile(fn):
    if not fn: return None
    p = glob.glob(f'{W}/zip/profiles/*{fn.strip()[-40:]}') or glob.glob(f'{W}/zip/profiles/{fn.strip()}')
    if not p: return None
    t = open(p[0]).read()
    src = re.search(r'- Final URL: (\S+)', t) or re.search(r'- Source: (\S+)', t)
    heads = re.search(r'## Page headings\n(.*?)\n\n', t, re.S)
    H = []
    for h in (heads.group(1).splitlines() if heads else []):
        h = h.lstrip('- ').strip()
        if 3 < len(h) < 90 and not h.startswith('[') and not SKIPHEAD.match(h) and h not in H and not BANNED.search(h) and not re.search(r'\d{3}-\d{4}', h):
            H.append(h)
    return {'src': src.group(1) if src else '', 'heads': H[:10]}

def shelf_of(goes):
    m = re.match(r'\s*([a-z0-9-]+--[a-z0-9-]+)', goes or '')
    if m and 'PROPOSED' not in goes: return m.group(1)
    if 'hiv-and-sti' in (goes or ''): return 'healthcare--public-health-and-screenings'
    m = re.match(r'\s*([a-z0-9-]+)', goes or '')
    return m.group(1) if m else ''

def shelf_title(c, s):
    f = f'{REPO}/sites/{c}/sub/{s}.html'
    if os.path.exists(f):
        m = re.search(r'<title>(.*?)(?: ·| \||</title>)', open(f).read(), re.S)
        return (html.unescape(m.group(1)).strip() if m else s), f'/sub/{s}.html'
    f2 = f'{REPO}/sites/{c}/topics/{s}.html'
    if os.path.exists(f2):
        m = re.search(r'<title>(.*?)(?: ·| \||</title>)', open(f2).read(), re.S)
        return (html.unescape(m.group(1)).strip() if m else s), f'/topics/{s}.html'
    return None, None

CSS = ('<style>:root{color-scheme:light dark;--bg:light-dark(#fff,#121417);--ink:light-dark(#1b1d21,#e8e9ec);'
       '--soft:light-dark(#55595f,#a9adb4);--rule:light-dark(#d6d9de,#2f333a);--band:light-dark(#eef2f7,#1c2128);'
       '--hub:light-dark(#1f4fa3,#8db4ff)}body{margin:0;background:var(--bg);color:var(--ink);font:16.5px/1.6 Inter,system-ui,sans-serif}'
       'main{max-width:760px;margin:0 auto;padding:20px 16px 48px}h1,h2{font-family:"Source Serif 4",Georgia,serif;font-weight:600;line-height:1.15}'
       'a{color:var(--hub)}.sub{color:var(--soft)}.box{background:var(--band);border:1px solid var(--rule);border-radius:10px;padding:12px 16px;margin:16px 0}'
       '.hold{background:#fdf1ec;color:#9a2b12;padding:8px 12px;border-radius:8px;font-weight:600}</style>')

def page(c, t, aliases, heads, src, sh_title, sh_url, hold):
    e = html.escape
    li = ''.join(f'<li>{e(h)}</li>' for h in heads)
    al = '; '.join(e(a) for a in aliases)
    body = (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{e(t)} · {NAME[c]} Resources Hub</title><meta name="description" content="{e(t)}: official New York State information and where to find help in {NAME[c]} County.">{CSS}</head><body><main>'
            + ('<p class="hold">HOLD: waiting on the safety check before release.</p>' if hold else '') +
            f'<p class="sub"><a href="/index.html">{NAME[c]} Resources Hub</a> › Health topics</p><h1>{e(t)}</h1>'
            + (f'<p class="sub">Also known as: {al}</p>' if al else '') +
            f'<div class="box"><b>Official information:</b> the New York State Department of Health keeps a page on this topic. '
            f'<a href="{e(src)}" rel="noopener">Read it on the state&#39;s website</a>.</div>'
            + (f'<h2>What the state page covers</h2><ul>{li}</ul>' if li else '') +
            (f'<h2>Help in {NAME[c]} County</h2><p>See <a href="{sh_url}">{e(sh_title)}</a> on the Hub for local places and programs.</p>' if sh_url else '') +
            '<p class="sub">This page points to official sources. It is not medical advice. For questions about your own health, talk with a doctor, nurse or pharmacist.</p>'
            '</main></body></html>')
    return body

def main():
    rows = [r for r in csv.DictReader(open(f'{W}/comb.csv')) if r['DISPOSITION'] in ('FEED-PAGE', 'PAGE')]
    report = []; stats = collections.Counter()
    for c in NAME:
        out = f'{REPO}/staging/health-topics/{c}'; os.makedirs(f'{out}/html', exist_ok=True); os.makedirs(f'{out}/spec', exist_ok=True)
        idx = []; seen = set()
        for r in rows:
            t = title_clean(r['page title']); s = slug(t)
            if s in seen: s = f"{s}-{r['n']}"
            seen.add(s)
            if t.lower().startswith('agency map'): continue
            p = profile(r['profile file']) or {'src': r['source URL'], 'heads': []}
            p['heads'] = [h for h in p['heads'] if h.lower() != t.lower()]
            src = p['src'] or r['source URL']
            aliases = [re.sub(r'^[A-Z]:\s*', '', a).strip() for a in html.unescape(r['A-Z index entries']).split(';') if a.strip()]
            aliases = [a for a in aliases if a.lower() != t.lower()][:4]
            sh = shelf_of(r['goes to']); sh_title, sh_url = shelf_title(c, sh) if sh else (None, None)
            hold = r['n'] in HOLD_N
            pg = page(c, t, aliases, p['heads'], src, sh_title, sh_url, hold)
            txt = html.unescape(re.sub(r'<style.*?</style>|<[^>]+>', ' ', pg, flags=re.S))
            bad = BANNED.search(txt) or CREW.search(txt)
            if bad:
                stats['refused'] += 1; report.append([c, r['n'], t, 'REFUSED: ' + bad.group(0)]); continue
            open(f'{out}/html/{s}.html', 'w').write(pg)
            json.dump({'n': r['n'], 'title': t, 'aliases': aliases, 'headings': p['heads'], 'source': src, 'shelf': sh,
                       'shelf_found': bool(sh_url), 'disposition': r['DISPOSITION'], 'hold': hold}, open(f'{out}/spec/{s}.json', 'w'), indent=1)
            idx.append((t, s, hold)); stats[(c, 'HOLD' if hold else 'staged')] += 1
            if not sh_url: stats[(c, 'no shelf link')] += 1
            report.append([c, r['n'], t, ('HOLD' if hold else 'STAGED') + ('' if sh_url else ' (no shelf link: ' + (sh or '-') + ')'), f'staging/health-topics/{c}/html/{s}.html'])
        idx.sort(key=lambda x: x[0].lower())
        li = ''.join(f'<li><a href="{s}.html">{html.escape(t)}</a>{" (HOLD)" if h else ""}</li>' for t, s, h in idx)
        open(f'{out}/html/index.html', 'w').write(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Health topics A–Z · {NAME[c]} Resources Hub</title>{CSS}</head><body><main><h1>Health topics A–Z</h1><ul>{li}</ul></main></body></html>')
    csv.writer(open(f'{W}/r8-staged-pages.csv', 'w', newline='')).writerows([['county', 'n', 'title', 'status', 'file']] + report)
    print(dict(stats))

main()
