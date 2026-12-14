#!/usr/bin/env python3
"""make_r63.py <ask/index.html in> <out> — adds tax-help and school-supplies words to the Ask (same on all 3 Hubs). Idempotent."""
import sys
src, out = sys.argv[1], sys.argv[2]; h = open(src, encoding='utf-8').read()
if '/*r63*/' in h: open(out, 'w', encoding='utf-8').write(h); sys.exit(0)
A1 = " money:['money',"
assert h.count(A1) == 1, 'money anchor'
h = h.replace(A1, " tax:['taxes','tax return','tax prep','tax help','tax credit','tax refund','file my tax','do my tax','vita','earned income','eitc','impuestos'],/*r63*/\n supplies:['school supplies','backpack','book bag','school clothes','school uniform','útiles','utiles escolares'],\n" + A1, 1)
A2 = "LABEL={food:'food',"
assert h.count(A2) == 1, 'label anchor'
h = h.replace(A2, "LABEL={tax:'taxes',supplies:'school supplies',food:'food',", 1)
A3 = "MANUAL={'Heat, electricity, water and shutoffs':"
assert h.count(A3) == 1, 'manual anchor'
h = h.replace(A3, "MANUAL={'Free tax preparation and tax credits':['tax','money'],'School supplies and school clothing':['supplies','kids'],'Heat, electricity, water and shutoffs':", 1)
open(out, 'w', encoding='utf-8').write(h)
