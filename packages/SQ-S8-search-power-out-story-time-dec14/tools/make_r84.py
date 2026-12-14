#!/usr/bin/env python3
"""make_r84.py <SQ-S7 phase20-search.js> <county> <out84-config.json> <out84.js> <out>
Search (Maxine MX-032 / MX-035 / MX-393):
- "my power is out", "power outage", "no electricity", "lines down" -> the county's electric utility outage listing and county
  emergency management first (were: MMA gym, power-washing, pizza, "Out of county"). Medical equipment + no power -> the
  utility's life-support / critical-customer listing first. Shut-off / bill words keep the existing shut-off route.
- "toddler story time", "storytime" -> library story-time listings first (were: Tutor Time, Time Warp Tavern).
Built ON SQ-S7. Idempotent."""
import sys, json
src, county, cfgp, tplp, out = sys.argv[1:6]
with open(src, encoding='utf-8') as fh: s = fh.read()
with open(cfgp) as fh: cfg = json.load(fh)[county]
with open(tplp, encoding='utf-8') as fh: FN = fh.read().replace('__CFG__', json.dumps(cfg))
CH0 = 'brhRide82(query)||brhErr75(query);'
CH1 = 'brhRide82(query)||brhOut84(query)||brhErr75(query);'
if 'function brhOut84(' not in s:
    assert s.count(CH0) == 1 and s.count('function rank(') == 1 and 'd.x&&d.x.test' in s
    s = s.replace(CH0, CH1, 1).replace('function rank(', FN + 'function rank(', 1)
with open(out, 'w', encoding='utf-8') as fh: fh.write(s)
