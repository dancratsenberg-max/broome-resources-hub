#!/usr/bin/env python3
"""make_r82.py <SQ-S6 phase20-search.js> <county> <ride82-config.json> <ride82.js> <out>
Search: "getting there" trips (Maxine MX-499, MX-502, MX-503, MX-504, MX-505, MX-509). A resident typing a trip
("ride from Whitney Point to Binghamton", "bus to Samaritan", "how do I get to Owego without a car", "is there a bus on Sunday")
gets the county's own bus / rural ride / ride-referral listings first, instead of diaper banks, fire stations, car washes and
snowmobile clubs that share a town name. Health-only ride programs, trucking, charter and school bus garages are kept out of
this route (Maxine: a health-trip program is not a general shuttle). Medical trips keep the existing medical-rides route; a
wheelchair trip keeps the existing wheelchair/paratransit errand route. Built ON SQ-S6. Idempotent."""
import sys, json
src, county, cfgp, tplp, out = sys.argv[1:6]
s = open(src, encoding='utf-8').read(); cfg = json.load(open(cfgp))[county]
CH0 = 'const d=brhDeath69(query)||brhRes73(query)||brhApp79(query)||brhErr75(query);'
CH1 = 'const d=brhDeath69(query)||brhRes73(query)||brhApp79(query)||brhRide82(query)||brhErr75(query);'
F0 = "&&(d.rt?d.rt.test(String(x[1].title||'')):(d.r||rel).test(String(x[1].title||'')+' '+String(x[1].shelf||'')))"
F1 = F0 + "&&!(d.x&&d.x.test(String(x[1].title||'')+' '+String(x[1].shelf||'')))"
with open(tplp, encoding='utf-8') as fh: FN = fh.read()
FN = FN.replace('__PINS__', json.dumps(cfg['pins']))
if 'function brhRide82(' not in s:
    assert s.count(CH0) == 1 and s.count(F0) == 1 and s.count('function rank(') == 1
    s = s.replace(CH0, CH1, 1).replace(F0, F1, 1).replace('function rank(', FN + 'function rank(', 1)
with open(out, 'w', encoding='utf-8') as fh: fh.write(s)
