#!/usr/bin/env python3
"""make_r89.py <SQ-S8 phase20-search.js> <county> <more89-config.json> <more89.js> <out>
Search (Maxine MX-410/414, MX-587/591, MX-398, MX-496): "family member drinking", "court letter" / "traffic ticket",
"library card", and trips that name a bus hub ("BC Junction to UHS Wilson"). Runs only when no earlier route matched.
Built ON SQ-S8. Idempotent."""
import sys, json
src, county, cfgp, tplp, out = sys.argv[1:6]
with open(src, encoding='utf-8') as fh: s = fh.read()
with open(cfgp) as fh: cfg = json.load(fh)[county]
with open(tplp, encoding='utf-8') as fh: FN = fh.read().replace('__CFG__', json.dumps(cfg))
CH0 = 'brhOut84(query)||brhErr75(query);'; CH1 = 'brhOut84(query)||brhErr75(query)||brhMore89(query);'
if 'function brhMore89(' not in s:
    assert s.count(CH0) == 1 and s.count('function rank(') == 1 and 'function brhRide82(' in s
    s = s.replace(CH0, CH1, 1).replace('function rank(', FN + 'function rank(', 1)
with open(out, 'w', encoding='utf-8') as fh: fh.write(s)
