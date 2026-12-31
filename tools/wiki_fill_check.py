#!/usr/bin/env python3
"""Question-fill check (Sarge, Dec 30 2026). Nothing a model or a search engine says about a listing is used until
the words it quotes are found on the provider's own page, in text the Read pages job saved.

  python3 tools/wiki_fill_check.py ANSWERS.json [REPORT.md]

ANSWERS.json is a list of rows: {"card": "JE-0022", "q": "Q3", "answer": "...", "url": "https://...", "quote": "..."}
(a worker's pasted table gets turned into this first). Each row comes out as one of:
  OK           the quote is on that page, on the card's own site
  NOT STATED   the filler said the site does not say (kept: it becomes the call-ahead question)
  RULE         a rights or benefits question, answered once from the state's text, not per card
  LEAD         an answer with no copied words from the site: not used; the site gets harvested and the question re-asked from its text
  NOT ON PAGE  the site's pages were read and the quoted words are on none of them: dropped
               (a full page address is not required: the site name is enough, every page read from that site is searched)
  NOT OWN SITE the page is not on the card's own site (directory, review site, another place): dropped
  NOT READ     the page has not been read yet (or showed a robot check): put it on a harvest list, then check again
Exit code 1 if any row is NOT ON PAGE or NOT OWN SITE."""
import glob, json, os, re, sys, collections
from urllib.parse import urlparse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_harvest as H

_TEXT = {}
DIRS = set()      # addresses of official directories that may be cited for any card they name
def page_text(url):
    """text of an address from any Read pages job, or None"""
    if not _TEXT:
        for ip in glob.glob(os.path.join(ROOT, 'staging/read/out/*/index.json')):
            d = os.path.dirname(ip)
            for u, r in json.load(open(ip, encoding='utf-8')).items():
                if r.get('ok') and r.get('file'):
                    _TEXT.setdefault(u.rstrip('/'), os.path.join(d, r['file']))
        # official directories saved page by page (tools/dir_fill.py; Deeds's ruling Dec 30): address#page=N -> that page's text
        for ip in glob.glob(os.path.join(ROOT, 'staging/directories/*/index.json')):
            d = os.path.dirname(ip); ix = json.load(open(ip, encoding='utf-8')); DIRS.add(ix['url'])
            for n, fn in ix['pages'].items(): _TEXT.setdefault(ix['url'] + '#page=' + n, os.path.join(d, fn))
    f = _TEXT.get((url or '').rstrip('/'))
    if not f: return None
    t = open(f, encoding='utf-8').read()
    return None if H.BLOCKED.search(t[:1500]) else t


def site_pages(url):
    """every address already read from the same site as url"""
    page_text('')                                  # fill the index
    h = H.host(url)
    return [u for u in _TEXT if H.host(u) == h]


def norm(s):
    s = (s or '').lower().replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"').replace('–', '-').replace('—', '-')
    s = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', s)              # images go, the same way the extractor drops them
    s = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', s)          # markdown links -> their words
    s = re.sub(r'[*_#>`|\\]', ' ', s)
    return re.sub(r'[^a-z0-9$%:/.@\'-]+', ' ', s).strip()


def found(quote, text):
    q, t = norm(quote), norm(text)
    if len(q) < 8: return False
    if q in t: return True
    # the filler may drop or join a few words: every run of 5 words in the quote must be on the page
    w = q.split()
    if len(w) < 6: return False
    runs = [' '.join(w[i:i + 5]) for i in range(0, len(w) - 4)]
    return sum(1 for r in runs if r in t) >= 0.9 * len(runs)


def own_site(card, url, masters):
    page_text('')
    if any(url.startswith(d + '#page=') for d in DIRS): return True     # an agency's official directory, cited by page
    r = masters.get(card) or {}
    sites = [str(r.get(k) or '') for k in ('website', 'source', 'checked_url')]
    hosts = {H.host(s) for s in sites if s.startswith('http')}
    h = H.host(url)
    if H.NOT_OWN.search(url) or 'resourcehubs.org' in h or h.endswith('pages.dev'): return False   # our own site is never a source
    return (not hosts) or any(h == x or h.endswith('.' + x) or x.endswith('.' + h) for x in hosts)


def check(rows):
    M = {}
    for c in ('broome', 'tioga', 'jefferson'):
        for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')): M[r['id']] = r
    out = []
    for x in rows:
        a, u, q = str(x.get('answer') or '').strip(), str(x.get('url') or '').strip(), str(x.get('quote') or '').strip()
        if a.upper().startswith('NOT STATED') or not a: v = 'NOT STATED'
        elif a.upper() == 'RULE': v = 'RULE'
        elif len(q) < 8: v = 'LEAD'          # an answer with no copied words: a lead to check, never an answer (ruling Dec 30)
        else:
            if u and not u.startswith('http'): u = 'https://' + u          # AI Mode often gives the site only ("example.org")
            card_sites = [str((M.get(x.get('card')) or {}).get(k) or '') for k in ('website', 'source', 'checked_url')]
            if not u: u = next((s for s in card_sites if s.startswith('http')), '')
            if not u: v = 'LEAD'
            elif not own_site(x.get('card'), u, M): v = 'NOT OWN SITE'
            else:
                t = page_text(u)
                if t is not None and found(q, t): v = 'OK'
                else:
                    # the full page address is not required: look for the words on every page we have read from that site
                    hit = next((pu for pu in site_pages(u) if found(q, page_text(pu) or '')), None)
                    if hit: v, x = 'OK', dict(x, url=hit)
                    elif t is None and not site_pages(u): v = 'NOT READ'
                    else: v = 'NOT ON PAGE'
        out.append(dict(x, verdict=v))
    return out


if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    res = check(json.load(open(sys.argv[1], encoding='utf-8')))
    c = collections.Counter(r['verdict'] for r in res)
    L = [f'# Question-fill check: {len(res)} answers', '', ' · '.join(f'{k} {v}' for k, v in c.most_common()), '']
    for v in ('NOT ON PAGE', 'NOT OWN SITE', 'LEAD', 'NOT READ'):
        for r in res:
            if r['verdict'] == v: L.append(f'- {v}: {r.get("card")} {r.get("q")}: "{str(r.get("answer"))[:70]}" | {r.get("url")} | "{str(r.get("quote"))[:90]}"')
    need = sorted({r['url'] for r in res if r['verdict'] == 'NOT READ'})
    if need: L += ['', '## Addresses to put on a harvest list'] + need
    txt = '\n'.join(L)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w', encoding='utf-8').write(txt)
        json.dump(res, open(os.path.splitext(sys.argv[2])[0] + '.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
        print(dict(c), '->', sys.argv[2])
    else: print(txt)
    sys.exit(1 if c['NOT ON PAGE'] or c['NOT OWN SITE'] else 0)
