#!/usr/bin/env python3
"""make_r64.py <phase20-search.js in> <out> — seasonal/holiday listings (Thanksgiving, Christmas, holiday baskets, toy drives,
back-to-school) go below everyday listings in search unless the person searched for a seasonal word. Nothing is removed. Same on all 3 Hubs. Idempotent."""
import sys
src, out = sys.argv[1], sys.argv[2]; s = open(src, encoding='utf-8').read()
if '/*r64*/' in s: open(out, 'w', encoding='utf-8').write(s); sys.exit(0)
FN = ("const R64S=/\\b(?:thanksgiving|christmas|xmas|holiday|holidays|easter|toy drive|toy distribution|toys for tots|back[- ]to[- ]school)\\b/i,"
      "R64Q=/\\b(?:thanksgiving|christmas|xmas|holiday|holidays|easter|toy|toys|gift|gifts|basket|baskets|turkey|santa|season|seasonal|back to school|school supplies|backpack)\\b/i;"
      "const r64late=(query,row)=>R64S.test(String(row&&row.title||''))&&!R64Q.test(String(query||''));/*r64*/\n")
A1 = 'function rankResidentTopic(query, words, rows) {'
assert s.count(A1) == 1, 'topic anchor'
s = s.replace(A1, FN + A1, 1)
A2 = '  if (direct.length) return direct.map(row => [1, row]);'
assert s.count(A2) == 1, 'direct anchor'
s = s.replace(A2, '  direct.sort((a, b) => Number(r64late(query, a)) - Number(r64late(query, b)));/*r64*/\n' + A2, 1)
A3 = 'score+=20;scored.push([score,r,tAll,sHit])'
assert s.count(A3) == 1, 'score anchor'
s = s.replace(A3, 'score+=20;if(r64late(words.join(" "),r))score=Math.max(0.5,score-30);/*r64*/scored.push([score,r,tAll,sHit])', 1)
open(out, 'w', encoding='utf-8').write(s)
