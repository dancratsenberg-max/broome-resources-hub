#!/usr/bin/env python3
"""make_r76.py config <six-config.js> <newbyg.txt> <out> | page <before-you-go.html> <out>
Before You Go (Maxine "What to Bring"): shelter / hotline / safety visits say "Call first. You do not need papers" instead of an ID +
Social Security card + income list; libraries, child care and clinics get their own plain lists; the school-records line no longer lands
on libraries, buses or after-school care; the page says these are general tips, not that place's own list. Idempotent."""
import sys
kind = sys.argv[1]
if kind == 'config':
    src, newp, out = sys.argv[2:5]; s = open(src, encoding='utf-8').read()
    if '/*r76' not in s:
        i = s.find('byg: ['); j = s.find('bygGeneric:')
        assert i > 0 and j > i, 'byg anchors'
        s = s[:i] + open(newp, encoding='utf-8').read() + s[j:]
    open(out, 'w', encoding='utf-8').write(s)
else:
    src, out = sys.argv[2:4]; s = open(src, encoding='utf-8').read()
    A = "+': what to bring, what to ask, what to check.'"
    if '/*r76*/' not in s:
        assert s.count(A) == 1, 'ctx anchor'
        s = s.replace(A, "+': general tips, not this place\\u2019s own list. Call ahead to confirm what they need.'/*r76*/", 1)
    open(out, 'w', encoding='utf-8').write(s)
