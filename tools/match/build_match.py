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
 ('recov',    r'addiction|substance|\bsud\b|sober|alcoholi|alcohol (use|abuse|and (other )?drug|and substance|treatment|crisis)|drug (use|abuse|treatment)|opioid|opiate|suboxone|buprenorphine|methadone|vivitrol|naltrexone|\bmat\b|\bmoud\b|narcan|naloxone|harm reduction|syringe|needle exchange|fentanyl test|detox|withdrawal management|\brehab\b|\boasas\b|alcoholics anonymous|narcotics anonymous|12[- ]step|smart recovery|lifering|al[- ]anon|nar[- ]anon|celebrate recovery|gamblers anonymous|problem gambling|stop[- ]dwi|(in|addiction|peer|wellness and|substance use|personal) recovery|recovery (center|community|coach|house|housing|residence|meeting|support|program|services|oriented|group)'),
 ('mh',       r'mental health|mental illness|psychiatr|psycholog|psychotherap|behavioral health|talk therapy|family therapy|couples therapy|marriage and family|play therapy|cognitive behavioral|\bcbt\b|\bdbt\b|\bemdr\b|\bptsd\b|bipolar|schizo|psychosis|suicid|anxiety|depress|trauma[- ](informed|therapy|counsel|support|focused)|crisis (line|residence|respite|stabiliz|counsel|team)|\bcpep\b|\bnami\b|\blcsw\b|\blmhc\b|mental health counsel|grief counsel|warm ?line|peer support|counseling (center|services) for|therapist'),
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
# listings filed under these shelves serve that need even when their own words don't say so
CATMH = re.compile(r'\b(counseling|psychiatry|mental health|youth mental health|crisis lines|family therapy|grief & trauma)\b', re.I)
CATREC = re.compile(r'^(AA|NA)$|\b(outpatient treatment|inpatient treatment|medication-assisted|harm reduction|syringe services|recovery housing|recovery community|addiction|al-anon|detox|overdose prevention|online meetings)\b', re.I)
# places whose own trade uses 'therapy' or 'recovery' in another sense (massage, towing): no recovery or mental health tag from words alone
NOTMH = re.compile(r'physical therap|massage|occupational therap|speech therap|chiropract|towing|trucking|computer|data recovery|disaster|salon|\bgym\b|yoga|infusion|respiratory therap|nutrition therap', re.I)
def phone(p):
    d = re.sub(r'\D', '', p or '')
    if len(d) == 11 and d[0] == '1': d = d[1:]
    return f'{d[:3]}-{d[3:6]}-{d[6:]}' if len(d) == 10 else ''
import glob as _glob
CREW = {}
for _f in sorted(_glob.glob(os.path.join(ROOT, 'tools/match/helps/*.json'))):
    for _id, _h in json.load(open(_f, encoding='utf-8')).items():
        CREW.setdefault(_id, {}).update({k: v for k, v in _h.items() if k in [t for t, _ in TAGS] and isinstance(v, str) and v.strip()})
for c in ['broome', 'tioga', 'jefferson']:
    L = json.load(open(os.path.join(ROOT, 'sites', c, 'data', c, 'listings.json')))
    L = L if isinstance(L, list) else L.get('listings', [])
    cat = json.load(open(os.path.join(ROOT, 'sites', c, 'data/catalog.json')))
    byname = {k['name'].lower(): k['slug'] for k in cat['categories']}
    lanes = [k['slug'] for k in cat['categories']]; li = {s: i for i, s in enumerate(lanes)}
    items = []
    for x in L:
        if not x.get('id') or not x.get('name'): continue
        if x.get('pulled') or x.get('merged_into') or str(x.get('status', '')).lower() in ('pulled', 'closed', 'removed'): continue   # pulled cards carry pulled=True, not a status (Dec 30 2026)
        slug = byname.get(str(x.get('lane') or '').lower()) or byname.get(str(x.get('category') or '').lower())
        text = ' '.join(str(x.get(k) or '') for k in ('name', 'what', 'who', 'description', 'category', 'sub', 'cost', 'apply'))
        bits = 0
        for i, (t, rx) in enumerate(RX):
            if rx.search(text) and not (t in ('recov', 'mh') and NOTMH.search(' '.join(str(x.get(k) or '') for k in ('category', 'sub', 'lane', 'name')))): bits |= 1 << i
        _cs = ' '.join(str(x.get(k) or '') for k in ('category', 'sub', 'lane'))
        if CATMH.search(_cs) and not re.search(r'housing|credit|debt|financial|ob/?gyn|tax', str(x.get('name') or ''), re.I): bits |= 1 << [k for k, _ in TAGS].index('mh')
        if CATREC.search(_cs): bits |= 1 << [k for k, _ in TAGS].index('recov')
        for t in CREW.get(x['id'], {}): bits |= 1 << [k for k, _ in TAGS].index(t)
        what = re.sub(r'\s+', ' ', str(x.get('what') or x.get('description') or '')).strip()[:110]
        items.append([x['id'], x['name'], x.get('town') or '', phone(x.get('phone')), li.get(slug, -1), x.get('sub') or x.get('category') or '', bits, what])
    out = {'tags': [t for t, _ in TAGS], 'lanes': lanes, 'items': items}
    json.dump({t: pat for t, pat in TAGS}, open(os.path.join(ROOT, 'sites', c, 'data/match-tags.json'), 'w'), ensure_ascii=False)
    p = os.path.join(ROOT, 'sites', c, 'data/match-index.json')
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(c, len(items), 'listings', os.path.getsize(p) // 1024, 'KB')

# ---- Dec 17 (Dan): "How this place can help" — per place, the line in its own description that shows each need.
# Sharded like /place/d/ (shard = id digits // 100) so a place page loads one small file: /place/h/<shard>.json
def shard(i):
    d = re.sub(r'\D', '', str(i))
    return str(int(d) // 100) if d else 'x'
def snippet(text, rx):
    for sent in re.split(r'(?<=[.!?])\s+|\s+·\s+|\n+', text):
        m = rx.search(sent)
        if m and len(sent) > 12:
            s = sent.strip()
            if len(s) > 170:
                a = max(0, m.start() - 70)
                if a: a = s.find(' ', a) + 1 or a
                b = min(len(s), a + 160); b = s.rfind(' ', a, b) if b < len(s) and s.rfind(' ', a, b) > m.end() else b
                s = ('…' if a else '') + s[a:b].strip() + ('…' if b < len(s) else '')
            return s
    return None
for c in ['broome', 'tioga', 'jefferson']:
    L = json.load(open(os.path.join(ROOT, 'sites', c, 'data', c, 'listings.json')))
    L = L if isinstance(L, list) else L.get('listings', [])
    out = {}
    for x in L:
        if not x.get('id'): continue
        text = ' · '.join(str(x.get(k) or '') for k in ('what', 'who', 'description', 'cost', 'apply') if x.get(k))
        if x.get('what') and x.get('description') and x['what'] == x['description']:
            text = ' · '.join(str(x.get(k) or '') for k in ('what', 'who', 'cost', 'apply') if x.get(k))
        h = {}
        for t, rx in RX:
            if t in ('free',): continue
            if t in ('recov', 'mh') and NOTMH.search(' '.join(str(x.get(k) or '') for k in ('category', 'sub', 'lane', 'name'))): continue
            s = snippet(text, rx)
            if s: h[t] = s
        h.update(CREW.get(x['id'], {}))
        if h: out.setdefault(shard(x['id']), {})[x['id']] = h
    d = os.path.join(ROOT, 'sites', c, 'place', 'h'); os.makedirs(d, exist_ok=True)
    for k, v in out.items():
        json.dump(v, open(os.path.join(d, k + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(c, 'helps for', sum(len(v) for v in out.values()), 'places in', len(out), 'files')
