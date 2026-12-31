#!/usr/bin/env python3
"""Load checked question answers onto listing cards (Sarge, Dec 30 2026).
The masters are the one home for listing facts, so a checked answer lives on its card:
  qa      [{"q": question, "a": answer, "src": the provider's page, "read": date}]   shown on the place page
  qa_ask  [question, ...]   questions the provider's site does not answer: shown as "Ask when you call"

  python3 tools/qa_load.py ANSWERS.json [--write]

ANSWERS.json rows: {card, question, answer, url, quote}. Every row is run through tools/wiki_fill_check.py first.
Only rows that come back OK are loaded as answers; NOT STATED rows become qa_ask. Everything else is left out.
Rows with 911/988/741741, crew words or hedges are refused, the same as on wiki pages. Hold cards are never touched.
Fenced lanes are skipped unless QA_FENCED=1 (Sarge's own hand files). Questions marked only CARD or RULE are
left out (the card already has those facts), and at most 4 ask-when-you-call lines go on a card.
Each answer keeps the provider's own words ('words'). The place page shows those words; the short answer ('a') is shown
only for Sarge's own hand files ('own'), because a worker's paraphrase can say more than the page does.
Without --write it only reports."""
import json, os, re, sys, collections, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_check as C, wiki_fill_check as F

ASK_MAX = 4

def main(path, write):
    rows = F.check(json.load(open(path, encoding='utf-8')))
    today = (lambda d: f'{d:%b} {d.day}, {d.year}')(datetime.date.today())
    M, where = {}, {}
    for c in ('broome', 'tioga', 'jefferson'):
        M[c] = json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8'))
        for r in M[c]: where[r['id']] = (c, r)
    stat, touched = collections.Counter(), set()
    new = collections.defaultdict(lambda: {'qa': [], 'ask': []})
    for x in rows:
        c_r = where.get(x.get('card'))
        if not c_r: stat['card not found'] += 1; continue
        c, r = c_r
        if r.get('pulled') or C.HOLDS.search(json.dumps(r, ensure_ascii=False)): stat['pulled or held card: skipped'] += 1; continue
        if not os.environ.get('QA_FENCED') and C.FENCE.search(' '.join(str(r.get(k) or '') for k in ('name', 'lane', 'sub', 'shelves', 'category'))):
            stat['fenced lane (Sarge writes these himself): skipped'] += 1; continue
        if str(x.get('marks') or '').strip() in ('CARD', 'RULE', 'CARD RULE'): stat['left out: address/phone/hours or a rule question'] += 1; continue
        q, a = str(x.get('question') or '').strip(), str(x.get('answer') or '').strip()
        if not q: stat['no question text'] += 1; continue
        if x['verdict'] == 'NOT STATED':
            if q not in new[x['card']]['ask']: new[x['card']]['ask'].append(q)
            stat['ask when you call'] += 1; continue
        if x['verdict'] != 'OK': stat['left out: ' + x['verdict']] += 1; continue
        if re.search(r'/events?/20\d\d/', str(x.get('url') or '')): stat['left out: answer comes from a dated event page'] += 1; continue
        if not os.environ.get('QA_FENCED') and C.FENCE.search(q + ' ' + a): stat['fenced subject in the answer: skipped'] += 1; continue
        bad = C.BANNED.search(q + ' ' + a) or C.CREW.search(C.REALNAMES.sub('', q + ' ' + a)) or C.HEDGE.search(a) or re.search(r'(?i)^the page says:', a)
        if bad: stat['refused: ' + (bad.group(0)[:20])] += 1; continue
        item = {'q': q, 'a': a, 'src': x['url'], 'read': today, 'words': str(x.get('quote') or '').strip()}
        if os.environ.get('QA_FENCED'): item['own'] = True   # Sarge read the page and wrote the answer himself
        new[x['card']]['qa'].append(item); stat['answers loaded'] += 1
    for card, d in new.items():
        c, r = where[card]
        answered = {x['q'] for x in d['qa']}
        qa, seen = [], set()
        for x in d['qa']:                          # one answer per question on the page: join a second one
            if x['q'] in seen:
                prev = next(y for y in qa if y['q'] == x['q'])
                if x['a'] not in prev['a']: prev['a'] += ' ' + x['a']
            else: seen.add(x['q']); qa.append(dict(x))
        ask = [q for q in d['ask'] if q not in answered]
        ask = ask[:ASK_MAX]                        # a page with twenty unanswered questions reads as empty
        if qa: r['qa'] = qa
        if ask: r['qa_ask'] = ask
        if qa or ask: r['refresh_card'] = True; touched.add((c, card))
    stat['cards touched'] = len(touched)
    if write:
        for c in {c for c, _ in touched}:
            json.dump(M[c], open(os.path.join(ROOT, 'masters', c + '.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    for k, v in stat.most_common(): print(f'{v:6} {k}')
    print('WRITTEN to masters' if write else 'report only (add --write)', sorted(touched)[:10])

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    main(sys.argv[1], '--write' in sys.argv)
