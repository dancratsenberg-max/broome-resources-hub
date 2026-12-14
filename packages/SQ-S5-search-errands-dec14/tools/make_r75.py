#!/usr/bin/env python3
"""make_r75.py <county> <config.json> <rules75.js> <phase20-search.js (SQ-S4 r73 file)> <out>
Maxine's errand walks (safety, food, housing, money, rides, jobs, seniors, kids, health, IDs, voting) in plain words on Search.
Each errand is searched with the Hub's own words for that county, with that county's own listing first where one is named in
tools/errands75-config.json. Crisis words are never rerouted. Idempotent."""
import sys, json
c, cfgp, rulesp, src, out = sys.argv[1:6]
k = json.load(open(cfgp))[c]; rules = open(rulesp, encoding='utf-8').read()
s = open(src, encoding='utf-8').read()
if '/*r75*/' not in s:
    FN = "/*r75*/const E75=" + json.dumps(k) + ";function brhErr75(q){" + rules + "}\n"
    A1 = "const d=brhDeath69(query)||brhRes73(query);"
    assert s.count(A1) == 1, 'needs SQ-S4 (r73) file'
    s = s.replace(A1, "const d=brhDeath69(query)||brhRes73(query)||brhErr75(query);", 1)
    A2 = "function rank(query,rows,_n69){"
    assert s.count(A2) == 1
    s = s.replace(A2, FN + A2, 1)
open(out, 'w', encoding='utf-8').write(s)
