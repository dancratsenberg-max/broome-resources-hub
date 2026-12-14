#!/usr/bin/env python3
"""make_bus66.py <county> <bus shelf page in> <out> <phase20-search-index.json>
Adds "Plan a bus trip" to the Public buses & bus stops shelf: the county's own Bus Planner first, then, for when no bus runs
at the time someone needs, links to that county's own ride shelves that exist (taxis, medical rides, volunteer drivers, rideshare).
No phone numbers, no hours, no promises. Idempotent."""
import sys, json, html
c, src, out, ixp = sys.argv[1:5]
s = open(src, encoding='utf-8').read()
if 'id="bus66"' in s: open(out, 'w', encoding='utf-8').write(s); sys.exit(0)
pages = {r['href'].split('#')[0] for r in json.load(open(ixp, encoding='utf-8')) if isinstance(r.get('href'), str)}
OPTS = [('sub/transportation-and-getting-around--taxis.html', 'Taxis'),
        ('sub/transportation-and-getting-around--rideshare.html', 'Rideshare'),
        ('sub/transportation-and-getting-around--volunteer-drivers.html', 'Volunteer drivers'),
        ('sub/transportation-and-getting-around--medical-rides.html', 'Rides to medical appointments')]
have = [(h, t) for h, t in OPTS if h in pages]
assert len(have) >= 2, 'bus66: too few ride shelves in ' + c
CSS = ('<style id="bus66-css">.bus66{margin:14px 0 18px;padding:14px 16px;border-radius:16px;background:#fff;border:2px solid #14406e;color:#111}'
       '.bus66 h2{margin:0 0 8px;font-size:20px}.bus66 h3{margin:12px 0 6px;font-size:17px}.bus66 p{margin:0 0 8px}'
       '.bus66 a.bus66-go{display:inline-block;min-height:44px;line-height:44px;padding:0 16px;border-radius:22px;background:#14406e;color:#fff;font-weight:700;text-decoration:none}'
       '.bus66 ul{margin:0;padding-left:20px}.bus66 li{margin:0 0 8px}.bus66 li a{color:#0b3a6b;font-weight:700}'
       '.bus66 a:focus-visible{outline:3px solid #f2b705;outline-offset:2px}</style>')
blk = (CSS + '<section class="bus66" id="bus66" aria-labelledby="bus66-h"><h2 id="bus66-h">Plan a bus trip</h2>'
       '<p><a class="bus66-go" href="/bus-planner.html">Open the Bus Planner</a></p>'
       '<p>Check the times before you leave, and check the ride back too.</p>'
       '<h3>No bus at the time you need?</h3><p>These Hub shelves list other ways to get there:</p><ul>'
       + ''.join('<li><a href="/%s">%s</a></li>' % (html.escape(h), html.escape(t)) for h, t in have) +
       '</ul></section>')
A = '<section class="brh5-content" aria-label="Public buses &amp;amp; bus stops resources">'
assert s.count(A) == 1, 'bus66: anchor not found'
s = s.replace(A, A + blk, 1)
open(out, 'w', encoding='utf-8').write(s)
print('bus66 %s: planner + %d ride shelves' % (c, len(have)))
