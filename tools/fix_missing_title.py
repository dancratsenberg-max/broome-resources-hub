#!/usr/bin/env python3
"""fix_missing_title.py (Sarge, Dec 29 2026): /apps/tools/resume-builder-paste-nov26.html has no <title> in all three counties (found by Deeds' sweep).
Adds one, once. Run: fix_missing_title.py <repo root>. Touches nothing else."""
import sys, pathlib
TITLE = '<title>Resume builder · Resource Hubs</title>\n'
ANCHOR = '<meta name="viewport" content="width=device-width, initial-scale=1">'
for c in ('broome', 'tioga', 'jefferson'):
    p = pathlib.Path(sys.argv[1]) / 'sites' / c / 'apps' / 'tools' / 'resume-builder-paste-nov26.html'
    s = p.read_text(encoding='utf-8')
    if '<title' in s.lower(): print(c, 'already has a title'); continue
    if s.count(ANCHOR) != 1: sys.exit(f'{c}: anchor x{s.count(ANCHOR)}, nothing changed')
    p.write_text(s.replace(ANCHOR, ANCHOR + TITLE), encoding='utf-8'); print(c, 'title added')
