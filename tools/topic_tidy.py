#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge, Dan: make Money, Bills & Benefits the universal topic page and tighten it):
On every /topics/ page (all 3 Hubs):
1. Scam alerts come off the big picture. The full box that 12 pages had over the river is replaced, on every topic
   page, by one small 'Watch for scams' card at the top of the right-hand tools panel, linking to Scam Alerts
   (/scams/ has the same fraud-alert and report links, kept current in one place).
2. 'Before you go: three steps' showed twice (a bar on the picture and a tool on the right). The bar comes off;
   the right-hand tool stays.
3. Phones: My stuff and the tour are tucked, the same as folder pages and the homepage.
Idempotent (marker id="tt-dec16")."""
import glob, re, sys

CARD = ('<a class="tt-scam" id="tt-scam" href="/scams/"><b>Watch for scams</b>'
        '<span>Fake toll and DMV texts, shutoff calls, EBT skimming, &quot;government&quot; callers. How to spot them and where to report.</span></a>\n   ')
CSS = ('<style id="tt-dec16">'
       '.tt-scam{display:block;margin:0 0 12px;padding:12px 14px;border-radius:16px;border:1px solid rgba(232,196,106,.7);'
       'background:rgba(10,24,60,.72);color:#fff7e6;text-decoration:none}.tt-scam:hover{border-color:#f1d6a2}'
       '.tt-scam b{display:block;color:#e8c46a;font-size:1rem;margin-bottom:3px}.tt-scam span{font-size:.88rem;opacity:.92;line-height:1.35}'
       '@media (max-width:700px){#stuffBtn,#sh-tour-btn{display:none!important}}'
       '</style>\n')

def tidy(p):
    h = open(p, encoding='utf-8').read()
    if 'id="tt-dec16"' in h: return 'skip'
    n = 0
    h2 = re.sub(r'<section class="brh-r26-box brh-scam"[^>]*>.*?</section>', '', h, count=1, flags=re.S)
    if h2 != h: n += 1; h = h2
    h2 = re.sub(r'<details class="guide brhg-glass" id="guide">.*?</details>', '', h, count=1, flags=re.S)
    if h2 != h: n += 1; h = h2
    m = re.search(r'(<aside class="rail right[^>]*>\s*<h2 id="toolsH">[^<]*</h2>\s*)', h)
    if not m: return 'no-rail'
    h = h[:m.end()] + CARD + h[m.end():]
    h = h.replace('</head>', CSS + '</head>', 1)
    open(p, 'w', encoding='utf-8').write(h)
    return 'ok'

if __name__ == '__main__':
    out = {}
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']:
        for p in sorted(glob.glob(f'sites/{c}/topics/*.html')):
            r = tidy(p); out[r] = out.get(r, 0) + 1
    print(out)
