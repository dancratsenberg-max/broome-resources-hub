#!/usr/bin/env python3
"""sitemap_pages.py (Dec 30 2026): put every answer page and health-topic page in each county's sitemap.xml.
They were on the site but in no sitemap. Clean addresses (no .html), same style as the guides. Skips index pages and
pages marked noindex. lastmod = the page's last commit date. Safe to run again (old entries for these folders are replaced)."""
import re, subprocess, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
for c in ('broome', 'tioga', 'jefferson'):
    site = root / 'sites' / c; sm = site / 'sitemap.xml'; t = sm.read_text(encoding='utf-8')
    base = re.search(r'<loc>(https://[^/<]+)/?</loc>', t).group(1)
    dates = {}
    out = subprocess.run(['git', 'log', '--format=@%cs', '--name-only', '--', f'sites/{c}/answers', f'sites/{c}/health-topics'], cwd=root, capture_output=True, text=True).stdout
    d = None
    for line in out.splitlines():
        if line.startswith('@'): d = line[1:]
        elif line.strip() and line not in dates: dates[line] = d
    t = re.sub(r'\s*<url><loc>' + re.escape(base) + r'/(answers|health-topics)/[^<]*</loc>(<lastmod>[^<]*</lastmod>)?</url>', '', t)
    rows = []
    for folder in ('answers', 'health-topics'):
        for p in sorted((site / folder).glob('*.html')):
            if p.name == 'index.html': continue
            s = p.read_text(encoding='utf-8', errors='ignore')
            if re.search(r'<meta[^>]+name="robots"[^>]+noindex', s, re.I): continue
            lm = dates.get(f'sites/{c}/{folder}/{p.name}')
            rows.append(f'  <url><loc>{base}/{folder}/{p.stem}</loc>' + (f'<lastmod>{lm}</lastmod>' if lm else '') + '</url>')
        rows.append(f'  <url><loc>{base}/{folder}/</loc></url>')
    t = t.replace('</urlset>', '\n'.join(rows) + '\n</urlset>')
    sm.write_text(t, encoding='utf-8'); print(c, 'added', len(rows), 'total', t.count('<url>'))
