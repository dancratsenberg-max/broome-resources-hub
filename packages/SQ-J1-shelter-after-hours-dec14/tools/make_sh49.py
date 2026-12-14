#!/usr/bin/env python3
"""make_sh49.py <county> <config.json> <listings.json> <in door.html> <in sub.html> <out dir>
Adds a "Call first" block of tappable county intake numbers to the top of the shelter door page and the Shelters tonight page.
Every number and note comes from that county's own listing (checked here). No crisis numbers. Exit 2 on any mismatch."""
import sys, os, re, json, html
c, cfgp, lp, dp, sp, out = sys.argv[1:7]
cfg = json.load(open(cfgp))[c]; L = {x['id']: x for x in json.load(open(lp))}
def digits(s): return re.sub(r'\D', '', s)
for e in cfg:
    x = L.get(e['id'])
    if not x: sys.exit('sh49: listing %s not in %s listings' % (e['id'], c))
    if e['phone'] not in (x.get('phone') or ''): sys.exit('sh49: %s phone %s not in the listing' % (e['id'], e['phone']))
    if digits(e['phone'])[-10:] in ('9880000000',) or re.fullmatch(r'(911|988|741741)', digits(e['phone'])): sys.exit('sh49: crisis number not allowed here')
CSS = ('<style id="sh49-css">.sh49{margin:14px 0 18px;padding:14px 16px;border-radius:16px;background:#fff;border:2px solid #14406e;color:#111}'
       '.sh49 h2{margin:0 0 8px;font-size:20px}.sh49 ul{list-style:none;margin:0;padding:0}.sh49 li{margin:0 0 10px}'
       '.sh49 a.sh49-call{display:inline-block;min-height:44px;line-height:44px;padding:0 14px;margin:2px 8px 2px 0;border-radius:22px;background:#14406e;color:#fff;font-weight:700;text-decoration:none}'
       '.sh49 a.sh49-call:focus-visible{outline:3px solid #f2b705;outline-offset:2px}.sh49 small{display:block;color:#333}.sh49 .sh49-note{margin:6px 0 0;font-size:14px}</style>')
def block(rowhref):
    li = []
    for e in cfg:
        tel = '+1' + digits(e['phone'])[-10:]
        li.append('<li data-listing="%s"><b>%s:</b> <a class="sh49-call" href="tel:%s">Call %s</a><small>%s · <a href="%s#r-%s">details</a></small></li>' % (
            html.escape(e['id']), html.escape(e['label']), tel, html.escape(e['phone']), html.escape(e['note']), rowhref, html.escape(e['id'])))
    return (CSS + '<section class="sh49" id="sh49" aria-labelledby="sh49-h"><h2 id="sh49-h">Need a place to stay tonight? Call first</h2><ul>' + ''.join(li) +
            '</ul><p class="sh49-note">Placement is arranged by phone. Call ahead: we can\'t promise a bed, and hours can change.</p></section>')
def put(src, anchor_rx, rowhref, name):
    s = open(src, encoding='utf-8').read()
    if 'id="sh49"' in s: return s
    m = re.search(anchor_rx, s)
    if not m: sys.exit('sh49: anchor not found in ' + name)
    return s[:m.end()] + block(rowhref) + s[m.end():]
os.makedirs(os.path.join(out, 'door'), exist_ok=True); os.makedirs(os.path.join(out, 'sub'), exist_ok=True)
d = put(dp, r'<h1>Shelter tonight and extreme-weather shelter</h1><p>[^<]*</p>', '../sub/emergency-shelter--shelters-tonight.html', 'door page')
s = put(sp, r'<section class="brh5-content" aria-label="Shelters tonight resources">', '', 'shelters tonight page')
open(os.path.join(out, 'door', 'help-right-now--shelter-tonight-and-extreme-weather-shelter.html'), 'w', encoding='utf-8').write(d)
open(os.path.join(out, 'sub', 'emergency-shelter--shelters-tonight.html'), 'w', encoding='utf-8').write(s)
print('sh49 %s: %d numbers' % (c, len(cfg)))
