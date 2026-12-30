#!/usr/bin/env python3
"""guide_chain.py (Sarge, Dec 29 2026): chain every step-by-step guide and answer page through Dan's seven-stage flow.
Browser check found the pages stop at "here are the places": no save button, no tool, no link between guides and answers.
Writes /data/guide-chain.json per county:  { "<page address>": { "tools": [[title, address]], "more": [[title, address, kind]], "nosave": bool } }
  tools  = the Hub's mini tools for the shelves this page's own places sit on (stage 6, taking action)
  more   = the closest answer pages (for a guide) or guides (for an answer) by shared words in title and summary (stage 7, plan B)
  nosave = true on safety topics: no save buttons there, nothing left on a shared phone
Read by /assets/guide-chain.js, which also adds the save buttons (stage 5).
Run after every build:  guide_chain.py <repo root> [--install] [--tools-from approved.csv] [--propose proposals.csv] [--links]
--propose writes the tool each page WOULD get from the site's own sub-shelf tool list, for a person to check.
--tools-from shows only the tools in a checked file. With neither, pages get save buttons and no tool block: matching by shelf alone put wrong tools on some pages in testing.
--links also writes guide-to-answer links from shared words. OFF by default: in testing it paired unrelated pages.
--install copies guide-chain.js into /assets/ and adds its script tag to each guide and answer page (once, exact anchor)."""
import sys, re, json, html, pathlib, shutil, collections
TAG = '<script src="/assets/guide-chain.js?v=20261229a" defer></script>'
ANCHOR = '<script src="/assets/quick-exit.js'
SAFETY = re.compile(r"abus|violen|stalk|assault|traffick|order-of-protection|order of protection|unsafe at home|rape|suicid|self-harm|self harm|overdos|teen-dating|safe-leave|hiding|shelter-dv|restraining|guide/crisis\.html|in crisis|gun-safety|worried about a gun|hate-crime|hate crime|harass|online-safety|threatening my kid", re.I)
STOP = set("the and for with from that this what where when how can need want help get have has are was not you your near find about does who why out our any all its into there some please looking got just did will would should could been being they them their she her him his but because much many before after back going wont cant dont isnt doesnt to of in on at my me is it an or do we be am as by so up if no us he i a".split())
def slug(s): return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower().replace('&', 'and'))).strip('-')
def clean(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
def stem(w):
    if len(w) < 5: return w[:-1] if len(w) > 3 and w.endswith('s') else w
    v = re.sub(r'(ing|ed|es|s)$', '', re.sub(r'ies$', 'y', w)); return v if len(v) > 3 else w
def toks(s): return {stem(w) for w in re.sub(r'[^a-z0-9]+', ' ', s.lower()).split() if len(w) > 1 and w not in STOP}
def head(s):
    m = re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S | re.I); t = clean(m.group(1)) if m else ''
    d = re.search(r'<p class="(?:sub|lead)"[^>]*>(.*?)</p>', s, re.S | re.I); x = clean(d.group(1)) if d else ''
    return t, x
def main():
    root = pathlib.Path(sys.argv[1]); install = '--install' in sys.argv; here = pathlib.Path(__file__).parent
    import csv
    approved = {}; proposals = []
    if '--tools-from' in sys.argv:   # CSV: county,page,title,tool 1,address 1,tool 2,address 2,tool 3,address 3  (delete or change tools that do not fit; keep the row)
        for r in csv.reader(open(sys.argv[sys.argv.index('--tools-from') + 1], encoding='utf-8')):
            if len(r) >= 5 and r[0] in ('broome', 'tioga', 'jefferson'):
                approved[(r[0], r[1])] = [[r[i], r[i + 1]] for i in (3, 5, 7) if i + 1 < len(r) and r[i].strip() and r[i + 1].strip()]
    for c in ('broome', 'tioga', 'jefferson'):
        site = root / 'sites' / c
        shelf = {r['id']: slug(r['shelf'].split(' / ')[0]) for r in json.loads((site / 'phase20-search-index.json').read_text(encoding='utf-8')) if r.get('shelf')}
        sub = {}
        for r in json.loads((site / 'phase20-search-index.json').read_text(encoding='utf-8')):
            m = re.match(r'sub/([a-z0-9-]+)\.html', r.get('href', ''))
            if m: sub[r['id']] = m.group(1)
        # the site's own sub-shelf -> tools list (data/mini-apps-index.json) is the join; the four tools that sit on every shelf are left out
        EVERY = {'Plan a visit', 'Compare options', 'Plan transportation', 'What else can help?', 'My Calendar'}
        fine = {}
        try:
            for k, lst in json.loads((site / 'data' / 'mini-apps-index.json').read_text(encoding='utf-8')).items():
                for x in lst:
                    u = str(x.get('url', '')).lstrip('/').split('?')[0]; f = site / u
                    if x.get('title') and x['title'] not in EVERY and u and (f.is_file() or (f / 'index.html').is_file()): fine.setdefault(k, []).append([x['title'], u])
        except Exception: pass
        tools = collections.defaultdict(list)
        for p in sorted((site / 'mini').glob('all--*--*.html')):
            parts = p.name[:-5].split('--'); t, _ = head(p.read_text(encoding='utf-8', errors='ignore'))
            if len(parts) >= 3 and t: tools[parts[1]].append([t, 'mini/' + p.name])
        # the site's own curated shelf -> tools list comes first (tenant checklist, pantry finder...); mini tools fill shelves it leaves empty
        spots = {}
        try:
            for sh, lst in json.loads((site / 'data' / 'tool-spots.json').read_text(encoding='utf-8')).items():
                for x in lst:
                    u = str(x.get('link', '')).lstrip('/'); f = site / u
                    if u and not u.startswith('http') and (f.is_file() or (f / 'index.html').is_file()) and x.get('t'): spots.setdefault(sh, []).append([x['t'], u])
        except Exception: pass
        fit = {}
        try:
            sp = json.loads((site / 'data' / f'sit-places-{c}.json').read_text(encoding='utf-8')).get('places', {})
            gm = json.loads((site / 'data' / f'situation-guides-{c}.json').read_text(encoding='utf-8'))
            for sid, addr in gm.items(): fit.setdefault(str(addr), []).extend(sp.get(sid, []))
        except Exception: pass
        pages = []
        for folder, kind in (('situations/guide', 'Step-by-step guide'), ('answers', 'Answer')):
            for p in sorted((site / folder).glob('*.html')):
                if p.name == 'index.html': continue
                s = p.read_text(encoding='utf-8', errors='ignore'); t, x = head(s)
                if not t: continue
                addr = p.relative_to(site).as_posix()
                ids = re.findall(r'href="/place/([A-Za-z0-9-]+)"', s) + [str(i) for i in fit.get(addr, [])]
                pages.append(dict(addr=addr, kind=kind, t=t, T=toks(t), X=toks(x), ids=ids, path=p, safety=bool(SAFETY.search(addr + ' ' + t))))
        import math
        df = collections.Counter(k for g in pages for k in g['T'] | g['X'])
        idf = {k: math.log(len(pages) / n) for k, n in df.items()}
        out = {}; stats = collections.Counter()
        for g in pages:
            cnt = collections.Counter(sub[i] for i in g['ids'] if i in sub)
            tl = []
            total = sum(cnt.values())
            for sh, n in cnt.most_common():
                if n * 4 < total: break            # only sub-shelves that hold a quarter or more of this page's places
                for t in fine.get(sh, []):
                    if t not in tl: tl.append(t)
                if len(tl) >= 3: break
            proposals.append([c, g['addr'], g['t']] + [x for t in (tl[:3] + [['', '']] * 3)[:3] for x in t])
            tl = approved.get((c, g['addr']), [])   # a tool only shows once a person has approved it for that page (The Rounds: generated links are proposals)
            want = 'Answer' if g['kind'] != 'Answer' else 'Step-by-step guide'
            sc = []
            for o in pages:
                if o['kind'] != want: continue
                tt = g['T'] & o['T']; tx = (g['T'] & o['X']) | (g['X'] & o['T'])
                w = sum(idf.get(k, 0) for k in tt) + 0.5 * sum(idf.get(k, 0) for k in tx - tt)
                # two or more shared title words, or one rare one backed by the summary; a single common word (landlord, notice) is not a match
                if (len(tt) >= 2 and w >= 5.5) or (len(tt) >= 1 and w >= 7.5): sc.append((w, o))
            sc.sort(key=lambda a: (-a[0], len(a[1]['t'])))
            more = [[o['t'], o['addr'], o['kind']] for _, o in sc[:3]] if '--links' in sys.argv else []   # word matching alone gave wrong pairs in testing; off until a real join exists
            out[g['addr']] = {'tools': tl[:3], 'more': more, 'nosave': g['safety']}
            stats['pages'] += 1; stats['with tools'] += bool(tl); stats['with more'] += bool(more); stats['no-save (safety)'] += g['safety']
        (site / 'data' / 'guide-chain.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(c, dict(stats), 'shelves with no tool on these pages:', sorted({sub[i] for g in pages for i in g['ids'] if i in sub} - set(fine))[:8])
        if install:
            shutil.copyfile(here / 'guide-chain.js', site / 'assets' / 'guide-chain.js'); added = skipped = 0
            for g in pages:
                s = g['path'].read_text(encoding='utf-8')
                if 'guide-chain.js' in s: continue
                m = re.findall(r'<script[^>]*src="/assets/quick-exit\.js[^"]*"[^>]*>', s)
                if len(m) != 1: skipped += 1; continue
                g['path'].write_text(s.replace(m[0], TAG + m[0]), encoding='utf-8'); added += 1
            print('  script tag added to', added, 'pages; skipped (anchor not found once):', skipped)
    if '--propose' in sys.argv:
        out_csv = sys.argv[sys.argv.index('--propose') + 1]
        w = csv.writer(open(out_csv, 'w', newline='', encoding='utf-8')); w.writerow(['county', 'page', 'title', 'tool 1', 'address 1', 'tool 2', 'address 2', 'tool 3', 'address 3']); w.writerows(proposals); print('proposals written:', len(proposals), out_csv)
main()
