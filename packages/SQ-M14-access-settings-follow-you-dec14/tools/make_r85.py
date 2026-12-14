#!/usr/bin/env python3
"""make_r85.py <SQ-T1 signin-bar.js> <accbridge85.js> <out>  — appends the Access-settings bridge once (idempotent)."""
import sys
src, tpl, out = sys.argv[1:4]
with open(src, encoding='utf-8') as fh: s = fh.read()
with open(tpl, encoding='utf-8') as fh: B = fh.read()
if '/*r85 acc-bridge*/' not in s: s = s.rstrip('\n') + '\n' + B.lstrip('\n')
with open(out, 'w', encoding='utf-8') as fh: fh.write(s)
