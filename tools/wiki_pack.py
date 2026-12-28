#!/usr/bin/env python3
"""Starter packs for wiki builders (Sarge, Dec 28 2026; Dan adopted Maxine's "scripts first, workers second").
A page starts from what the Hub already holds; the worker researches only the flagged gaps and does the writing.

  python3 tools/wiki_pack.py QUEUE.csv START END OUT.md
      QUEUE.csv  a worker list (columns: #, county, listing_id, ...)
      START END  queue row numbers (inclusive)

For every card the pack gives:
  - the card as the masters hold it (name, town, address, phone, website, hours, what, shelf, sources)
  - FACT FLAGS: what is missing or suspect on the card (no website, no phone, no hours, no source, registry-only
    source, hidden street) -> these are the ONLY facts the worker needs to go find
  - pages that already list it, or already cover its shelf in its county (add to / upgrade those; don't duplicate)
  - situations it is already attached to, and the guide each situation points at (situation links to use)
  - saved "how this place helps" lines from earlier research (tools/match/helps)
Maxine's facts engine / Site Checker flags slot into FACT FLAGS when her file is present
(staging/factcheck/<county>-flags.json: {listing_id: ["flag", ...]}).
Nothing here is a verified fact for the page: every fact still gets checked on the provider's own page."""
import csv, glob, json, os, re, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
REG = re.compile(r'(?i)opengovny|bizapedia|opencorporates|npino|npiprofile|corporationwiki|manta\.com|mapquest|yelp|chamberofcommerce\.com|buzzfile|dnb\.com')
_C = {}

def county(c):
    if c in _C:
        return _C[c]
    D = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    M = {r['id']: r for r in (D if isinstance(D, list) else D['records'])}
    specs = {}
    for f in glob.glob(f'staging/orgs/{c}/spec/*.json'):
        specs[os.path.basename(f)[:-5]] = json.load(open(f, encoding='utf-8'))
    onpage = collections.defaultdict(list)
    for slug, s in specs.items():
        for i in (s.get('listing_ids') or []) + (s.get('related_ids') or []):
            onpage[i].append(slug)
    shelfpages = collections.defaultdict(set)
    for slug, s in specs.items():
        for i in s.get('listing_ids') or []:
            for sh in M.get(i, {}).get('shelves') or []:
                shelfpages[sh].add(slug)
    sp = json.load(open(f'sites/{c}/data/sit-places-{c}.json', encoding='utf-8')).get('places', {})
    sit_of = collections.defaultdict(list)
    for sid, ids in sp.items():
        for i in ids:
            sit_of[i].append(sid)
    items = json.load(open(f'sites/{c}/data/situations-all.json', encoding='utf-8')).get('items', [])
    stext = {x[0]: x[1] for x in items if isinstance(x, list) and len(x) > 1}
    guides = json.load(open(f'sites/{c}/data/situation-guides-{c}.json', encoding='utf-8'))
    helps = {}
    for f in glob.glob('tools/match/helps/*.json'):
        try:
            for i, h in json.load(open(f, encoding='utf-8')).items():
                helps.setdefault(i, {}).update(h)
        except Exception:
            pass
    flags = {}
    ff = f'staging/factcheck/{c}-flags.json'
    if os.path.exists(ff):
        flags = json.load(open(ff, encoding='utf-8'))
    _C[c] = (M, specs, onpage, shelfpages, sit_of, stext, guides, helps, flags)
    return _C[c]

def card_flags(r, extra):
    f = []
    if not r.get('website'):
        f.append('no website on card: find the provider\'s own page')
    if not r.get('phone'):
        f.append('no phone on card')
    if not (r.get('hours') or r.get('schedule')):
        f.append('no hours: find them on the provider\'s page, or write "Call ahead"')
    src = ' '.join(str(r.get(k) or '') for k in ('source', 'website'))
    if not r.get('source'):
        f.append('no source recorded on card')
    elif REG.search(src):
        f.append('card source is a registry/directory (a lead only): confirm on the provider\'s own page or a government page')
    if r.get('hide_street'):
        f.append('street address is hidden: do NOT print a street')
    if not (r.get('what') or r.get('description')):
        f.append('no description: what does it actually do?')
    return f + list(extra)

def pack(qfile, a, b, out):
    rows = [r for r in csv.DictReader(open(qfile, encoding='utf-8')) if a <= int(r['#']) <= b]
    L = [f'# Starter pack — {os.path.basename(qfile)} — rows {a}–{b}', '',
         'Start each page from this. It is what the Hub already holds, so do NOT re-gather it. Research ONLY the '
         'FACT FLAGS and the depth the crew standard asks for (steps, what to bring, what if this doesn\'t work), then '
         'write. Every fact on the page is still checked on the provider\'s own page or a government page.', '']
    for r in rows:
        if 'DONE' in (r.get('status') or ''):
            L += [f'## Row {r["#"]} — {r["listing_id"]} — already done ({r["status"]})', '']
            continue
        c = r['county']
        M, specs, onpage, shelfpages, sit_of, stext, guides, helps, flags = county(c)
        i = r['listing_id']
        x = M.get(i)
        if not x:
            L += [f'## Row {r["#"]} — {i} — NOT IN MASTERS (pulled or merged): skip, note it in your log', '']
            continue
        if x.get('pulled') or x.get('merged_into'):
            L += [f'## Row {r["#"]} — {i} — {x.get("name")} — PULLED/MERGED ({x.get("pull_reason") or x.get("merged_into")}): skip', '']
            continue
        L.append(f'## Row {r["#"]} — {i} — {x.get("name")} ({c.title()})')
        for k, lab in (('town', 'Town'), ('address', 'Address'), ('phone', 'Phone'), ('website', 'Website'), ('hours', 'Hours'),
                       ('what', 'What the card says'), ('who', 'Who'), ('cost', 'Cost'), ('source', 'Source on card')):
            v = x.get(k)
            if v and not (k == 'address' and x.get('hide_street')):
                L.append(f'- {lab}: {v}')
        L.append(f'- Shelf: {", ".join(x.get("shelves") or []) or x.get("category") or "unsorted"}')
        fl = card_flags(x, flags.get(i, []))
        L.append('- **FACT FLAGS (research only these):** ' + ('; '.join(fl) if fl else 'none: the card is complete, go straight to depth and writing'))
        if onpage.get(i):
            L.append('- **Already on page(s):** ' + ', '.join(f'{c}/{s}' for s in onpage[i]) + '. Upgrade that page and give this card its own line there. Do not build a second page.')
        else:
            near = sorted({p for sh in (x.get('shelves') or []) for p in shelfpages.get(sh, ())})[:6]
            if near:
                L.append('- Pages on the same shelf (add this card to one if it fits, as its own line): ' + ', '.join(f'{c}/{p}' for p in near))
        sids = sit_of.get(i, [])[:8]
        if sids:
            L.append('- **Situations it is attached to (link these guides):** ' + '; '.join(
                f'{s} "{stext.get(s, "")}" → /{guides.get(s, "")}' if guides.get(s) else f'{s} "{stext.get(s, "")}" (no guide yet)' for s in sids))
        else:
            L.append('- Situations: none attached. Pick the real-life situations this place answers and name them in your log.')
        h = helps.get(i)
        if h:
            L.append('- Saved research ("how it helps", unverified): ' + ' | '.join(f'{k}: {v}' for k, v in list(h.items())[:4]))
        L.append('')
    open(out, 'w', encoding='utf-8').write('\n'.join(L))
    return len(rows)

def page_pack(c, slugs, out):
    import wiki_gate as G
    M, specs, onpage, shelfpages, sit_of, stext, guides, helps, flags = county(c)
    L = [f'# Page upgrade pack — {c.title()} — {len(slugs)} pages', '',
         'Each page below is LIVE and thin. Rebuild it whole to the crew standard. You get the page as it stands, '
         'its gate gaps (what is missing), every card on it with that card\'s FACT FLAGS, its situations, and saved research. '
         'Research only the gaps; reuse what is here. Every fact still gets checked on the provider\'s own page.', '']
    for slug in slugs:
        sp = specs.get(slug)
        if not sp:
            continue
        g, gaps, unnamed, n = G.grade(sp, M)
        L += [f'## {c}/{slug} — {sp.get("name")}', f'- Grade now: {g}. Gaps: {" ".join(gaps) or "none"}',
              f'- Live: https://{c}.resourcehubs.org/org/{slug}.html', f'- Sources on page: ' + '; '.join(x.get('url', '') for x in sp.get('sources') or [] if isinstance(x, dict))]
        for i in (sp.get('listing_ids') or [])[:25]:
            x = M.get(i)
            if not x or x.get('pulled') or x.get('merged_into'):
                L.append(f'  - {i}: PULLED/MERGED or missing — take it off the page'); continue
            fl = card_flags(x, flags.get(i, []))
            L.append(f'  - {i} {x.get("name")} | {x.get("phone") or "no phone"} | {x.get("website") or "no website"}' + (' | NOT NAMED ON PAGE' if i in unnamed else '') + (f' | flags: {"; ".join(fl)}' if fl else ''))
            sids = sit_of.get(i, [])[:4]
            if sids:
                L.append('    situations: ' + '; '.join(f'{s} "{stext.get(s, "")}" → /{guides.get(s, "")}' for s in sids))
        L.append('')
    open(out, 'w', encoding='utf-8').write('\n'.join(L))
    return len(slugs)

if __name__ == '__main__':
    if sys.argv[1] == '--pages':   # python3 tools/wiki_pack.py --pages COUNTY SLUGFILE OUT.md
        sys.path.insert(0, os.path.join(ROOT, 'tools'))
        print('pages packed', page_pack(sys.argv[2], [l.strip() for l in open(sys.argv[3]) if l.strip()], sys.argv[4]))
    else:
        q, a, b, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        print('rows packed', pack(q, a, b, out))
