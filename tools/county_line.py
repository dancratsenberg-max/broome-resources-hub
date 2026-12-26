"""GEM-3 (Deeds ruling, Dec 26): an always-visible "Showing resources in <County> County" line on every page,
with one-tap links to the other two county sites, so nobody works the wrong county's pages without knowing it.
Idempotent (marker data-county-line). Run on every build from hub_build.py."""
import glob, os, re, sys
NAMES = {'broome': ('Broome', 'https://broome.resourcehubs.org/'), 'tioga': ('Tioga', 'https://tioga.resourcehubs.org/'), 'jefferson': ('Jefferson', 'https://jefferson.resourcehubs.org/')}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def line(c):
    cn = NAMES[c][0]
    others = ' · '.join(f'<a href="{u}" style="color:#f2c96b">{n}</a>' for k, (n, u) in NAMES.items() if k != c)
    return (f'<div data-county-line role="note" style="background:#071a5c;color:#fff;font:600 13px/1.4 system-ui,sans-serif;'
            f'padding:4px 12px;text-align:center">Showing resources in <b>{cn} County, NY</b> · Other counties: {others}</div>'
            '<script defer src="/assets/plain-words.js?v=20261226a"></script>')
def stamp(c):
    L = line(c); n = 0
    for f in glob.glob(f'{ROOT}/sites/{c}/**/*.html', recursive=True):
        if '/assets/' in f or '/data/' in f: continue
        s = open(f, encoding='utf-8', errors='ignore').read()
        if '<body' not in s: continue
        if 'data-county-line' in s:
            if 'plain-words.js' not in s:
                s2 = s.replace('Other counties:', 'Other counties:', 1); i = s.find('</div>', s.find('data-county-line'))
                s2 = s[:i+6] + '<script defer src="/assets/plain-words.js?v=20261226a"></script>' + s[i+6:]
                open(f, 'w', encoding='utf-8').write(s2); n += 1
            continue
        s2 = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + L, s, count=1)
        if s2 != s: open(f, 'w', encoding='utf-8').write(s2); n += 1
    return n
if __name__ == '__main__':
    for c in (sys.argv[1:] or list(NAMES)): print(c, stamp(c))
