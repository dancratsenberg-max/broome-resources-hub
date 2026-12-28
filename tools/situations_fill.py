#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): idea C-5 / C-29. Find My Situation cards that had no local options said
"No direct contact is listed on this card", even for "A safe place to sleep tonight". Each of those cards now gets
"Places on the Hub for this": up to 3 listings from the matching Hub folders (from the county master: not pulled,
a real 10-digit phone, local town or address), plus links to the full folders with their listing counts.
Crisis lines (911/988/741741) are never added here; they stay in the homepage crisis line and the Safety strip.
Idempotent: the block sits in <div class="sit-hub" data-sit-hub> and is rebuilt on each run.
Usage: python3 tools/situations_fill.py [broome tioga jefferson]"""
import html, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from situations_map2 import MAP2

MAP = {
    'A safe place to sleep tonight': ['emergency-shelter--shelters-tonight', 'emergency-shelter--seasonal-and-overflow-shelters', 'emergency-shelter--street-outreach'],
    'Aging at home, check-ins and deliveries': ['seniors--senior-meals', 'food-assistance--home-delivered-meals', 'seniors--daily-chores', 'seniors--visitation-ministries'],
    'Benefits applications and appeals': ['money-bills-and-benefits--public-benefits', 'legal-help-and-rights--benefits-appeals'],
    'Clothing, furniture and household basics': ['everyday-essentials--clothing-closets', 'everyday-essentials--furniture-and-beds', 'housing--furniture-and-move-in-help'],
    'Find and qualify for housing': ['housing--housing-navigation', 'housing--affordable-housing', 'housing--rental-applications-and-waiting-lists'],
    'Find naloxone and harm reduction supplies': ['addiction-and-recovery--harm-reduction'],
    'Food for diabetes and other medical diets': ['healthcare--nutrition-and-dietitians', 'food-assistance--home-delivered-meals'],
    'Free tax preparation and tax credits': ['money-bills-and-benefits--free-tax-preparation', 'money-bills-and-benefits--tax-credits'],
    'Get cool during extreme heat — cooling centers': ['emergency-shelter--warming-and-cooling-centers'],
    'Get help after a sexual assault': ['safety-and-crisis-help--sexual-assault-support', 'safety-and-crisis-help--victim-advocacy'],
    'Get help if an older or disabled adult is being abused or neglected': ['seniors--elder-law', 'safety-and-crisis-help--victim-advocacy'],
    'Get help with mold, lead, or unsafe rental conditions': ['legal-help-and-rights--tenant-rights', 'legal-help-and-rights--legal-aid'],
    'Get help with stalking, online harassment, or location tracking': ['safety-and-crisis-help--victim-advocacy', 'safety-and-crisis-help--domestic-violence-services'],
    'Get safe water or fix a failing septic system': ['public-facilities-and-utilities--drinking-water', 'public-facilities-and-utilities--water-and-sewer', 'home-property-and-trades--septic-services'],
    'Get warm tonight — Code Blue & warming centers': ['emergency-shelter--warming-and-cooling-centers', 'emergency-shelter--seasonal-and-overflow-shelters'],
    'Groceries, pantries and community fridges': ['food-assistance--food-pantries', 'food-assistance--community-fridges', 'food-assistance--mobile-food-pantries'],
    'Health coverage and medical bills': ['medication-and-coverage--insurance-enrollment', 'medication-and-coverage--hospital-charity-care', 'money-bills-and-benefits--medical-debt'],
    'Heat, electricity, water and shutoffs': ['money-bills-and-benefits--utility-and-heating-help', 'housing--weatherization'],
    'Help staying in school': ['education-and-learning--tutoring', 'education-and-learning--ged-preparation', 'child-care-children-and-youth--before-and-after-school-care'],
    'Home repairs, wells and septic': ['housing--weatherization', 'seniors--daily-chores', 'home-property-and-trades--septic-services'],
    'Housing after a fire, flood or other disaster': ['safety-and-crisis-help--disaster-relief', 'housing--housing-navigation'],
    'Immediate safety and crisis navigation': ['safety-and-crisis-help--victim-advocacy', 'safety-and-crisis-help--domestic-violence-services', 'mental-health--crisis-stabilization'],
    'Internet, computers and getting online': ['everyday-essentials--affordable-internet-and-devices', 'public-facilities-and-utilities--public-computers'],
    'Job search, work clothes and training costs': ['employment-and-careers--job-boards-and-centers', 'everyday-essentials--work-boots-and-tools', 'employment-and-careers--vocational-training'],
    'Leave an unsafe relationship or find confidential shelter': ['safety-and-crisis-help--domestic-violence-services', 'emergency-shelter--domestic-violence-shelters'],
    'Pregnancy, newborn and feeding support': ['pregnancy-and-new-parents--prenatal-care', 'pregnancy-and-new-parents--lactation-support', 'pregnancy-and-new-parents--infant-supplies'],
    'Rent and eviction help': ['housing--rent-arrears-help', 'housing--eviction-prevention', 'legal-help-and-rights--tenant-rights'],
    'Rides and lodging for medical appointments': ['transportation-and-getting-around--medical-rides', 'transportation-and-getting-around--senior-rides'],
    'Substance use treatment and peer recovery': ['addiction-and-recovery--outpatient-treatment', 'addiction-and-recovery--medication-assisted-treatment', 'mental-health--peer-support'],
}
CRISIS = {'911', '988', '741741'}
PHONE = re.compile(r'\(?([2-9]\d{2})\)?[-. ]?([2-9]\d{2})[-. ](\d{4})')
OUT_OF_AREA = re.compile(r'\b(Buffalo|Rochester|Albany|Syracuse|New York, NY|Manhattan|Brooklyn|Statewide|National)\b', re.I)
OTHER = {'broome': re.compile(r'\b(Candor|Owego|Waverly|Spencer|Nichols|Apalachin|Newark Valley|Tioga Center|Barton|Berkshire|Richford|Watertown|Carthage)\b', re.I),
         'tioga': re.compile(r'\b(Watertown|Carthage|Clayton)\b', re.I), 'jefferson': re.compile(r'\b(Binghamton|Owego|Endicott|Vestal)\b', re.I)}
NO_CONTACT = re.compile(r'<p[^>]*>\s*No direct contact is listed on this card\.?\s*</p>|No direct contact is listed on this card\.?')
OLD_BLOCK = re.compile(r'<div class="sit-hub" data-sit-hub>.*?</div><!--/sit-hub-->', re.S)

def short(t, n=150):
    t = re.sub(r'\s+', ' ', str(t or '')).strip()
    return t if len(t) <= n else t[:n].rsplit(' ', 1)[0] + '…'

def main(c):
    M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
    by = {}
    for r in M:
        if r.get('pulled'): continue
        for s in r.get('shelves') or []: by.setdefault(s, []).append(r)
    p = f'sites/{c}/door/101-situations.html'; h = open(p, encoding='utf-8').read()
    if 'data-retired-101' in h: return 'retired (Dec 28): Find My Situation is the only entry'
    filled = 0; folders_linked = 0
    def card(m):
        nonlocal filled, folders_linked
        k = OLD_BLOCK.sub('', m.group(0))
        title = html.unescape(re.search(r'data-title="([^"]*)"', k).group(1))
        has = '<div class="card">' in k
        named = {re.sub(r'\W+', ' ', html.unescape(n).lower()).strip() for n in re.findall(r'<div class="card"><b>(.*?)</b>', k)}
        shelves = [s for s in ((MAP2.get(title) or MAP.get(title, [])) if has else MAP.get(title, [])) if os.path.exists(f'sites/{c}/sub/{s}.html') and by.get(s)]
        if not shelves: return k
        cap = 2 if has else 3
        picks, seen = [], set()
        for s in shelves:
            pool = sorted(by[s], key=lambda r: (not r.get('hours'), not r.get('what'), r.get('name', '').lower()))
            for r in pool:
                ph = PHONE.search(str(r.get('phone') or ''))
                if not ph or r['id'] in seen: continue
                if re.sub(r'\W+', ' ', r['name'].lower()).strip() in named: continue
                if ''.join(ph.groups()) in CRISIS: continue
                if not (r.get('town') or r.get('address')) or OUT_OF_AREA.search(f"{r.get('town','')} {r.get('address','')}") or OTHER[c].search(f"{r.get('town') or ''} {r.get('address') or ''} {r.get('name') or ''}"): continue
                picks.append((r, ph, s)); seen.add(r['id'])
                if len([x for x in picks if s in (x[0].get('shelves') or [])]) >= 2: break
            if len(picks) >= cap: break
        picks = picks[:cap]
        rows = []
        for r, ph, home in picks:
            a, b, d = ph.groups()
            where = ' · '.join(x for x in [r.get('town')] if x)
            rows.append(f'<div class="sit-hub-pick"><b>{html.escape(r["name"])}</b>'
                        + (f' <span class="sit-hub-where">{html.escape(where)}</span>' if where else '')
                        + (f'<p>{html.escape(short(r.get("what") or r.get("description")))}</p>' if (r.get('what') or r.get('description')) else '')
                        + f'<p><a href="tel:+1{a}{b}{d}">{a}-{b}-{d}</a> · <a href="/sub/{home}.html#r-{html.escape(r["id"])}">Full listing</a></p></div>')
        links = ' · '.join(f'<a href="/sub/{s}.html">{html.escape(s.split("--")[1].replace("-", " ").capitalize())} ({len(by[s])})</a>' for s in shelves)
        head = "If that doesn't work: more on the Hub" if has else 'Places on the Hub for this'
        block = (f'<div class="sit-hub" data-sit-hub><h4>{head}</h4>' + ''.join(rows)
                 + f'<p class="sit-hub-folders">See every listing: {links}</p>'
                 + '<p class="sit-hub-note">Call ahead: hours and space change.</p></div><!--/sit-hub-->')
        filled += 1; folders_linked += len(shelves)
        k = NO_CONTACT.sub('', k)
        return k.replace('</details>', block + '</details>', 1)
    h2 = re.sub(r'<details class="sit-card.*?</details>', card, h, flags=re.S)
    if '/assets/door-universal.css' in h2 and 'sit-hub{' not in open(f'sites/{c}/assets/door-universal.css').read():
        open(f'sites/{c}/assets/door-universal.css', 'a').write(
            '.sit-hub{margin:10px 0 4px;padding:12px 14px;border:1px solid rgba(232,196,106,.55);border-radius:14px;background:rgba(10,24,60,.55)}'
            '.sit-hub h4{margin:0 0 8px;color:#e8c46a;font-size:1rem}.sit-hub-pick{padding:8px 0;border-top:1px solid rgba(255,255,255,.12)}'
            '.sit-hub-pick:first-of-type{border-top:0}.sit-hub-pick p{margin:4px 0}.sit-hub-where{opacity:.8;font-size:.92em}'
            '.sit-hub-folders{margin:8px 0 2px}.sit-hub-note{margin:4px 0 0;opacity:.8;font-size:.9em}\n')
    if h2 != h: open(p, 'w', encoding='utf-8').write(h2)
    print({'county': c, 'cards_filled': filled, 'folder_links': folders_linked})

if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']: main(c)
