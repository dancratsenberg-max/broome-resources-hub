#!/usr/bin/env python3
""""If it doesn't work out" + "Don't forget" for each guide (Sarge, Dec 17; Dan: guide the whole day).
Source: Maxine's workbook 1Idm6cKhOW4LY7nno28-7CMiZMSvUz6aKrX4znyCeBQM, tabs "Fallback branches" and
"Overlooked needs", saved as JSON (Sheets get_values) to tools/fallbacks/fallbacks.json and overlooked.json.
Shows only the general next-step advice. The agency-handoff column stays out until verified (it is marked UNVERIFIED).
Sentences naming 911/988/741741 are left out: those numbers live only in the crisis strip and Safety strip.
Writes sites/<c>/data/guide-fallbacks.json = {slug: {t: [[dead_end, tip]...], o: [[need, href]...]}}"""
import json, os, re, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H = os.path.dirname(os.path.abspath(__file__))
CRISIS = re.compile(r'\b(911|988|741741)\b|crisis line|suicide')
ORDER = ['closed / no answer', 'waitlist', 'they said no', "I don't qualify", "I don't have the papers", 'they sent me to another agency']
LABEL = {'closed / no answer': "They're closed or don't answer", 'waitlist': 'There is a waitlist', 'they said no': 'They said no',
         "I don't qualify": "I don't qualify", "I don't have the papers": "I don't have the papers", 'they sent me to another agency': 'They sent me somewhere else'}
def clean(tip):
    sents = re.split(r'(?<=[.!?])\s+', tip.strip())
    if any(CRISIS.search(s) for s in sents): return ''  # never a half-sentence tip
    return ' '.join(sents).strip()
F = json.load(open(os.path.join(H, 'fallbacks.json')))['values']; h = F[0]
rows = [dict(zip(h, r)) for r in F[1:] if r]
O = json.load(open(os.path.join(H, 'overlooked.json')))['values']; oh = O[0]
orows = [dict(zip(oh, r)) for r in O[1:] if r]
sid_guide = {}; sid_title = {}
for r in rows:
    sid_title.setdefault(r['situation_id'], r.get('situation title', ''))
    if r.get('guide if any'): sid_guide.setdefault(r['situation_id'], r['guide if any'])
for c in ['broome', 'tioga', 'jefferson']:
    gd = os.path.join(ROOT, 'sites', c, 'situations', 'guide')
    if not os.path.isdir(gd): continue
    have = {f[:-5] for f in os.listdir(gd) if f.endswith('.html')}
    tips = collections.defaultdict(dict); over = collections.defaultdict(list)
    # per guide, use the situation whose title is closest to the guide's own title (not a niche one that also points here)
    gt = {}
    for g in have:
        m = re.search(r'<h1[^>]*>(.*?)</h1>', open(os.path.join(gd, g + '.html'), encoding='utf-8', errors='ignore').read(), re.S)
        gt[g] = set(w[:5] for w in re.findall(r'[a-z]{3,}', re.sub(r'<[^>]+>', ' ', m.group(1)).lower())) if m else set()
    def sim(g, title):
        a = gt.get(g, set()); b = set(w[:5] for w in re.findall(r'[a-z]{3,}', title.lower()))
        sc = len(a & b) / (len(a | b) or 1)
        if re.search(r'holiday|event|christmas|thanksgiving|summer|camp', title, re.I) and not any(w in a for w in ('holid', 'event', 'chris', 'thank', 'summe')): sc -= 0.3
        return sc
    best = {}
    for r in rows:
        g = r.get('guide if any')
        if g in have:
            sc = sim(g, r.get('situation title', ''))
            if g not in best or sc > best[g][0]: best[g] = (sc, r['situation_id'])
    for r in rows:
        g = r.get('guide if any'); de = r.get('dead_end')
        if g not in have or de not in LABEL or de in tips[g] or r['situation_id'] != best[g][1]: continue
        t = clean(r.get('what_to_do_next', ''))
        if len(t) > 20: tips[g][de] = t
    for o in orows:
        g = sid_guide.get(o.get('situation_id'))
        if g not in have: continue
        for part in re.split(r'\s*[;|]\s*', o.get('overlooked needs', '')):
            m = re.match(r'(S\d{4}|E\d+|[A-Z]+-?\d+)\s*:\s*(.+)', part.strip())
            if not m: continue
            txt = m.group(2).strip().rstrip('.')
            if CRISIS.search(txt) or len(txt) < 4: continue
            tg = sid_guide.get(m.group(1))
            href = '/situations/guide/' + tg + '.html' if tg in have and tg != g else '/search.html?q=' + re.sub(r'\s+', '+', re.sub(r'\b(if|when|you|your|cannot|can\'t|relevant)\b.*$', '', txt, flags=re.I).strip() or txt)
            if all(x[0].lower() != txt.lower() for x in over[g]): over[g].append([txt[0].upper() + txt[1:], href])
    out = {}
    for g in have:
        t = [[LABEL[d], tips[g][d]] for d in ORDER if d in tips.get(g, {})]
        o = sorted(over.get(g, []), key=lambda x: not x[1].startswith('/situations/'))[:6]
        if t or o: out[g] = {'t': t, 'o': o}
    json.dump(out, open(os.path.join(ROOT, 'sites', c, 'data', 'guide-fallbacks.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(c, len(out), 'guides,', sum(len(v['t']) for v in out.values()), 'tips,', sum(len(v['o']) for v in out.values()), "don't-forgets")
