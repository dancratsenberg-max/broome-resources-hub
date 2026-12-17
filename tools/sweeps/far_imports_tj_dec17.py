#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): the same statewide-directory import put far-away local programs on Tioga and Jefferson
(White Plains, Long Island, Albany, Lake Placid funeral homes, Batavia nursing homes). Conservative: only pulls
rows whose ZIP is downstate / Capital / Adirondack / western NY (100xx-128xx, 140xx-143xx), never Central NY,
Rochester or the North Country (they may serve the county), and never anything naming the county or marked statewide,
national, a hotline or online. Idempotent."""
import json, re
FAR = re.compile(r'^(1[01]\d|12[0-8]|14[0-3])')
WIDE = re.compile(r'statewide|national|hotline|helpline|line\b|online|virtual|toll|1-8|800|888|877|866|855|844|state of|New York State|NYS|federal|U\.?S\.', re.I)
LOC = {'tioga': r'Tioga|Owego|Waverly|Candor|Spencer|Newark Valley|Apalachin|Nichols|Berkshire|Richford|Barton|Southern Tier',
       'jefferson': r'Jefferson|Watertown|Carthage|Fort Drum|Clayton|Alexandria|Adams|Dexter|North Country|Northern New York|NNY'}
out = {}
for c in ['tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); n = 0
    for r in M:
        if r.get('pulled'): continue
        ds = r.get('description') or ''
        if not re.match(r'(Aging services — Services:|Program types:)', ds): continue
        zs = re.findall(r'\b(?:NY|PA|MA|CA|NJ|IA)[,\s]+(\d{5})\b', r.get('address') or '')
        if zs and FAR.match(zs[-1]) and not WIDE.search(r['name'] + ' ' + ds + ' ' + (r.get('phone') or '')) and not re.search(LOC[c], r['name'] + ' ' + ds, re.I):
            r['pulled'] = f'Local program far from {c.title()} County (ZIP {zs[-1]}), from a statewide directory import. Dec 17 Sarge.'; n += 1
    json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); out[c] = n
print(out)
