#!/usr/bin/env python3
"""add_canvas_r61.py <site tree dir> [--dry]
Adds <link rel="stylesheet" href="/assets/canvas-r61.css" data-r61> as the last element of <head> on every .html page (idempotent),
and copies nothing else. Copy 01_shared/assets/canvas-r61.css into <tree>/assets/ yourself (the runbook step does it)."""
import sys, os, re, json
root = sys.argv[1]; dry = '--dry' in sys.argv
TAG = '<link rel="stylesheet" href="/assets/canvas-r61.css" data-r61>'
done = skipped = 0; nohead = []
for dp, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(dp, f); s = open(p, encoding='utf-8', errors='surrogateescape').read()
        if 'data-r61' in s: skipped += 1; continue
        m = list(re.finditer(r'</head\s*>', s, re.I))
        if m: s2 = s[:m[0].start()] + TAG + s[m[0].start():]
        else:
            b = re.search(r'<body\b', s, re.I)
            if not b: nohead.append(os.path.relpath(p, root)); continue
            s2 = s[:b.start()] + TAG + s[b.start():]
        done += 1
        if not dry: open(p, 'w', encoding='utf-8', errors='surrogateescape').write(s2)
print(json.dumps({'pages_linked': done, 'already_linked': skipped, 'no_head_or_body': len(nohead), 'examples_no_head': nohead[:5], 'dry_run': dry}))
