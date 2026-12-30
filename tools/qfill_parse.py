#!/usr/bin/env python3
"""Turn a worker's QUESTION FILL return (.md, Google's table pasted as it came) into answer rows for
tools/wiki_fill_check.py.   python3 tools/qfill_parse.py RETURN.md [RETURN.md ...] OUT.json
Reads the numbered question list (Q1. text ...) and every table row: card | Qn | answer | page address | exact words."""
import json, re, sys
def parse(path):
    t = open(path, encoding='utf-8').read().replace('\\#', '#').replace('\\!', '!').replace('\\-', '-').replace('\\.', '.')
    # Google Docs exports (Gus): \<https://...\> around addresses, \_ \[ \] \* escapes, and the whole question list on one line
    t = re.sub(r'\\([<>_\[\]*&])', r'\1', t)
    t = re.sub(r'<(https?://[^>\s]+)>', r'\1', t)
    t = re.sub(r'(?<=\S) +(Q\d+\. )', r'\n\1', t)
    qs = {}
    for m in re.finditer(r'(?m)^\s*(Q\d+)\.\s*(.+?)\s*(?:[—-]\s*(?:CARD|PAGE|RULE|FILTER)[A-Z ,/\[\]]*)?\s*$', t):
        qs.setdefault(m.group(1), re.sub(r'\s*\[(?:CARD|PAGE|RULE|FILTER)(?:[ ,/]+(?:CARD|PAGE|RULE|FILTER))*\]', '', m.group(2)).strip())
    marks = {}
    for m in re.finditer(r'(?m)^\s*(Q\d+)\.\s*(.+)$', t):
        marks.setdefault(m.group(1), ' '.join(sorted(set(re.findall(r'\b(CARD|PAGE|RULE|FILTER)\b', m.group(2))))))
    rows = []
    for line in t.split('\n'):
        c = [x.strip() for x in line.strip().strip('|').split('|')]
        if len(c) < 3 or not re.fullmatch(r'[A-Z]+-[A-Za-z0-9]+', c[0]) or not re.fullmatch(r'Q\d+', c[1]): continue
        c += [''] * (5 - len(c))
        rows.append({'card': c[0], 'q': c[1], 'question': qs.get(c[1], ''), 'marks': marks.get(c[1], ''), 'answer': c[2], 'url': c[3], 'quote': c[4].strip().strip('"“”').strip(), 'file': path.split('/')[-1]})
    return rows
if __name__ == '__main__':
    out = []
    for p in sys.argv[1:-1]: out += parse(p)
    json.dump(out, open(sys.argv[-1], 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(len(out), 'rows', len({r['card'] for r in out}), 'cards', sum(1 for r in out if not r['question']), 'rows with no question text')
