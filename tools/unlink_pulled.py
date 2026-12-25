#!/usr/bin/env python3
"""Dec 24 (Tally ALL-21): links to listings that were taken down open "Not found".
For each county: a link to /place/<ID> (or place/<ID>) for a pulled listing is pointed at the listing it was merged into
when the take-down note names one ("duplicate of P-123", "merge into P-123", "same place as P-123", "Keep P-123"),
and otherwise the link is removed and its text kept. Runs over the published site files; idempotent.
Run: python3 tools/unlink_pulled.py broome tioga jefferson"""
import json, re, glob, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = re.compile(r'(?:duplicate of|merge into|merged into|same place as|keep)\s+((?:P|TI|JE)-[A-Z0-9-]+)', re.I)

def run(c):
    M = json.load(open(f'{ROOT}/masters/{c}.json', encoding='utf-8'))
    live = {r['id'] for r in M if not r.get('pulled')}
    pulled = {}
    for r in M:
        if r.get('pulled'):
            m = KEEP.search(r.get('pulled_note') or '')
            pulled[r['id']] = m.group(1) if m and m.group(1) in live else None
    if not pulled: return 0
    ids = '|'.join(re.escape(i) for i in sorted(pulled, key=len, reverse=True))
    rx = re.compile(r'<a\b([^>]*?)href="((?:https?://[^"/]+)?/?place/(' + ids + r'))(?:\?[^"]*)?"([^>]*)>(.*?)</a>', re.S)
    n = 0
    for f in glob.glob(f'{ROOT}/sites/{c}/**/*.html', recursive=True):
        if '/place/' in f.replace('\\', '/'): continue
        s = open(f, encoding='utf-8').read()
        if 'place/' not in s: continue
        def sub(m):
            keep = pulled.get(m.group(3))
            if keep: return f'<a{m.group(1)}href="/place/{keep}"{m.group(4)}>{m.group(5)}</a>'
            return m.group(5)
        s2 = rx.sub(sub, s)
        if s2 != s: open(f, 'w', encoding='utf-8').write(s2); n += 1
    print(c, 'pages fixed:', n)
    return n

if __name__ == '__main__':
    for c in (sys.argv[1:] or ['broome', 'tioga', 'jefferson']): run(c)
