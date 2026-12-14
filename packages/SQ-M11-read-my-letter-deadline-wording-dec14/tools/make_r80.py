#!/usr/bin/env python3
"""make_r80.py <letter.js> <out> — Read My Letter (Maxine MX-190): "within 10 days of receiving this notice" is kept whole, and the
Hub no longer tells people to count from the letter date or postmark. If the letter names its starting point, say to count from what the
letter says; if it doesn't, say to call the number on the letter and ask. Same change on all 3 Hubs. Idempotent."""
import sys
src, out = sys.argv[1:3]; s = open(src, encoding='utf-8').read()
A1 = "(t.match(/within\\s+(\\d{1,3}|ten|fourteen|thirty|sixty|ninety)\\s+(calendar\\s+|business\\s+)?days?/gi)||[])"
A2 = "<small>Count from the date on the letter (or the postmark). When in doubt, act sooner.</small>"
if '/*r80*/' not in s:
    assert s.count(A1) == 1 and s.count(A2) == 1, 'anchors'
    s = s.replace(A1, "/*r80*/(t.match(/within\\s+(\\d{1,3}|ten|fourteen|thirty|sixty|ninety)\\s+(calendar\\s+|business\\s+)?days?(?:\\s+(?:of|from|after)\\s+[^.;\\n]{1,80})?/gi)||[])", 1)
    s = s.replace(A2, "<small>'+(/\\b(?:of|from|after)\\b/.test(w)?'Count from what the letter says. If you are not sure when that was, call the number on the letter and ask.':'The letter does not say when to start counting. Call the number on the letter and ask. When in doubt, act sooner.')+'</small>", 1)
open(out, 'w', encoding='utf-8').write(s)
