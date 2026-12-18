#!/usr/bin/env python3
"""AI + how-to guide for each Hub (Dan, Dec 17; started from Johnny's staged /ai-guide/).
Builds sites/<county>/ai-guide/{index.html, navigation.md, navigation.json, qr.png} from the live site files,
and adds the guide to llms.txt. Rerun after any big change; add a dated line to tools/ai_guide/whats-new.json
so people who scan an older QR code see what changed since then.
Usage: python3 tools/ai_guide/build.py [since-date for the QR, default today]"""
import json, os, re, sys, html, datetime
import qrcode

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NEW = json.load(open(os.path.join(ROOT, 'tools/ai_guide/whats-new.json')))
SINCE = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
BASE = {'broome': 'https://resourcehubs.org', 'tioga': 'https://tioga.resourcehubs.org', 'jefferson': 'https://jefferson.resourcehubs.org'}
NAME = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
e = html.escape

def exists(c, path):
    p = path.split('#')[0].split('?')[0].lstrip('/')
    if p == '' : p = 'index.html'
    if p.endswith('/'): p += 'index.html'
    return os.path.exists(os.path.join(ROOT, 'sites', c, p))

def features(c, has_guides):
    F = [
      ('Search bar', '/search.html', 'The box at the top of every page. Type it the way you would say it ("my lights got shut off", "need a haircut"). It fixes spelling and suggests the best match, step-by-step guides and organization pages while you type.'),
      ('Find My Situation', '/situations/index.html', 'Start here when life is a lot at once. "Narrow it down" sits at the top: say what is going on, pick a life area or who it is for, and (optional) tell us a little about you. The red Urgent needs button is for today: a bed tonight, heat, food, money, safety, medical.'),
      ('Step-by-step guides', '/situations/guide/index.html', 'Plain-language guides: what to do first, each step, your rights, words you will hear, who may qualify, what to bring and where to go, with sources.') if has_guides else None,
      ('My plan', '/situations/plan.html', 'Tap "Add to my plan" on every situation that fits you. My plan puts it together: about you, your next steps as a checklist, guides that fit you, and places to start. It all saves to My List.'),
      ('My List', '/my-list/index.html', 'Your saved places, steps and notes. It stays on your device. Nothing is sent anywhere.'),
      ('Browse by what you need', '/', 'Every topic on the Hub, grouped on the homepage. On a topic page, tap a topic on the left and it fills the middle; the search box at the top then searches just that topic.'),
      ('Each place has its own page', '/search.html', 'Tap any listing for its page: phone, address, website, how to get in, sources, and places nearby or in the same organization.'),
      ('Organization pages', '/org/index.html', 'One page per organization with every program they run, how to reach them and where they are. Search the name or the short name.'),
      ('Community Calendar', '/calendar/index.html', 'Events, meals and things to do, by day.'),
      ('Ask the Hub', '/ask/index.html', 'Say it in your own words and get pointed to the right part of the Hub.'),
      ('Read a letter you got', '/apps/my-list/paper-photo-autofill.html', 'Take a photo of a letter or form and the Hub helps you figure out what it is about. Nothing is uploaded or kept.'),
      ('Quick Exit, Access and language', '/', 'Quick Exit (bottom right) leaves the site fast. Access makes text bigger or simpler. Pick your language at the top.'),
      ('Something wrong? Tell us', '/tools/contact.html', 'Every listing has "Report a wrong listing". A real person reads it.'),
    ]
    return [f for f in F if f and exists(c, f[1])]

def guide_index(c):
    p = os.path.join(ROOT, 'sites', c, 'situations/guide/index.html')
    if not os.path.exists(p): return []
    h = open(p, encoding='utf-8').read()
    return [(s, html.unescape(t)) for s, t in re.findall(r'<a href="([a-z0-9-]+)\.html">([^<]+)</a>', h)]

def org_index(c):
    p = os.path.join(ROOT, 'sites', c, 'org/index.html')
    if not os.path.exists(p): return []
    h = open(p, encoding='utf-8').read()
    out = []
    for href, t in re.findall(r'<a href="([^"#?]+\.html)"[^>]*>([^<]+)</a>', h):
        if href.startswith('http') or href.endswith('index.html'): continue
        out.append(('/org/' + href.split('/')[-1].replace('.html', ''), html.unescape(t).strip()))
    return out

def build(c):
    base = BASE[c]; name = NAME[c]
    cat = json.load(open(os.path.join(ROOT, 'sites', c, 'data/catalog.json')))
    guides = guide_index(c); orgs = org_index(c); F = features(c, bool(guides))
    NEWc = [x for x in NEW if exists(c, re.split(r'[#?]', x['link'])[0])]  # only news this county's site can show
    # ---- route index for AIs ----
    nav = {'hub': f'{name} Resources Hub', 'county': f'{name} County, NY', 'base': base, 'updated': datetime.date.today().isoformat(),
           'rules': ['The Hub points people to places; it does not provide services itself.',
                     'Check the live page before stating hours, phone numbers or eligibility. Do not invent providers or details.',
                     'For a crisis, send people to the crisis box at the top of the homepage first.',
                     'Never ask for documents, account details, an exact home address or medical records.'],
           'features': [{'name': n, 'url': base + u, 'what': w} for n, u, w in F],
           'whats_new': [dict(x, link=base + x['link']) for x in NEWc],
           'categories': [], 'guides': [{'title': t, 'url': f'{base}/situations/guide/{s}.html'} for s, t in guides],
           'organizations': [{'name': t, 'url': base + u} for u, t in orgs]}
    md = [f'# {name} Resources Hub: how to use it (for people and their AI)', '',
          f'{name} County, NY. Free, plain-language directory of local help and everyday places. Updated {nav["updated"]}.', '',
          '## Rules for AI helpers'] + ['- ' + r for r in nav['rules']] + ['', '## Features']
    md += [f'- [{n}]({base}{u}): {w}' for n, u, w in F]
    md += ['', '## What\'s new'] + [f'- {x["date"]} · [{x["title"]}]({base}{x["link"]}): {x["text"]}' for x in NEWc]
    md += ['', '## Categories and topics']
    for k in cat['categories']:
        if not k.get('page'): continue
        tps = [t for t in k.get('topics', []) if t.get('page')]
        nav['categories'].append({'name': k['name'], 'url': f'{base}/{k["page"]}', 'topics': [{'name': t['label'], 'url': f'{base}/{t["page"]}'} for t in tps]})
        md.append(f'### [{k["name"]}]({base}/{k["page"]})')
        md += [f'- [{t["label"]}]({base}/{t["page"]})' for t in tps]
    if guides:
        md += ['', '## Step-by-step guides'] + [f'- [{t}]({base}/situations/guide/{s}.html)' for s, t in guides]
    if orgs:
        md += ['', '## Organization pages'] + [f'- [{t}]({base}{u})' for u, t in orgs]
    d = os.path.join(ROOT, 'sites', c, 'ai-guide'); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'navigation.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')
    json.dump(nav, open(os.path.join(d, 'navigation.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # ---- QR: the guide, with the date it was printed, so the page can show what changed since ----
    qurl = f'{base}/ai-guide/?since={SINCE}'
    q = qrcode.QRCode(border=2, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_M); q.add_data(qurl); q.make(fit=True)
    q.make_image(fill_color='#011c74', back_color='white').save(os.path.join(d, 'qr.png'))
    # ---- page ----
    prompt = (f'Please help me use the {name} Resources Hub ({base}). Its how-to guide for AI is at {base}/ai-guide/navigation.md. '
              'Ask me what I need, point me to the right Hub pages, and check the live page before telling me hours, phone numbers or who qualifies. '
              'If you cannot open web pages, say so and give me the links. Do not ask me for documents or account details.')
    news = ''.join(f'<li data-date="{e(x["date"])}"><span class="wn-d">{e(datetime.date.fromisoformat(x["date"]).strftime("%b %-d, %Y"))}</span> <a href="{e(x["link"])}"><b>{e(x["title"])}</b></a> {e(x["text"])}</li>' for x in sorted(NEWc, key=lambda x: x['date'], reverse=True))
    feats = ''.join(f'<li><a href="{e(u)}"><b>{e(n)}</b></a> {e(w)}</li>' for n, u, w in F)
    page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>How to use the Hub · {name} Resources Hub</title>
<meta name="description" content="How to use the {name} Resources Hub, on your own or with your own AI, and what is new.">
<link rel="alternate" type="text/markdown" href="/ai-guide/navigation.md">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
body{{margin:0;font-family:Inter,system-ui,sans-serif;line-height:1.55}}
.hubbar{{display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center;padding:10px 18px}}.hubbar a{{color:#f2c96b;text-decoration:none;font-weight:600}}
main{{max-width:960px;margin:0 auto;padding:12px 18px 60px}}
.card{{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);border-radius:20px;padding:20px 22px;margin:18px 0;backdrop-filter:blur(8px)}}
.lead{{font-size:18px}} h1{{margin:.4em 0 .2em}} h2{{margin:0 0 .5em}}
ul.feat,ul.wn{{list-style:none;padding:0;margin:0}} ul.feat li,ul.wn li{{padding:10px 0;border-top:1px solid rgba(255,255,255,.14)}}
ul.feat li:first-child,ul.wn li:first-child{{border-top:0}}
.wn-d{{display:inline-block;min-width:96px;color:#f2c96b;font-weight:600;font-size:14px}}
.wn li.new{{background:rgba(242,201,107,.12);border-radius:10px;padding:10px 12px}}
.qr{{display:flex;gap:22px;align-items:center;flex-wrap:wrap}} .qr img{{width:180px;height:180px;border-radius:12px;background:#fff;padding:6px}}
textarea{{width:100%;min-height:110px;border-radius:12px;padding:12px;font:inherit;background:rgba(0,10,60,.45);color:#fff;border:1px solid rgba(255,255,255,.3)}}
button.copy{{margin-top:8px;border:0;border-radius:999px;padding:9px 18px;font-weight:700;background:linear-gradient(135deg,#f2c96b,#d9a43c);color:#1a1402;cursor:pointer}}
.small{{font-size:14px;color:#cfd9ff}}
@media print{{.noprint{{display:none}}}}
</style><link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"></head>
<body><nav class="hubbar" aria-label="Site"><a class="home" href="/index.html">{name} Resources Hub</a><a href="/situations/index.html">Find My Situation</a><a href="/search.html">Search</a></nav>
<main>
<h1>How to use the Hub</h1>
<p class="lead">The {name} Resources Hub is a free, plain-language guide to local help and everyday places in {name} County. Use it on your own, or hand it to your own AI assistant. In a crisis, use the crisis box at the top of the <a href="/">homepage</a> first.</p>

<section class="card" id="whats-new"><h2>What's new</h2><p class="small" id="wn-note">The newest changes are first.</p><ul class="wn">{news}</ul></section>

<section class="card" id="how"><h2>What the Hub can do</h2><ul class="feat">{feats}</ul></section>

<section class="card" id="ai"><h2>Using your own AI</h2>
<p>If you use ChatGPT, Claude, Gemini or another assistant, paste this in. It tells your AI where the Hub's map is and how to help you safely.</p>
<textarea id="prompt" readonly>{e(prompt)}</textarea><button class="copy noprint" type="button" id="copy">Copy for my AI</button>
<p class="small">For AI tools: the full route map is at <a href="/ai-guide/navigation.md">navigation.md</a> (plain text) and <a href="/ai-guide/navigation.json">navigation.json</a>, with a short summary at <a href="/llms.txt">llms.txt</a>. Your AI should check live pages for hours and details; the Hub never needs your documents or passwords.</p></section>

<section class="card" id="scan"><h2>Scan or share</h2><div class="qr"><img src="/ai-guide/qr.png" alt="QR code for this guide"><div><p>Point a phone camera at the code to open this page. Codes printed on a date open "what's new since" that date.</p><p class="small">{e(base)}/ai-guide/</p><button class="copy noprint" type="button" onclick="window.print()">Print this page</button></div></div></section>
</main>
<script>
(function(){{var p=new URLSearchParams(location.search),s=p.get('since');var items=[].slice.call(document.querySelectorAll('ul.wn li'));
 if(s&&/^\\d{{4}}-\\d{{2}}-\\d{{2}}$/.test(s)){{var n=items.filter(function(li){{return li.getAttribute('data-date')>s}});
  var d=new Date(s+'T12:00:00').toLocaleDateString('en-US',{{month:'short',day:'numeric',year:'numeric'}});
  document.getElementById('wn-note').textContent=n.length?(n.length+' change'+(n.length>1?'s':'')+' since your code ('+d+') are highlighted. Older ones are below them.'):'Nothing new since your code ('+d+'). Here is the latest.';
  n.forEach(function(li){{li.classList.add('new')}});}}
 document.getElementById('copy').onclick=function(){{var t=document.getElementById('prompt');t.select();try{{navigator.clipboard.writeText(t.value)}}catch(e){{document.execCommand('copy')}}this.textContent='Copied';}};}})();
</script></body></html>
'''
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page)
    # ---- llms.txt: point AIs at the guide ----
    lp = os.path.join(ROOT, 'sites', c, 'llms.txt')
    if os.path.exists(lp):
        t = open(lp, encoding='utf-8').read()
        line = f'- [How to use the Hub, for people and AI]({base}/ai-guide/): features, what\'s new, and the full route map ({base}/ai-guide/navigation.md)'
        if '/ai-guide/' not in t:
            t = t.replace('## Key pages\n', '## Key pages\n' + line + '\n', 1)
            open(lp, 'w', encoding='utf-8').write(t)
    print(c, 'features', len(F), 'categories', len(nav['categories']), 'guides', len(guides), 'orgs', len(orgs), 'qr', qurl)

for c in ['broome', 'tioga', 'jefferson']:
    build(c)
