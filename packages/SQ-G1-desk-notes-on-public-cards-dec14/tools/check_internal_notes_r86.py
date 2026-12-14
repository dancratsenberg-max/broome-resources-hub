#!/usr/bin/env python3
"""check_internal_notes_r86.py <county tree> [out.csv]
Pre-deploy guard (Sarge, Dec 14; Maxine MX-617). Finds desk / verification notes that leaked into PUBLIC card text
("CONFLICT:", "Do NOT file", "Desk note", "LEAD STILL OPEN", "verdict", "DISPOSITION", "R2/R3 banked", "crawl read"...).
Case-sensitive on purpose (Spanish "todo", ordinary resident wording are not flagged). Reads only; changes nothing.
SAFETY rows: a phone link sits inside the leaked note (e.g. an old number a resident can tap).
Exit 1 if anything is found, so the desk can run it before each deploy."""
import sys, os, re, csv, html
MK = re.compile(r"(?:CONFLICT:|\b[Dd]o NOT (?:file|list|use)\b|\bDO NOT FILE\b|\bDesk note\b|\bLEAD(?: STILL OPEN)?\b(?! (?:poison|paint|safe|abate|test|pipe))|\bverdict\b|\bDISPOSITION\b|\bbanked\b|chunk complete|crawl read|fresh read is owed|\b(?:Desk|without|next) re-check\b|org-current|\borg page\b|\bplaces well\b|third-party old|\bNOT (?:found|verified|proven)\b|\bR[23]\b(?=[ ,:])|\bTODO\b|\bFIXME\b|\bVERIFY:)")
root = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else None; rows = []; seen = set()
for dp, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(dp, f); rel = os.path.relpath(p, root)
        with open(p, encoding='utf-8', errors='replace') as fh: s = fh.read()
        v = re.sub(r'<script\b.*?</script>|<style\b.*?</style>|<!--.*?-->', '', s, flags=re.S)
        for m in MK.finditer(v):
            j = v.rfind('id="r-', 0, m.start()); card = v[j+6:v.find('"', j+6)] if j >= 0 and v.find('</details>', j, m.start()) < 0 else ''
            pe = v.find('</p>', m.end()); ps = v.rfind('<p', 0, m.start())
            seg = v[ps if ps >= 0 else m.start(): pe if pe >= 0 else m.end() + 300]
            tel = re.findall(r'href="tel:\+?([\d;=a-z]+)"', v[m.start(): pe if pe >= 0 else m.end() + 300])
            txt = html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', seg))).strip()
            key = (card or rel, m.group(0))
            if key in seen: continue
            seen.add(key)
            rows.append({'level': 'SAFETY' if tel else 'leak', 'card': card, 'page': rel, 'marker': m.group(0), 'tappable_after': ' '.join(tel[:3]), 'text': txt[:400]})
rows.sort(key=lambda r: (r['level'] != 'SAFETY', r['card'] or 'zz', r['page']))
if out:
    with open(out, 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=['level', 'card', 'page', 'marker', 'tappable_after', 'text']); w.writeheader(); w.writerows(rows)
cards = {r['card'] for r in rows if r['card']}
print('%s: %d leaked notes on %d cards (+%d page-level), %d SAFETY' % (root, len(rows), len(cards), sum(1 for r in rows if not r['card']), sum(1 for r in rows if r['level'] == 'SAFETY')))
sys.exit(1 if rows else 0)
