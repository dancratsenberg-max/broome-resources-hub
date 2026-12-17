#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge, Dan's homepage notes):
1. The quick-look cards above the big picture get real pictures (the same pictures the Start here tiles use).
2. Cards that also sat in the Start here grid come out of the grid, so each thing shows once, up top:
   Food & Basics Today, Peer Advocates, Volunteering, Holiday help, Stretch Your Dollar.
   Tioga and Jefferson get Stretch Your Dollar added to their card row first, so nothing is lost.
3. Seniors & Veterans, near the bottom, becomes two big picture cards instead of two small pills.
Idempotent. Usage: python3 tools/home_cards_dec16.py [broome tioga jefferson]"""
import json, re, sys

def img_for(u, c):
    u = u.lower()
    if 'today' in u and 'county-today' not in u: return '/images/tiles/food-and-community-meals.jpg'
    if 'county-today' in u: return '/images/tiles/county-info-and-today.jpg'
    if '/news' in u: return '/images/tiles/community-information-and-media.jpg'
    if 'shelter' in u: return '/images/tiles/emergency-shelter.jpg'
    if 'holiday' in u: return '/images/tiles/holidays.jpg'
    if 'stretch' in u: return f'/images/r18/{c.capitalize()}-Home-Stretch-Your-Dollar.webp'
    if 'peer-advocates' in u: return '/images/tiles/peer-advocates-care-managers-and-navigators.jpg'
    if 'volunteer' in u: return '/images/tiles/volunteering-and-giving.jpg'
    if 'scam' in u: return '/images/tiles/money-bills-and-benefits.jpg'
    return ''

DUP = ['Food & Basics Today', 'Peer Advocates & Navigators', 'Volunteering', 'Holiday help', 'Stretch Your Dollar']

def seniors_block(c):
    C = c.capitalize()
    return (f'<section id="people-doors" class="ph-big2" aria-label="Seniors and Veterans">\n'
            f'   <h2 class="brhg-h">Seniors &amp; Veterans</h2>\n'
            f'   <div class="ph-big2-grid">\n'
            f'    <a class="brhg-tile wide" href="./topics/seniors.html"><img src="/images/tiles/tile-seniors-older-adults-v1.jpg" alt="" loading="lazy"><span class="brhg-shade"></span>'
            f'<span class="brhg-label">Older Adults &amp; Seniors<small>Meals, rides, benefits, home help, caregiver relief and senior centers in {C} County</small></span></a>\n'
            f'    <a class="brhg-tile wide" href="./topics/veterans.html"><img src="/images/tiles/tile-veterans-help-v1.jpg" alt="" loading="lazy"><span class="brhg-shade"></span>'
            f'<span class="brhg-label">Veterans &amp; Military Families<small>VA care and rides, claims, housing, jobs and family support in {C} County</small></span></a>\n'
            f'   </div>\n  </section>')

def main(c):
    p = f'sites/{c}/index.html'; h = open(p, encoding='utf-8').read(); out = {}
    m = re.search(r'window\.BRH_PHONE=(\{.*?\});', h, re.S)
    cfg = json.loads(m.group(1))
    if not any('stretch' in x['u'] for x in cfg['cards']):
        sm = re.search(r"\{n:'Stretch Your Dollar',d:'[^']*',u:'([^']+)'", h)
        if sm:
            pos = next((i for i, x in enumerate(cfg['cards']) if 'peer' in x['u']), len(cfg['cards']))
            cfg['cards'].insert(pos, {'icon': '💵', 't': 'Stretch Your Dollar', 's': 'Free stuff and discounts', 'u': '/' + sm.group(1)})
            out['stretch_added'] = True
    for x in cfg['cards']:
        x['img'] = img_for(x['u'], c)
    cfg['wx_img'] = '/images/winter-frost-bench-v1.jpg'
    h = h[:m.start(1)] + json.dumps(cfg, ensure_ascii=False) + h[m.end(1):]
    removed = 0
    for n in DUP:
        h2 = re.sub(r"\n \{n:'" + re.escape(n) + r"',[^\n]*\},?", '', h, count=1)
        if h2 != h: removed += 1; h = h2
    h = re.sub(r"(\{n:'[^\n]*\})\n\];", r"\1\n];", h)  # last entry keeps no trailing comma issue
    i = h.find('const specs=['); j = h.find('];', i)
    h = h[:i] + re.sub(r',\s*$', '', h[i:j].rstrip()) + '\n' + h[j:]
    out['grid_removed'] = removed
    pm = re.search(r'<nav class="brhg-glass"[^>]*id="people-doors">.*?</nav>', h, re.S)
    if pm: h = h[:pm.start()] + seniors_block(c) + h[pm.end():]; out['seniors_veterans'] = 'big'
    open(p, 'w', encoding='utf-8').write(h)
    print(c, out)

if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']: main(c)
