#!/usr/bin/env python3
"""dir_fill.py (Sarge, Dec 30 2026; Deeds's ruling the same night): answers from a county or state agency's own official directory.

The ruling: an official directory counts as a source for the facts it states, IF the answer says the source and edition
on its face, only current editions are used, the provider's own page wins any conflict, and the quoted words are
verbatim from the directory (the checker reads the saved directory page).

  python3 tools/dir_fill.py save  <pdf> <slug> "<title>" "<edition, e.g. January 2026>" <county> <public address of the PDF>
  python3 tools/dir_fill.py find  <slug> [out.json]

save  writes the directory's text, one file per page, to staging/directories/<slug>/ (needs pdftotext).
find  splits each page into entries (title, text, phone), binds an entry to a card by its PHONE NUMBER (one live card in
      that county with that number, or the one whose name matches the entry), and offers the sentences that mention
      cost, insurance, how to get in, or who it is for. It writes candidates only; a reader keeps the true ones.
Fenced lanes and Dan's holds are left out. Nothing here touches masters or the sites."""
import json, os, re, sys, subprocess, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
D = os.path.join(ROOT, 'staging', 'directories')
PHONE = re.compile(r'\(?\b(\d{3})\)?[-. ]\s?(\d{3})[-. ](\d{4})\b')


def save(pdf, slug, title, edition, county, url):
    d = os.path.join(D, slug); os.makedirs(d, exist_ok=True)
    txt = subprocess.run(['pdftotext', pdf, '-'], capture_output=True, text=True).stdout.split('\f')
    pages = {}
    for i, t in enumerate(txt, 1):
        if t.strip():
            open(os.path.join(d, f'p{i:03d}.txt'), 'w', encoding='utf-8').write(t); pages[str(i)] = f'p{i:03d}.txt'
    json.dump({'title': title, 'edition': edition, 'county': county, 'url': url, 'pages': pages}, open(os.path.join(d, 'index.json'), 'w', encoding='utf-8'), indent=1)
    print(slug, len(pages), 'pages saved')


def entries(text):
    for block in re.split(r'\n\s*\n', text):
        lines = [l.strip() for l in block.split('\n') if l.strip()]
        if len(lines) < 2: continue
        ph = ['-'.join(m.groups()) for m in PHONE.finditer(block)]
        yield lines[0], ' '.join(lines[1:]), ph


def find(slug, out=None):
    import wiki_check as C, window_fill as W
    ix = json.load(open(os.path.join(D, slug, 'index.json'), encoding='utf-8')); county = ix['county']
    cards = [r for r in json.load(open(os.path.join(ROOT, 'masters', county + '.json'), encoding='utf-8')) if not r.get('pulled')]
    byph = collections.defaultdict(list)
    for r in cards:
        for m in PHONE.finditer(r.get('phone') or ''): byph['-'.join(m.groups())].append(r)
    words = lambda s: set(re.findall(r'[a-z]{4,}', s.lower())) - {'broome', 'county', 'center', 'services', 'service', 'program', 'tioga', 'jefferson', 'office'}
    rows, stat = [], collections.Counter()
    for pg, fn in sorted(ix['pages'].items(), key=lambda kv: int(kv[0])):
        for title, body, phones in entries(open(os.path.join(D, slug, fn), encoding='utf-8').read()):
            stat['entries'] += 1
            cand = [r for p in phones for r in byph.get(p, [])]
            cand = list({r['id']: r for r in cand}.values())
            if not cand: stat['no card with that phone'] += 1; continue
            if len(cand) > 1:
                # the same number is often on several cards (an agency's programs, or doubles): the entry's title picks the card
                tw = words(title); sc = sorted(((len(words(r['name']) & tw) / max(1, len(words(r['name']) | tw)), r['id'], r) for r in cand), key=lambda t: (-t[0], t[1]))
                if sc[0][0] < 0.34 or (sc[0][0] == sc[1][0] and words(sc[0][2]['name']) != words(sc[1][2]['name'])):
                    stat['phone is on several cards, the title does not settle it'] += 1; continue
                cand = [sc[0][2]]
            r = cand[0]
            if C.HOLDS.search(json.dumps(r, ensure_ascii=False)) or C.FENCE.search(' '.join(str(r.get(k) or '') for k in ('name', 'lane', 'sub', 'shelves', 'category'))) or C.FENCE.search(title + ' ' + body):
                stat['fenced lane or hold: left for hand writing'] += 1; continue
            stat['entries bound to a card'] += 1
            sents = [s.strip() for s in re.split(r'(?<=[.!?])\s+(?=[A-Z])', body) if 25 <= len(s.strip()) <= 300]
            for key, q, rx in W.QUESTIONS:
                rx = re.compile(rx)
                hit = [s for s in sents if rx.search(s) and not W.JUNK.search(s) and not C.BANNED.search(s)]
                if hit: rows.append({'card': r['id'], 'name': r['name'], 'entry': title, 'page': int(pg), 'q': key, 'question': q, 'pick': hit[0],
                                     'url': ix['url'] + '#page=' + pg, 'directory': ix['title'], 'edition': ix['edition'], 'has_qa': bool(r.get('qa'))})
    print(dict(stat), '| candidate sentences:', len(rows))
    if out: json.dump(rows, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    return rows


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['save'] and len(a) == 7: save(*a[1:])
    elif a[:1] == ['find'] and len(a) >= 2: find(a[1], a[2] if len(a) > 2 else None)
    else: sys.exit(__doc__)
