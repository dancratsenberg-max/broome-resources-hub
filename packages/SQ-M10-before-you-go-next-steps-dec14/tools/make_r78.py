#!/usr/bin/env python3
"""make_r78.py <before-you-go.html (SQ-M8 r76)> <out> — Before You Go -> Next Steps (Maxine MX-191):
the place's own contact line (name, phone, address, hours as shown) goes to "Must"; the unchecked tips go to "Should (makes it easier)",
not "Must Do Today" — they are suggestions, not requirements. Idempotent."""
import sys
src, out = sys.argv[1:3]; s = open(src, encoding='utf-8').read()
A = "left.forEach(function(t){var task=(PLACE?PLACE+': ':'')+t;if(st.must.indexOf(task)<0)st.must.push(task)});"
if '/*r78*/' not in s:
    assert s.count(A) == 1, 'transfer anchor'
    s = s.replace(A, "/*r78*/if(PLACE){var c78='Contact '+PLACE+(PHONE?' — call '+PHONE:'')+(ADDR?' — '+ADDR:'')+(HOURS?' — Hours: '+HOURS:'');if(st.must.indexOf(c78)<0)st.must.push(c78)}left.forEach(function(t){var task=(PLACE?PLACE+': ':'')+t;if(st.should.indexOf(task)<0&&st.must.indexOf(task)<0)st.should.push(task)});", 1)
open(out, 'w', encoding='utf-8').write(s)
