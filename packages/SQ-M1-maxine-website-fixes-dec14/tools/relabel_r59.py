#!/usr/bin/env python3
"""relabel_r59.py <site tree dir> [--dry]
Menu and link text "101 Situations" -> "Find My Situation" (Maxine MX-183). Only the text inside a link whose href points at
door/101-situations.html changes; the URL stays (it already serves Find My Situation). Headings and other text are untouched.
Idempotent. Prints counts. Run on each county tree before deploy."""
import sys, os, re, json
root = sys.argv[1]; dry = '--dry' in sys.argv
RX = re.compile(r'(<a\b[^>]*href="[^"]*101-situations\.html[^"]*"[^>]*>)((?:(?!</a>).){0,200}?)101 Situations', re.S)
files = links = 0
for dp, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(dp, f); s = open(p, encoding='utf-8', errors='surrogateescape').read()
        new, k = RX.subn(lambda m: m.group(1) + m.group(2) + 'Find My Situation', s)
        if k:
            files += 1; links += k
            if not dry: open(p, 'w', encoding='utf-8', errors='surrogateescape').write(new)
print(json.dumps({'files_changed': files, 'links_relabeled': links, 'dry_run': dry}))
