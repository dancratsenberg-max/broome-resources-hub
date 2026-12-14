#!/usr/bin/env python3
"""make_r57.py <current phase20-search.js> <out phase20-search.js>
Adds resident misspellings of "pantry" to the search typo table (same change on all 3 Hubs), so "food pantrie"
searches like "food pantry" (336/65/70 matches) instead of matching thousands of unrelated records. Anchor-based: works on the live file
or on the r47 parity version. Exit 2 if the typo table isn't found exactly once."""
import sys
s = open(sys.argv[1], encoding='utf-8').read()
old = "const fixes={fod:'food',panrty:'pantry',pantrys:'pantries',"
if s.count(old) != 1: sys.exit('r57: typo table not found exactly once')
if "pantrie:'pantry'" not in s:
    s = s.replace(old, "const fixes={fod:'food',panrty:'pantry',pantrys:'pantries',pantrie:'pantry',pantri:'pantry',pantre:'pantry',pantey:'pantry',pantrey:'pantry',pantires:'pantries',pantreis:'pantries',/*r57*/")
open(sys.argv[2], 'w', encoding='utf-8').write(s)
