#!/usr/bin/env python3
"""Compact listing index for "Search with my picks" (Dan, Dec 17: picks should end at real places).
sites/<c>/data/match-index.json = {lanes:[slug..], tags:[..], items:[[id,name,town,phone,laneIdx,sub,tagBits,shortWhat]]}
Tags come from each listing's own words (name, what, who, description, category, shelf). Rerun after masters change."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TAGS = [
 ('vet',      r'\bveteran|\bva\b|\bv\.a\.|military|vfw|american legion|amvets|ssvf'),
 ('senior',   r'senior|older adult|\baging\b|office for the aging|\b60\+|\b55\+|elder|medicare counsel|retire'),
 ('youth',    r'\byouth|\bteen|\bkids?\b|child|children|boys|girls|young people|students?\b|school'),
 ('disab',    r'disabilit|disabled|accessib|wheelchair|independent living|\bada\b|special needs|opwdd|developmental'),
 ('deaf',     r'\bdeaf|hard of hearing|\basl\b|hearing'),
 ('blind',    r'\bblind|low vision|visually impaired|vision'),
 ('recov',    r'recovery|addiction|substance|\bsud\b|sober|alcohol|opioid|suboxone|methadone|\bmat\b|narcan|naloxone|harm reduction|alcoholics anonymous|narcotics anonymous|12[- ]step'),
 ('mh',       r'mental health|mental illness|therap|psychiatr|psycholog|behavioral health|peer support|anxiety|depress|trauma|counseling (center|services) for'),
 ('preg',     r'pregnan|prenatal|maternity|birth|doula|\bwic\b|breastfeed'),
 ('baby',     r'\bbaby|babies|infant|toddler|newborn|diaper|formula|early (head )?start|car seat|\bwic\b'),
 ('family',   r'famil|parent|child care|childcare|daycare|day care|head start'),
 ('medicaid', r'medicaid|accepts? medicaid|sliding (fee|scale)|essential plan|health insurance|navigator|uninsured|no insurance'),
 ('medicare', r'medicare'),
 ('snap',     r'\bsnap\b|food stamp|\bebt\b|food pantr|pantry|food bank|meal|soup kitchen'),
 ('ssi',      r'\bssi\b|\bssdi\b|social security|disability benefit'),
 ('heap',     r'\bheap\b|heating|utility|utilities|energy assist|weatheriz'),
 ('housing',  r'housing|section 8|voucher|rent|shelter|homeless|landlord|evict|apartment'),
 ('work',     r'unemploy|job|employment|career|workforce|training|resume|hiring'),
 ('cash',     r'\bdss\b|social services|temporary assistance|safety net|cash assist|tanf|emergency assist'),
 ('immig',    r'immigra|refugee|asylum|\besl\b|english class|citizenship|interpret|translat|newcomer'),
 ('lgbtq',    r'lgbt|queer|\bgay\b|lesbian|transgender|\btrans\b|pride'),
 ('reentry',  r'reentry|re-entry|incarcerat|parole|probation|record seal|justice|jail|prison'),
 ('free',     r'\bfree\b|no cost|no charge|sliding|low[- ]cost|donation'),
 ('legal',    r'legal|lawyer|attorney|court|rights'),
 ('ride',     r'transport|\bride|rides\b|\bbus\b|transit|paratransit|\bvan\b|shuttle|getthere|medical answering|mobility manag'),
 ('lang',     r'interpret|translat|bilingual|spanish[- ]speaking|habla|en español|\besl\b|\basl\b|sign language|language access|language line|limited english|english (class|as a second)'),
]
RX = [(t, re.compile(p, re.I)) for t, p in TAGS]
def phone(p):
    d = re.sub(r'\D', '', p or '')
    if len(d) == 11 and d[0] == '1': d = d[1:]
    return f'{d[:3]}-{d[3:6]}-{d[6:]}' if len(d) == 10 else ''
for c in ['broome', 'tioga', 'jefferson']:
    L = json.load(open(os.path.join(ROOT, 'sites', c, 'data', c, 'listings.json')))
    L = L if isinstance(L, list) else L.get('listings', [])
    cat = json.load(open(os.path.join(ROOT, 'sites', c, 'data/catalog.json')))
    byname = {k['name'].lower(): k['slug'] for k in cat['categories']}
    lanes = [k['slug'] for k in cat['categories']]; li = {s: i for i, s in enumerate(lanes)}
    items = []
    for x in L:
        if not x.get('id') or not x.get('name'): continue
        if str(x.get('status', '')).lower() in ('pulled', 'closed', 'removed'): continue
        slug = byname.get(str(x.get('lane') or '').lower()) or byname.get(str(x.get('category') or '').lower())
        text = ' '.join(str(x.get(k) or '') for k in ('name', 'what', 'who', 'description', 'category', 'sub', 'cost', 'apply'))
        bits = 0
        for i, (t, rx) in enumerate(RX):
            if rx.search(text): bits |= 1 << i
        what = re.sub(r'\s+', ' ', str(x.get('what') or x.get('description') or '')).strip()[:110]
        items.append([x['id'], x['name'], x.get('town') or '', phone(x.get('phone')), li.get(slug, -1), x.get('sub') or x.get('category') or '', bits, what])
    out = {'tags': [t for t, _ in TAGS], 'lanes': lanes, 'items': items}
    p = os.path.join(ROOT, 'sites', c, 'data/match-index.json')
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(c, len(items), 'listings', os.path.getsize(p) // 1024, 'KB')
