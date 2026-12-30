#!/usr/bin/env python3
"""install_private_session.py (Sarge, Dec 29 2026): adds the "Don't save on this device" switch to all three counties.
Appends private-session.js to each county's /assets/private-search.js (the one script that already runs first on every page).
Usage: install_private_session.py <repo root>   Safe to run again."""
import sys, pathlib
root = pathlib.Path(sys.argv[1]); shim = (pathlib.Path(__file__).parent / 'private-session.js').read_text(encoding='utf-8')
for c in ('broome', 'tioga', 'jefferson'):
    p = root / 'sites' / c / 'assets' / 'private-search.js'; s = p.read_text(encoding='utf-8')
    if 'brh_private_session' in s: print('already installed', p); continue
    p.write_text(s.rstrip('\n') + '\n' + shim, encoding='utf-8'); print('installed', p)
