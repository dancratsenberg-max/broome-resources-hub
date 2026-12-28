#!/usr/bin/env python3
"""Dec 28, Dan's ruling (via Juno): crisis / mental-health / overdose pages carry 911 and 988.
Veterans Crisis Line stays off everywhere. Stamps a 'Right now' line onto the mental-health
and overdose shelf pages, right after the shelf header. Idempotent.
  python3 tools/crisis_banner.py broome
"""
import glob, os, re, sys
LANE = re.compile(r'^(mental-health--.*|addiction-and-recovery--(overdose-prevention|harm-reduction)|emergency-shelter--crisis-respite|federal-programs--mental-health-and-recovery)\.html$')
MARK = '<!--crisis-banner-->'
def box(overdose):
    od = 'If someone may have overdosed, call <a href="tel:911">911</a> and use naloxone if you have it. ' if overdose else ''
    return (MARK + '<aside id="right-now" role="note" style="border:2px solid #9a2b12;border-radius:6px;padding:10px 14px;margin:12px 16px;font:15px/1.5 Inter,system-ui,sans-serif">'
            f'<b>Right now:</b> {od}If anyone is in danger, call <a href="tel:911">911</a>. To talk to a crisis counselor any time, call or text '
            '<a href="tel:988">988</a> or chat at <a href="https://988lifeline.org/chat/">988lifeline.org</a>. Free, for yourself or someone you\'re worried about.</aside>')
def stamp(c):
    n = 0
    for p in sorted(glob.glob(f'sites/{c}/sub/*.html')):
        b = os.path.basename(p)
        if not LANE.match(b): continue
        s = open(p, encoding='utf-8').read()
        s = re.sub(re.escape(MARK) + r'<aside id="right-now".*?</aside>', '', s, flags=re.S)
        m = re.search(r'<form class="su-find"', s) or re.search(r'</h1>', s)
        if not m: continue
        at = m.start() if m.group(0).startswith('<form') else m.end()
        s = s[:at] + box('overdose' in b or 'harm-reduction' in b) + s[at:]
        open(p, 'w', encoding='utf-8').write(s); n += 1
    return n
if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']: print(c, stamp(c))
