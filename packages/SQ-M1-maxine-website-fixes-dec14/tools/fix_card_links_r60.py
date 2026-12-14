#!/usr/bin/env python3
"""fix_card_links_r60.py <site tree dir> <listings.json> <changes.csv> [--dry]
A listing card (details.lrow id="r-ID") shows the website from when its page was built. Where the listing's current website is a valid,
different address (not just http vs https or a trailing slash), the card's website link is updated to the listing's. Dead-domain links
(tiogacountyny.com, the bare icarol.info root) with no valid listing website are flagged, not removed. Masters untouched; nothing invented."""
import sys, os, re, json, csv, html
root, lp, chp = sys.argv[1:4]; dry = '--dry' in sys.argv
L = {x['id']: x for x in json.load(open(lp))}
DEAD = re.compile(r'^https?://(www\.)?tiogacountyny\.com/|^https?://(www\.)?icarol\.info/?$', re.I)
def okurl(u): return bool(u) and bool(re.match(r'https?://\S+$', u)) and not re.search(r'\.\.\.|…', u) and not DEAD.search(u)
def key(u): return re.sub(r'/+$', '', re.sub(r'^https?://(www\.)?', '', html.unescape(u).strip().lower()))
rows = []
ROW = re.compile(r'(<details class="lrow" id="r-([^"]+)"[^>]*>)(.*?)(</details>)', re.S)
for dp, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(dp, f); s = open(p, encoding='utf-8', errors='surrogateescape').read(); changed = [False]
        def fix(m):
            head, i, body, tail = m.groups(); x = L.get(i)
            if not x: return m.group(0)
            w = (x.get('website') or '').strip()
            def rep(a):
                u = html.unescape(a.group(1))
                if okurl(w) and key(u) != key(w):
                    rows.append([os.path.relpath(p, root), i, u, w, 'updated from listing']); changed[0] = True
                    e = html.escape(w, quote=True); return '<a href="%s">%s</a>' % (e, e)
                if DEAD.search(u) and not okurl(w): rows.append([os.path.relpath(p, root), i, u, '', 'FLAG: dead link, listing has no valid website'])
                return a.group(0)
            return head + re.sub(r'<a href="(https?://[^"]+)">\1</a>', rep, body) + tail
        new = ROW.sub(fix, s)
        if changed[0] and not dry: open(p, 'w', encoding='utf-8', errors='surrogateescape').write(new)
with open(chp, 'w', newline='') as fh: w = csv.writer(fh); w.writerow(['page', 'listing id', 'old link', 'new link', 'change']); w.writerows(rows)
print(json.dumps({'updated': sum(1 for r in rows if r[4].startswith('updated')), 'flagged': sum(1 for r in rows if r[4].startswith('FLAG')), 'dry_run': dry}))
