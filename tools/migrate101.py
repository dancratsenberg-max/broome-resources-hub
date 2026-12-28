#!/usr/bin/env python3
"""migrate101.py (Sarge, Dec 28 2026; Maxine's 101 Situations migration handoff).
Carries a county's old /door/101-situations.html cards into data/situations-<county>.json, the file
Find My Situation reads, so the old page can retire without losing anything.

  python3 tools/migrate101.py tioga          write sites/tioga/data/situations-tioga.json + report
  python3 tools/migrate101.py tioga --check  report only

Rules (from the handoff):
- County-local: each county's own cards, options and S101 save IDs; never Broome's providers.
- Save IDs are kept exactly, so old My List entries keep resolving on that county's site.
- Guide link: the card's own legacy guide link if it has one, else the same-title guide Broome uses,
  only when that guide file exists in this county. Otherwise left blank and reported (a gap, not a guess).
- Option facts are carried as the old page showed them (historical); nothing new is promoted.
"""
import json, os, re, sys, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

def txt(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()

def parse(c):
    s = open(f'sites/{c}/door/101-situations.html', encoding='utf-8').read()
    out = []
    for m in re.finditer(r'<details class="sit-card"(.*?)</details>', s, re.S):
        head, body = m.group(1), m.group(0)
        at = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', head.split('>')[0]))
        anchor = re.search(r'id="(p11-need-\d+)"', body)
        topic = re.search(r'class="sit-card-topic">([^<·]*)', body)
        main = body.split('data-sit-hub')[0]
        opts = []
        for cm in re.finditer(r'<div class="card">(.*?)</div>', main, re.S):
            cd = cm.group(1)
            o = {'n': txt((re.search(r'<b>(.*?)</b>', cd, re.S) or [None, ''])[1])}
            ps = re.findall(r'<p>(.*?)</p>', cd, re.S)
            desc = []
            for p in ps:
                if 'saveToMyList' in p:
                    o['id'] = re.search(r"saveToMyList\('([^']+)'\)", p).group(1)
                elif 'href="tel:' in p:
                    o['p'] = txt(p)
                elif re.search(r'href="https?://', p) and 'w' not in o:
                    o['w'] = re.search(r'href="(https?://[^"]+)"', p).group(1)
                elif re.search(r'\bNY\b,? ?\d{5}', txt(p)) and 'a' not in o:
                    o['a'] = txt(p)
                elif re.search(r'(?i)\b(mon|tue|wed|thu|fri|sat|sun|a\.m\.|p\.m\.|24/7|hours)\b', txt(p)) and 'h' not in o and desc:
                    o['h'] = txt(p)
                else:
                    desc.append(txt(p))
            o['d'] = ' '.join(x for x in desc if x)
            o.setdefault('w', '')
            opts.append(o)
        gl = re.findall(r'href="/?(situations/guide/[a-z0-9-]+\.html)"', body) + \
             ['situation/' + x for x in re.findall(r'href="\.\./situation/([a-z0-9-]+\.html)"', body)]
        if not opts:   # guide-only cards: carry their Hub picks so the card still names real doors
            for hm in re.finditer(r'<div class="sit-hub-pick">(.*?)</div>', body, re.S):
                hp = hm.group(1)
                o = {'n': txt((re.search(r'<b>(.*?)</b>', hp, re.S) or [None, ''])[1])}
                ps = re.findall(r'<p>(.*?)</p>', hp, re.S)
                o['d'] = txt(ps[0]) if ps else ''
                tel = re.search(r'<a href="tel:[^"]*">([^<]+)</a>', hp)
                if tel: o['p'] = tel.group(1)
                lk = re.search(r'href="(/sub/[^"]+)"', hp)
                o['w'] = lk.group(1) if lk else ''
                opts.append(o)
        out.append({'t': html.unescape(at.get('title', '')), 'folder': at.get('folder', ''),
                    'topic': html.unescape((topic.group(1) if topic else '').strip()),
                    'k': html.unescape(at.get('keywords', '')), 'anchor': anchor.group(1) if anchor else '',
                    'legacy_guides': gl, 'options': opts})
    return out

# Same-county guides checked by hand Dec 28 (title and content read; the guide answers the card). Used only when the file exists.
MAP = {'Beds, furniture and setting up a home': 'situations/guide/furniture-household.html',
       'Clothes, winter gear and household basics': 'situations/guide/clothing.html',
       'Get help with bullying, school refusal or chronic absences': 'situations/guide/school-problems.html',
       'Keep my child in school when we move or lose housing': 'situations/guide/school-enroll.html',
       'Pregnancy support and prenatal help': 'situations/guide/pregnancy.html',
       'Postpartum and newborn support': 'situations/guide/pregnancy.html',
       'Find legal aid or low-cost legal advice': 'situations/guide/legal.html',
       'Inclusive recreation and disability camps': 'situations/guide/adaptive-rec.html',
       'Sports, outdoor activities and therapeutic recreation': 'situations/guide/adaptive-rec.html'}

def main():
    c = sys.argv[1]
    check = '--check' in sys.argv
    cards = parse(c)
    B = json.load(open('sites/broome/data/situations-broome.json'))
    bg = {s['t']: s.get('guide', '') for s in B['situations']}
    rep = {'county': c, 'cards': len(cards), 'options': 0, 'save_ids': 0, 'guide_from_card': 0,
           'guide_from_title': 0, 'no_guide': [], 'no_options': [], 'dup_ids': []}
    seen = {}
    sit = []
    for x in cards:
        g = next((p for p in x['legacy_guides'] if os.path.exists(f'sites/{c}/{p}')), '')
        if g:
            rep['guide_from_card'] += 1
        else:
            cand = bg.get(x['t'], '')
            if not (cand and os.path.exists(f'sites/{c}/{cand}')): cand = MAP.get(x['t'], '')
            if cand and os.path.exists(f'sites/{c}/{cand}'):
                g = cand; rep['guide_from_title'] += 1
            else:
                rep['no_guide'].append(x['t'])
        if not x['options']:
            rep['no_options'].append(x['t'])
        for o in x['options']:
            rep['options'] += 1
            if o.get('id'):
                rep['save_ids'] += 1
                if o['id'] in seen: rep['dup_ids'].append(o['id'])
                seen[o['id']] = x['t']
        sit.append({'guide': g, 'help': '', 't': x['t'], 'folder': x['folder'], 'topic': x['topic'],
                    'k': x['k'], 'anchor': x['anchor'], 'options': x['options']})
    folders = {'all': 'All life areas'}
    for s in sit:
        folders.setdefault(s['folder'], s['topic'])
    data = {'county': c.capitalize(),
            'source': f'live /door/101-situations.html carried over by tools/migrate101.py, Dec 28 2026',
            'folders': folders, 'situations': sit}
    os.makedirs('reports', exist_ok=True)
    json.dump(rep, open(f'reports/migrate101_{c}.json', 'w'), indent=1, ensure_ascii=False)
    if not check:
        json.dump(data, open(f'sites/{c}/data/situations-{c}.json', 'w'), ensure_ascii=False)
    print(json.dumps({k: (len(v) if isinstance(v, list) else v) for k, v in rep.items()}))


def needs(c):
    """Step 2: split each card into the real situations it covers. Source: the desk tracker's 'also' list for
    the card's own guide (staging/situations/broome/tracker.json; S ids are shared across counties), kept only
    where the id exists in this county's situations-all.json. Titles join the card's search words so a
    resident's own wording finds it. No title matching, no guessing."""
    T = json.load(open('staging/situations/broome/tracker.json'))
    A = {i[0]: i[1] for i in json.load(open(f'sites/{c}/data/situations-all.json'))['items']}
    p = f'sites/{c}/data/situations-{c}.json'; d = json.load(open(p))
    rep = {'cards': 0, 'split': 0, 'links': 0, 'unsplit': []}
    for s in d['situations']:
        rep['cards'] += 1
        g = s.get('guide', '')
        slug = os.path.basename(g)[:-5] if g.startswith('situations/guide/') else ''
        ids = [i for i in (T.get(slug, {}).get('also') or []) if i in A]
        if ids:
            s['needs'] = ids
            base = s.get('k_was', s['k']); s['k_was'] = base
            s['k'] = base + ' ' + ' '.join(A[i] for i in ids)
            rep['split'] += 1; rep['links'] += len(ids)
        else:
            rep['unsplit'].append(s['t'])
    json.dump(d, open(p, 'w'), ensure_ascii=False)
    json.dump(rep, open(f'reports/migrate101_needs_{c}.json', 'w'), indent=1, ensure_ascii=False)
    print(c, {k: (len(v) if isinstance(v, list) else v) for k, v in rep.items()})

if __name__ == '__main__':
    if '--needs' in sys.argv: needs(sys.argv[1])   # run after the carry-over; re-running the carry-over drops needs
    else: main()
