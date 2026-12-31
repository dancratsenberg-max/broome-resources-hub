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

# Dec 31 (Tally's phone test): the Emergency Shelter page opens with who to call tonight, from each county's own
# 'A safe place to sleep tonight' guide (checked Dec 16-18), instead of an A-to-Z list.
SMARK = '<!--shelter-tonight-->'
SHELTER = {
 'broome': '<b>Nowhere safe to sleep tonight?</b> Weekdays 8–4: Broome County DSS, 36–42 Main Street, Binghamton. Ask for emergency housing. '
           'Nights, weekends and holidays: <a href="tel:+16077783885">607-778-3885</a> (DSS after-hours emergency housing). ',
 'tioga': '<b>Nowhere safe to sleep tonight?</b> Weekdays 9–5: Tioga County DSS, <a href="tel:+16076878300">(607) 687-8300</a>, 1062 State Route 38, Owego. '
          'Nights, weekends and holidays: call the Sheriff at <a href="tel:+16076871010">(607) 687-1010</a> and ask for the DSS on-call worker. ',
 'jefferson': '<b>Nowhere safe to sleep tonight?</b> Weekdays: Jefferson County DSS, 250 Arsenal Street, Watertown, <a href="tel:+13157853000">315-785-3000</a>. Ask for emergency housing. '
              'Overnight, Nov 1 to Apr 30: the Salvation Army warming center, 723 State Street, Watertown, is open 8 PM to 8 AM every night. Walk in. ',
}
def shelter_box(c):
    return (SMARK + '<aside id="shelter-tonight" role="note" style="border:2px solid #9a2b12;border-radius:6px;padding:10px 14px;margin:12px 16px;font:15px/1.5 Inter,system-ui,sans-serif">'
            + SHELTER[c] + 'If anyone is in danger, call <a href="tel:911">911</a>. <a href="/situations/guide/shelter.html">Step by step: a safe place to sleep tonight</a></aside>')
def stamp_shelter(c):
    p = f'sites/{c}/topics/emergency-shelter.html'
    if c not in SHELTER or not os.path.exists(p): return 0
    s = open(p, encoding='utf-8').read()
    s = re.sub(re.escape(SMARK) + r'<aside id="shelter-tonight".*?</aside>', '', s, flags=re.S)
    m = re.search(r'</h1>', s)
    if not m: return 0
    s = s[:m.end()] + shelter_box(c) + s[m.end():]
    open(p, 'w', encoding='utf-8').write(s); return 1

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
    # Dec 31 (Tally's phone test): the Mental Health and Safety & Crisis topic pages carry the same line, right under the title
    for t in ('mental-health', 'safety-and-crisis-help'):
        p = f'sites/{c}/topics/{t}.html'
        if not os.path.exists(p): continue
        s = open(p, encoding='utf-8').read()
        s = re.sub(re.escape(MARK) + r'<aside id="right-now".*?</aside>', '', s, flags=re.S)
        m = re.search(r'</h1>', s)
        if not m: continue
        s = s[:m.end()] + box(False) + s[m.end():]
        open(p, 'w', encoding='utf-8').write(s); n += 1
    n += stamp_shelter(c)
    return n
if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']: print(c, stamp(c))
