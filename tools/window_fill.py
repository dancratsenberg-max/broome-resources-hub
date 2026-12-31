#!/usr/bin/env python3
"""window_fill.py (Sarge, Dec 30 2026): find, on pages we already saved, the few sentences that could answer one plain question.

Trial 2 showed a local model reading a whole page copies real sentences for the wrong question. This turns it around:
for each card and each question, plain word-matching finds the sentence that mentions the thing asked about
("sliding fee", "walk-in", "ages"), and keeps it with the sentence before and after. That small window is all anyone
(a model, or a reader) is shown for that question. Fenced lanes and Dan's holds are left out before any text is read.

  python3 tools/window_fill.py --cards 60 --out staging/wiki/qfill-qwen/trial-03-windows.json

Writes one file. Never touches masters or the sites, never commits, never pushes, fetches nothing."""
import json, os, re, sys, random
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_fill_check as F, wiki_check as C, qwen_fill as Q

def canon(u):
    u = re.sub(r'[?#].*$', '', (u or '').strip().lower()); u = re.sub(r'^https?://(www\.)?', '', u)
    return u.rstrip('/')


def own_pages(card, host_cards):
    """The saved pages that are about THIS card, and which pile it is in.
    'own page'  : the exact address on the card is saved, and it is not the site's front page -> only that page.
    'own site'  : this card is the only live card on that website -> the whole saved site is about it.
    'shared'    : a county, hospital or other shared site and the card has no page of its own saved -> nothing is read."""
    w = card['website']; F.page_text(''); idx = {canon(u): u for u in F._TEXT}
    c = canon(w); host = c.split('/')[0]
    if '/' in c and c in idx: return 'own page', [idx[c]]
    if host_cards.get(host, 0) == 1:
        return 'own site', F.site_pages(w)
    return 'shared', []


QUESTIONS = [
 ('cost',  'Is it free, and if not, what does it cost?',
  r'(?i)(\bfree of charge|\bno (cost|charge|fee)s?\b|\bat no (cost|charge)|\b(is|are|all) free\b|\bfree (to|for) (the public|all|anyone|residents|members|students|seniors|children|families|veterans)|\bfree and open|admission (is|:)|\$\s?\d|\bcosts? (is|are|ranges?)|\bfees? (is|are|:) |\bper (visit|session|class|month|hour|person|day)\b|suggested donation)'),
 ('pay',   'Do they take Medicaid, Medicare or insurance, or have a sliding fee?',
  r'(?i)\b(medicaid|medicare|sliding (fee|scale)|most (major )?insurances?|insurance (plans?|accepted)|accept(s|ed)? .{0,25}insurance|uninsured|regardless of (your |their )?ability to pay|payment plans?)'),
 ('how',   'How do I get in: walk in, call for an appointment, or do I need a referral?',
  r'(?i)\b(walk[- ]?ins?|no appointment|by appointment|appointments? (is|are) (required|needed|necessary)|call .{0,30}(to schedule|for an appointment|to make an appointment)|referrals? (is|are)? ?(not )?(required|needed|necessary)|no referral|self[- ]refer|self[- ]referrals?)'),
 ('who',   'Who is it for: ages, residents, income limits?',
  r'(?i)\b(ages? \d|\d+ (years|yrs) (of age|and (older|up|over))|\d+ and (older|up|over)|open to (the public|all|anyone|residents)|must (be (at least|\d)|live in|reside in)|residents of|income (limit|guideline|eligib)|seniors? \(?\d|children (ages|under)|adults? (18|21))'),
]
JUNK = re.compile(r'(?i)crisis text line|veterans crisis line|suicide (and|&) crisis lifeline|feel free|free (to (call|contact|reach)|time|shipping|trial|consultation)|-free\b|donat(e|ion)s? (to|now|today|are|is|from)|wage|salary|per hour|\bhiring|cookie|privacy policy|all rights reserved|subscribe|newsletter|sign up for (our|email)|javascript|skip to|©|terms of (use|service)|careers?|job (opening|posting)|donate now')
STAFF = re.compile(r'\b(Dr\.|M\.?D\.?|LCSW|LMSW|LMHC|NP|PA-C|Director|Coordinator|Manager)\b')


def sentences(t):
    out = []
    for line in t.split('\n'):
        if line.startswith('[page:'): continue
        for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"“])', line.strip()):
            s = s.strip(' *#>-|')
            if 30 <= len(s) <= 320: out.append(s)
    return out


def main():
    a = sys.argv[1:]; n = int(a[a.index('--cards') + 1]) if '--cards' in a else 60
    out = os.path.join(ROOT, a[a.index('--out') + 1] if '--out' in a else 'staging/wiki/qfill-qwen/trial-03-windows.json')
    random.seed(37); cards = []
    for c in ('broome', 'tioga', 'jefferson'):
        for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')):
            if r.get('pulled') or not r.get('website') or r.get('qa'): continue
            if '--cat' in a and a[a.index('--cat') + 1].lower() not in ' '.join(str(x) for x in [r.get('category'), r.get('sub')] + list(r.get('shelves') or [])).lower(): continue
            if C.HOLDS.search(json.dumps(r, ensure_ascii=False)): continue
            if C.FENCE.search(' '.join(str(r.get(k) or '') for k in ('name', 'lane', 'sub', 'shelves', 'category'))): continue
            cards.append(r)
    allc = [r for c in ('broome', 'tioga', 'jefferson') for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')) if not r.get('pulled') and r.get('website')]
    import collections
    host_cards = collections.Counter(canon(r['website']).split('/')[0] for r in allc)
    if '--piles' in a:
        piles = collections.Counter(); fenced = collections.Counter()
        for r in allc:
            if not F.site_pages(r['website']): continue
            k = own_pages(r, host_cards)[0]; piles[k] += 1
            if C.HOLDS.search(json.dumps(r, ensure_ascii=False)) or C.FENCE.search(' '.join(str(r.get(x) or '') for x in ('name', 'lane', 'sub', 'shelves', 'category'))): fenced[k] += 1
        print('cards with saved pages:', sum(piles.values()), dict(piles), '| of those, fenced or held (hand-written only):', dict(fenced)); return
    random.shuffle(cards); rows = []; done = 0; seen = set()
    for r in cards:
        if done >= n: break
        try:
            pile, urls = own_pages(r, host_cards)
            pages = [(u, Q.clean(F.page_text(u) or '')) for u in urls]
        except Exception: continue
        pages = [p for p in pages if len(p[1]) > 300]
        if not pages: continue
        done += 1
        for key, q, rx in QUESTIONS:
            rx = re.compile(rx); best = None
            for u, t in pages:
                ss = sentences(t)
                for i, s in enumerate(ss):
                    if not rx.search(s) or JUNK.search(s) or C.BANNED.search(s) or STAFF.search(s) or C.FENCE.search(s): continue
                    score = len(rx.findall(s)) * 10 - abs(len(s) - 140) / 40
                    if best is None or score > best[0]: best = (score, u, s, ' '.join(ss[max(0, i - 1):i + 2]))
            if best: rows.append({'card': r['id'], 'name': r['name'], 'kind': r.get('category'), 'pile': pile, 'q': key, 'question': q, 'url': best[1], 'pick': best[2], 'window': best[3]})
    json.dump(rows, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(done, 'cards with saved pages,', len(rows), 'windows found;', {k: sum(1 for x in rows if x['q'] == k) for k, _, _ in QUESTIONS})


if __name__ == '__main__':
    main()
