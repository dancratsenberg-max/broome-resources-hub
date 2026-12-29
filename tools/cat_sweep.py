"""Category-page sweep (Sarge, Dec 29, 2026; Tally's dead-card finding). The /cat/*.html pages are static, so cards that
were pulled, merged or deleted from the masters stayed on them, and withheld home streets still printed there.
  - removes every card row whose listing is gone or pulled
  - on cards with hide_street, drops the street and leaves the town
Run after any pull or hide:  python3 tools/cat_sweep.py   (re-runnable)"""
import glob, json, re, html
ROW = re.compile(r'<details class="lrow" id="r-([A-Z]+-[A-Z0-9-]+)".*?</details>', re.S)
tot = {}
for c in ('broome', 'tioga', 'jefferson'):
    M = {r['id']: r for r in json.load(open(f'masters/{c}.json'))}
    gone = hid = 0
    for p in glob.glob(f'sites/{c}/cat/*.html'):
        s = open(p, encoding='utf-8').read()
        def fix(m):
            global gone, hid
            i = m.group(1); r = M.get(i); row = m.group(0)
            if r is None or r.get('pulled'):
                gone += 1; return ''
            if r.get('hide_street'):
                st = (r.get('address_was') or r.get('address') or '').split(',')[0].strip()
                if st and st[:1].isdigit():
                    new = re.sub(r'<p>[^<]*' + re.escape(html.escape(st)).replace(r'\ ', r'\s+') + r'[^<]*</p>', '<p>' + html.escape(r.get('town') or '') + '</p>', row, flags=re.I)
                    if new != row: hid += 1; row = new
            return row
        t = ROW.sub(fix, s)
        if t != s: open(p, 'w', encoding='utf-8').write(t)
    tot[c] = (gone, hid)
print(tot)
