#!/usr/bin/env python3
"""Turn a worker's QUESTION FILL return (.md, Google's table pasted as it came) into answer rows for
tools/wiki_fill_check.py.   python3 tools/qfill_parse.py RETURN.md [RETURN.md ...] OUT.json
Reads the numbered question list (Q1. text ...) and every table row: card | Qn | answer | page address | exact words."""
import os, json, re, sys
def parse(path):
    t = open(path, encoding='utf-8').read().replace('\\#', '#').replace('\\!', '!').replace('\\-', '-').replace('\\.', '.')
    # Google Docs exports (Gus): \<https://...\> around addresses, \_ \[ \] \* escapes, and the whole question list on one line
    t = re.sub(r'\\([<>_\[\]*&])', r'\1', t)
    t = re.sub(r'<(https?://[^>\s]+)>', r'\1', t)
    t = re.sub(r'(?<=\S) +(Q\d+\. )', r'\n\1', t)
    qs = {}
    for m in re.finditer(r'(?m)^\s*(Q\d+)[.:]?\s+(.+?)\s*(?:[—-]?\s*(?:CARD|PAGE|RULE|FILTER)[A-Z ,/\[\]]*)?\s*$', t):
        qs.setdefault(m.group(1), re.sub(r'\s*\[(?:CARD|PAGE|RULE|FILTER)(?:[ ,/]+(?:CARD|PAGE|RULE|FILTER))*\]', '', m.group(2)).strip())
    marks = {}
    for m in re.finditer(r'(?m)^\s*(Q\d+)[.:]?\s+(.+)$', t):
        marks.setdefault(m.group(1), ' '.join(sorted(set(re.findall(r'\b(CARD|PAGE|RULE|FILTER)\b', m.group(2))))))
    rows = []
    for line in t.split('\n'):
        c = [x.strip() for x in line.strip().strip('|').split('|')]
        if len(c) < 3 or not re.fullmatch(r'[A-Z]+-[A-Za-z0-9]+', c[0]) or not re.fullmatch(r'Q\d+', c[1]): continue
        c += [''] * (5 - len(c))
        rows.append({'card': c[0], 'q': c[1], 'question': qs.get(c[1], ''), 'marks': marks.get(c[1], ''), 'answer': c[2], 'url': c[3], 'quote': c[4].strip().strip('"“”').strip(), 'file': os.path.basename(path)})
    # list form (Sally): "- P-123 | Q1 — answer (https://page) — "copied words""; "Q4–Q5 — NOT STATED" covers a range
    for m in re.finditer(r'(?m)^\s*[-*•·]?\s*([A-Z]+-[A-Za-z0-9]+)\s*\|\s*Q(\d+)(?:\s*[–-]\s*Q(\d+))?\s*[—–-]\s*(.+)$', t):
        card, a, b, rest = m.group(1), int(m.group(2)), int(m.group(3) or m.group(2)), m.group(4).strip()
        if '|' in rest and re.search(r'\|\s*(https?://|NOT STATED|$)', rest): continue   # a table row, already read above
        qm = re.findall(r'["“]([^"”]{6,})["”]', rest); quote = qm[-1].strip() if qm else ''
        um = re.search(r'\((https?://[^\s)]+|(?:[a-z0-9-]+\.)+[a-z]{2,}[^\s)]*)', rest); url = um.group(1) if um else ''
        ans = re.split(r'\s*\((?:https?://|(?:[a-z0-9-]+\.)+[a-z]{2,})|\s+[—–]\s+["“]', rest)[0].strip()
        for n in range(a, b + 1):
            q = f'Q{n}'
            rows.append({'card': card, 'q': q, 'question': qs.get(q, ''), 'marks': marks.get(q, ''), 'answer': ans, 'url': url if '://' in url or not url else 'https://' + url, 'quote': quote, 'file': os.path.basename(path)})
    # headed-bullet form (Sally, Dec 30 evening): a header line "174 · P-14444 · Name", then "- Q1 (label): answer — "words"",
    # with the site name on the next line or not at all. No address given: 'url' stays empty and the check treats it as a lead
    # unless CARD_SITE fills it in (see qa_site below).
    cur = None; L = t.split('\n')
    for i, line in enumerate(L):
        h = re.match(r'^\s*(?:#+\s*)?(?:\d+\s*[·.\-–]\s*)?([A-Z]{1,3}-[A-Za-z0-9]+)\s*[·—–-]\s+\S', line)
        if h and '|' not in line: cur = h.group(1); continue
        m = re.match(r'^\s*[-*•·]\s*Q(\d+)(?:\s*[–-]\s*Q?(\d+))?\s*(?:\([^)]*\))?\s*[:—–-]\s*(.+)$', line)
        if not (m and cur): continue
        a, b, rest = int(m.group(1)), int(m.group(2) or m.group(1)), m.group(3).strip()
        qm = re.findall(r'["“]([^"”]{6,})["”]', rest); quote = qm[-1].strip() if qm else ''
        um = re.search(r'\((https?://[^\s)]+)\)', rest); url = um.group(1) if um else ''
        nxt = L[i + 1].strip() if i + 1 < len(L) else ''
        if not url and re.fullmatch(r'(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}', nxt): url = 'https://' + nxt.lower()
        ans = re.split(r'\s+[—–]\s+["“]', rest)[0].strip()
        for n in range(a, b + 1):
            q = f'Q{n}'
            rows.append({'card': cur, 'q': q, 'question': qs.get(q, ''), 'marks': marks.get(q, ''), 'answer': ans, 'url': url, 'quote': quote, 'file': os.path.basename(path)})
    return rows
if __name__ == '__main__':
    out = []
    for p in sys.argv[1:-1]: out += parse(p)
    json.dump(out, open(sys.argv[-1], 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(len(out), 'rows', len({r['card'] for r in out}), 'cards', sum(1 for r in out if not r['question']), 'rows with no question text')
